import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { createMatchedCanvasTexture } from './QuantumDisplays';
import type {
  DsaPublicMetadata,
  KemPublicMetadata,
  MessageDemoResult,
  NoiseDetentLevel,
  Vec3Tuple,
  WorkflowStageId,
} from '../pqc/types';
import type { PolynomialComputationResult } from '../pqc/playground/polynomials';
import type { ToyLweResult } from '../pqc/playground/toyLwe';
import { NOISE_LABELS } from '../pqc/playground/vectors';

export const OP_DISPLAY_W = 384;
export const OP_DISPLAY_H = 512;
export const OUT_DISPLAY_W = 384;
export const OUT_DISPLAY_H = 256;
export const MAT_DISPLAY_W = 512;
export const MAT_DISPLAY_H = 256;
export const FRONT_DISPLAY_W = 768;
export const FRONT_DISPLAY_H = 192;

const BG_DARK = '#120D1E';
const BOX_BG = '#26183F';
const LABEL_VIOLET = '#BB86FC';
const VAL_WHITE = '#F4EFE5';
const HI_LAVENDER = '#D9C2FF';
const AMBER = '#FFC857';
const ERR_RED = '#FF3B30';

export interface InfinityOperationDisplayData {
  readonly algorithmLabel: string;
  readonly parameterLabel: string;
  readonly operationLabel: string;
  readonly workflowStage: WorkflowStageId;
  readonly completedStages: number; // 0..4
  readonly errorReason: string | null;
}

export interface InfinityOutputDisplayData {
  readonly kemMeta: KemPublicMetadata;
  readonly dsaMeta: DsaPublicMetadata;
  readonly demoResult: MessageDemoResult;
  readonly tamperEnabled: boolean;
}

export interface InfinityMatrixDisplayData {
  readonly q: number;
  readonly polyResult: PolynomialComputationResult;
  readonly toyLwe: ToyLweResult;
  readonly nearestNodeId: string;
  readonly nearestCoords: Vec3Tuple;
  readonly nearestDist: number;
  readonly noiseLevel: NoiseDetentLevel;
}

export interface InfinityFrontTelemetryData {
  readonly kemStatus: string;
  readonly dsaStatus: string;
  readonly cipherLabel: string;
  readonly coeffs: readonly number[];
  readonly routeCount: number;
  readonly maxRoutes: number;
  readonly tamperEnabled: boolean;
  readonly systemState: string;
  readonly recoveredMessage: string | null;
  readonly activeLamp: string | null;
}

function drawFallbackBg(ctx: CanvasRenderingContext2D, title: string): void {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  ctx.fillStyle = BG_DARK;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#7038D4';
  ctx.lineWidth = 4;
  ctx.strokeRect(5, 5, w - 10, h - 10);
  ctx.fillStyle = HI_LAVENDER;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = 'bold 18px Consolas, monospace';
  ctx.fillText(title, w / 2, 12);
}

/**
 * 1. INF_OPERATION_DISPLAY (384x512) — masking only documented dynamic rects
 */
export function drawOperationDisplayCanvas(
  ctx: CanvasRenderingContext2D,
  bg: CanvasImageSource | null,
  data: InfinityOperationDisplayData
): void {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  if (bg) ctx.drawImage(bg, 0, 0, w, h);
  else drawFallbackBg(ctx, 'OPERATION MONITOR');

  const clearRect = (x: number, y: number, rw: number, rh: number, fill = BG_DARK) => {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, rw, rh);
  };

  clearRect(160, 88, 206, 44);
  clearRect(160, 146, 206, 44);
  clearRect(160, 204, 206, 44);
  clearRect(160, 262, 206, 44);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = 'bold 20px Consolas, monospace';

  ctx.fillStyle = VAL_WHITE;
  ctx.fillText(data.algorithmLabel.slice(0, 16), 166, 96);
  ctx.fillText(data.parameterLabel.slice(0, 16), 166, 154);

  ctx.fillStyle = HI_LAVENDER;
  ctx.fillText(data.operationLabel.slice(0, 16), 166, 212);

  ctx.fillStyle = VAL_WHITE;
  ctx.fillText(`${data.completedStages} / 4`, 166, 270);

  // Status badge [26, 378, 332, 52]
  clearRect(26, 378, 332, 52, BOX_BG);
  const statusText =
    data.workflowStage === 'rejected'
      ? 'REJECTED'
      : data.workflowStage === 'complete'
        ? 'VERIFIED'
        : data.workflowStage === 'idle'
          ? 'READY'
          : data.workflowStage.toUpperCase().slice(0, 12);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 30px Consolas, monospace';
  ctx.fillStyle =
    data.workflowStage === 'rejected'
      ? ERR_RED
      : data.workflowStage === 'complete'
        ? AMBER
        : VAL_WHITE;
  ctx.fillText(statusText, 26 + 332 / 2, 378 + 26);

  // 4-segment stage progress bar
  clearRect(26, 440, 332, 32, BOX_BG);
  const segRects: readonly [number, number, number, number][] = [
    [30, 444, 74, 22],
    [112, 444, 74, 22],
    [194, 444, 74, 22],
    [276, 444, 74, 22],
  ];
  segRects.forEach(([rx, ry, rw, rh], idx) => {
    const active = idx < data.completedStages;
    ctx.fillStyle =
      data.workflowStage === 'rejected' && idx === Math.max(0, data.completedStages - 1)
        ? ERR_RED
        : active
          ? LABEL_VIOLET
          : '#1A112D';
    ctx.fillRect(rx, ry, rw, rh);
  });
}

/**
 * 2. INF_OUTPUT_DISPLAY (384x256) — public metadata & verification state only (zero secret bytes)
 */
export function drawOutputDisplayCanvas(
  ctx: CanvasRenderingContext2D,
  bg: CanvasImageSource | null,
  data: InfinityOutputDisplayData
): void {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  if (bg) ctx.drawImage(bg, 0, 0, w, h);
  else drawFallbackBg(ctx, 'OUTPUT & VERIFICATION');

  const clearRect = (x: number, y: number, rw: number, rh: number) => {
    ctx.fillStyle = BG_DARK;
    ctx.fillRect(x, y, rw, rh);
  };

  clearRect(156, 52, 212, 32);
  clearRect(156, 90, 212, 32);
  clearRect(156, 128, 212, 32);
  clearRect(156, 166, 212, 32);
  clearRect(156, 204, 212, 32);

  const activeKem = data.demoResult.stage !== 'idle' ? data.demoResult.kem : data.kemMeta;
  const activeDsa = data.demoResult.stage !== 'idle' ? data.demoResult.dsa : data.dsaMeta;

  const pkText = activeKem.hasKeypair
    ? `${activeKem.publicKeyBytesLen} B`
    : activeDsa.hasKeypair
      ? `${activeDsa.publicKeyBytesLen} B`
      : '--- B';

  const outBytes =
    data.demoResult.envelope?.totalEnvelopeBytes ??
    (activeDsa.hasSignature
      ? activeDsa.signatureBytesLen
      : activeKem.hasCiphertext
        ? activeKem.ciphertextBytesLen
        : 0);
  const outText = outBytes > 0 ? `${outBytes} B` : '--- B';

  const fpText =
    data.demoResult.envelope?.envelopeFingerprint ??
    activeKem.ciphertextFingerprint ??
    activeDsa.signatureFingerprint ??
    activeKem.publicKeyFingerprint ??
    activeDsa.publicKeyFingerprint ??
    '---- ----';

  const verifyOk =
    data.demoResult.tampered
      ? false
      : data.demoResult.stage === 'complete'
        ? true
        : activeDsa.verified !== null
          ? activeDsa.verified
          : activeKem.secretsMatch;

  const verifyText =
    data.demoResult.stage === 'rejected' || data.tamperEnabled
      ? `REJECT (${data.demoResult.failureLayer.toUpperCase()})`
      : verifyOk === true
        ? 'VALID · AUTH'
        : verifyOk === false
          ? 'FAILED'
          : 'READY';

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = 'bold 17px Consolas, monospace';

  ctx.fillStyle = VAL_WHITE;
  ctx.fillText(pkText, 162, 58);
  ctx.fillText(outText, 162, 96);
  ctx.fillStyle = HI_LAVENDER;
  ctx.fillText(fpText.slice(0, 16), 162, 134);

  ctx.fillStyle =
    verifyText.startsWith('REJECT') || verifyText === 'FAILED'
      ? ERR_RED
      : verifyText.startsWith('VALID')
        ? AMBER
        : HI_LAVENDER;
  ctx.fillText(verifyText.slice(0, 18), 162, 172);

  ctx.fillStyle = data.tamperEnabled ? ERR_RED : LABEL_VIOLET;
  ctx.fillText(data.tamperEnabled ? 'ON (COPY)' : 'OFF', 162, 210);
}

/**
 * 3. INF_MATRIX_DISPLAY (512x256) — actual educational toy modular arithmetic & lattice distance
 */
export function drawMatrixDisplayCanvas(
  ctx: CanvasRenderingContext2D,
  bg: CanvasImageSource | null,
  data: InfinityMatrixDisplayData
): void {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  if (bg) ctx.drawImage(bg, 0, 0, w, h);
  else drawFallbackBg(ctx, 'MATHEMATICAL MONITOR · TOY MODULAR ARITHMETIC');

  const clearRect = (x: number, y: number, rw: number, rh: number) => {
    ctx.fillStyle = BG_DARK;
    ctx.fillRect(x, y, rw, rh);
  };

  clearRect(172, 54, 322, 36);
  clearRect(172, 100, 322, 36);
  clearRect(172, 146, 322, 36);
  clearRect(172, 192, 322, 40);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = 'bold 18px Consolas, monospace';

  ctx.fillStyle = VAL_WHITE;
  ctx.fillText(`${data.q}  (Toy Ring n=4 · Noise ${NOISE_LABELS[data.noiseLevel]})`, 178, 60);
  ctx.fillText(`[${data.polyResult.reducedCoeffs.join(', ')}]`, 178, 106);
  ctx.fillText(`b=[${data.toyLwe.bModQ.join(', ')}]`, 178, 152);

  ctx.fillStyle = HI_LAVENDER;
  ctx.fillText(
    `(${data.nearestCoords.join(',')}) | d=${data.nearestDist.toFixed(2)}`,
    178,
    198
  );
}

/**
 * 4. INF_FRONT_TELEMETRY_DISPLAY (768x192) — flagship front panel telemetry console
 */
export function drawFrontTelemetryDisplayCanvas(
  ctx: CanvasRenderingContext2D,
  bg: CanvasImageSource | null,
  data: InfinityFrontTelemetryData
): void {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  if (bg) ctx.drawImage(bg, 0, 0, w, h);
  else drawFallbackBg(ctx, 'PQC TELEMETRY & KEYSTREAM CONSOLE');

  const clearRect = (x: number, y: number, rw: number, rh: number) => {
    ctx.fillStyle = BG_DARK;
    ctx.fillRect(x, y, rw, rh);
  };

  clearRect(130, 52, 124, 32);
  clearRect(130, 92, 124, 32);
  clearRect(130, 132, 124, 32);
  clearRect(274, 72, 220, 100);
  clearRect(622, 52, 124, 32);
  clearRect(622, 92, 124, 32);
  clearRect(622, 132, 124, 32);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  ctx.font = 'bold 16px Consolas, monospace';
  ctx.fillStyle = data.kemStatus === 'AGREED' ? AMBER : data.kemStatus === 'MISMATCH' ? ERR_RED : VAL_WHITE;
  ctx.fillText(data.kemStatus.slice(0, 11), 132, 56);

  ctx.fillStyle = data.dsaStatus === 'VALID' ? AMBER : data.dsaStatus === 'INVALID' ? ERR_RED : VAL_WHITE;
  ctx.fillText(data.dsaStatus.slice(0, 11), 132, 96);

  ctx.font = 'bold 15px Consolas, monospace';
  ctx.fillStyle = data.recoveredMessage ? AMBER : HI_LAVENDER;
  ctx.fillText(
    data.recoveredMessage ? `MSG:${data.recoveredMessage.slice(0, 7)}` : data.cipherLabel.slice(0, 11),
    132,
    136
  );

  // Center polynomial / illustrative signal grid (never exposes raw secrets)
  ctx.strokeStyle = BOX_BG;
  ctx.lineWidth = 1.5;
  for (let gx = 280; gx <= 488; gx += 26) {
    ctx.beginPath();
    ctx.moveTo(gx, 76);
    ctx.lineTo(gx, 166);
    ctx.stroke();
  }
  for (let gy = 76; gy <= 166; gy += 22) {
    ctx.beginPath();
    ctx.moveTo(280, gy);
    ctx.lineTo(488, gy);
    ctx.stroke();
  }

  const pts = data.coeffs.length > 0 ? data.coeffs : [2, 8, 4, 12];
  ctx.strokeStyle = data.tamperEnabled ? ERR_RED : LABEL_VIOLET;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(282, 121);
  for (let i = 0; i < 6; i++) {
    const val = pts[i % pts.length] ?? 0;
    const norm = ((val % 17) + 17) % 17;
    const px = 310 + i * 28;
    const py = 158 - Math.round((norm / 16) * 74);
    ctx.lineTo(px, py);
  }
  ctx.lineTo(486, 121);
  ctx.stroke();

  if (data.activeLamp) {
    ctx.fillStyle = HI_LAVENDER;
    ctx.font = 'bold 11px Consolas, monospace';
    ctx.fillText(`KEY:${data.activeLamp}`, 280, 74);
  }

  // Right status values
  ctx.font = 'bold 16px Consolas, monospace';
  ctx.fillStyle = VAL_WHITE;
  ctx.fillText(`${data.routeCount} / ${data.maxRoutes}`, 624, 56);

  ctx.fillStyle = data.tamperEnabled ? ERR_RED : '#A16BF5';
  ctx.fillText(data.tamperEnabled ? 'ACTIVE' : 'OFF', 624, 96);

  ctx.fillStyle =
    data.systemState === 'REJECTED'
      ? ERR_RED
      : data.systemState === 'VERIFIED'
        ? AMBER
        : HI_LAVENDER;
  ctx.fillText(data.systemState.slice(0, 11), 624, 136);
}

export interface InfinityDisplayBindings {
  opMat: THREE.MeshStandardMaterial | null;
  outMat: THREE.MeshStandardMaterial | null;
  matMat: THREE.MeshStandardMaterial | null;
  frontMat: THREE.MeshStandardMaterial | null;
  opOrigTex: THREE.Texture | null;
  outOrigTex: THREE.Texture | null;
  matOrigTex: THREE.Texture | null;
  frontOrigTex: THREE.Texture | null;
}

interface InfinityDisplaysProps {
  bindings: InfinityDisplayBindings;
  operationData: InfinityOperationDisplayData;
  outputData: InfinityOutputDisplayData;
  matrixData: InfinityMatrixDisplayData;
  frontData: InfinityFrontTelemetryData;
}

interface CanvasSlot {
  canvas: HTMLCanvasElement;
  tex: THREE.CanvasTexture;
  bg: CanvasImageSource | null;
}

function makeCanvasSlot(
  w: number,
  h: number,
  mat: THREE.MeshStandardMaterial | null,
  origTex: THREE.Texture | null,
  emissiveIntensity: number
): CanvasSlot | null {
  if (!mat || typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const bg = (origTex?.image as CanvasImageSource | undefined) ?? null;
  const tex = createMatchedCanvasTexture(canvas, origTex);
  mat.map = tex;
  mat.emissiveMap = tex;
  mat.emissive.set('#ffffff');
  mat.emissiveIntensity = emissiveIntensity;
  mat.needsUpdate = true;
  return { canvas, tex, bg };
}

export function InfinityDisplays({
  bindings,
  operationData,
  outputData,
  matrixData,
  frontData,
}: InfinityDisplaysProps) {
  const slotsRef = useRef<{
    op: CanvasSlot | null;
    out: CanvasSlot | null;
    mat: CanvasSlot | null;
    front: CanvasSlot | null;
  } | null>(null);

  useEffect(() => {
    const op = makeCanvasSlot(OP_DISPLAY_W, OP_DISPLAY_H, bindings.opMat, bindings.opOrigTex, 1.45);
    const out = makeCanvasSlot(OUT_DISPLAY_W, OUT_DISPLAY_H, bindings.outMat, bindings.outOrigTex, 1.45);
    const mat = makeCanvasSlot(MAT_DISPLAY_W, MAT_DISPLAY_H, bindings.matMat, bindings.matOrigTex, 1.45);
    const front = makeCanvasSlot(FRONT_DISPLAY_W, FRONT_DISPLAY_H, bindings.frontMat, bindings.frontOrigTex, 1.40);

    if (!op && !out && !mat && !front) return;
    slotsRef.current = { op, out, mat, front };

    return () => {
      slotsRef.current = null;
      op?.tex.dispose();
      out?.tex.dispose();
      mat?.tex.dispose();
      front?.tex.dispose();
    };
  }, [bindings]);

  useEffect(() => {
    const slot = slotsRef.current?.op;
    if (!slot) return;
    const ctx = slot.canvas.getContext('2d');
    if (ctx) {
      drawOperationDisplayCanvas(ctx, slot.bg, operationData);
      slot.tex.needsUpdate = true;
    }
  }, [bindings, operationData]);

  useEffect(() => {
    const slot = slotsRef.current?.out;
    if (!slot) return;
    const ctx = slot.canvas.getContext('2d');
    if (ctx) {
      drawOutputDisplayCanvas(ctx, slot.bg, outputData);
      slot.tex.needsUpdate = true;
    }
  }, [bindings, outputData]);

  useEffect(() => {
    const slot = slotsRef.current?.mat;
    if (!slot) return;
    const ctx = slot.canvas.getContext('2d');
    if (ctx) {
      drawMatrixDisplayCanvas(ctx, slot.bg, matrixData);
      slot.tex.needsUpdate = true;
    }
  }, [bindings, matrixData]);

  useEffect(() => {
    const slot = slotsRef.current?.front;
    if (!slot) return;
    const ctx = slot.canvas.getContext('2d');
    if (ctx) {
      drawFrontTelemetryDisplayCanvas(ctx, slot.bg, frontData);
      slot.tex.needsUpdate = true;
    }
  }, [bindings, frontData]);

  return null;
}
