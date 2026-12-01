import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { Bb84ExperimentResult, ExperimentStatus, PhotonRoundRecord } from '../quantum/types';

export const EXPERIMENT_DISPLAY_WIDTH = 384;
export const EXPERIMENT_DISPLAY_HEIGHT = 512;
export const QBER_DISPLAY_WIDTH = 256;
export const QBER_DISPLAY_HEIGHT = 160;
export const QBER_BAR_MAX_SCALE = 0.5; // Documented 0% - 50% horizontal indicator scale

export interface ExperimentDisplayState {
  readonly rounds: readonly PhotonRoundRecord[];
  readonly visibleRoundLimit: number;
  readonly siftedPreviewBits: string;
  readonly status: ExperimentStatus;
  readonly eveEnabled: boolean;
}

export interface QberDisplayState {
  readonly qber: number | null; // fraction in [0, 1], or null if insufficient/idle
  readonly abortThreshold: number;
}

function drawFallbackExperimentBg(ctx: CanvasRenderingContext2D): void {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  ctx.fillStyle = '#0B111C';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#1677FF';
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, w - 12, h - 12);
  ctx.fillStyle = '#54DFFF';
  ctx.font = 'bold 26px Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('KEY SIFTING', w / 2, 42);
  ctx.fillStyle = '#329CF5';
  ctx.font = 'bold 16px Consolas, monospace';
  ctx.fillText('BB84 PROTOCOL', w / 2, 66);
  ctx.strokeStyle = '#174CB8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(18, 78);
  ctx.lineTo(w - 18, 78);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.font = 'bold 22px Consolas, monospace';
  const rows: [string, number, string][] = [
    ['A-BIT:', 120, '#F4EFE5'],
    ['A-BAS:', 162, '#329CF5'],
    ['B-BAS:', 204, '#329CF5'],
    ['B-BIT:', 246, '#F4EFE5'],
    ['KEEP :', 292, '#54DFFF'],
  ];
  for (const [label, y, color] of rows) {
    ctx.fillStyle = color;
    ctx.fillText(label, 24, y);
  }

  ctx.fillStyle = '#12243D';
  ctx.fillRect(18, 336, 348, 148);
  ctx.strokeStyle = '#329CF5';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(18, 336, 348, 148);
  ctx.fillStyle = '#329CF5';
  ctx.textAlign = 'center';
  ctx.font = 'bold 17px Consolas, monospace';
  ctx.fillText('SIFTED KEY', w / 2, 365);
}

function drawFallbackQberBg(ctx: CanvasRenderingContext2D): void {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  ctx.fillStyle = '#0B111C';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#1677FF';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, w - 8, h - 8);
  ctx.fillStyle = '#329CF5';
  ctx.textAlign = 'center';
  ctx.font = 'bold 18px Consolas, monospace';
  ctx.fillText('QBER MONITOR', w / 2, 31);
}

/**
 * Renders live BB84 sifting telemetry onto `q_display_experiment.png` (384x512),
 * preserving static artwork & borders and clearing only the variable data regions.
 */
export function drawExperimentDisplayCanvas(
  ctx: CanvasRenderingContext2D,
  bgImage: CanvasImageSource | null,
  data: ExperimentDisplayState
): void {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;

  if (bgImage) {
    ctx.drawImage(bgImage, 0, 0, w, h);
  } else {
    drawFallbackExperimentBg(ctx);
  }

  // Mask ONLY variable bit/basis trace area (preserving static left row labels at x=24..114)
  ctx.fillStyle = '#0B111C';
  ctx.fillRect(114, 92, 254, 218);

  const visibleSlice = data.rounds.slice(
    Math.max(0, data.visibleRoundLimit - 6),
    data.visibleRoundLimit
  );

  const aBits = visibleSlice.map((r) => String(r.aliceBit));
  const aBas = visibleSlice.map((r) => (r.aliceBasis === 'Z' ? '+' : 'x'));
  const bBas = visibleSlice.map((r) => (r.bobBasis === 'Z' ? '+' : 'x'));
  const bBits = visibleSlice.map((r) => (r.basisMatch ? String(r.bobBit) : '-'));
  const keeps = visibleSlice.map((r) => (r.basisMatch ? 'Y' : '.'));

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = 'bold 21px Consolas, monospace';

  const drawCols = (vals: string[], y: number, color: string) => {
    ctx.fillStyle = color;
    if (vals.length === 0) {
      ctx.fillStyle = '#475569';
      ctx.fillText('- - - - - -', 124, y);
      return;
    }
    vals.forEach((v, idx) => {
      ctx.fillStyle = v === 'Y' ? '#54DFFF' : v === '.' ? '#64748B' : color;
      ctx.fillText(v, 124 + idx * 38, y);
    });
  };

  drawCols(aBits, 102, '#F4EFE5');
  drawCols(aBas, 144, '#329CF5');
  drawCols(bBas, 186, '#329CF5');
  drawCols(bBits, 228, '#F4EFE5');
  drawCols(keeps, 274, '#54DFFF');

  // Mask ONLY lower box dynamic fields (preserving "SIFTED KEY" heading at y=348..372)
  ctx.fillStyle = '#12243D';
  ctx.fillRect(24, 374, 336, 106);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#54DFFF';
  ctx.font = 'bold 28px Consolas, monospace';
  const keyText =
    data.siftedPreviewBits.length > 0
      ? data.siftedPreviewBits.slice(0, 12)
      : '----';
  ctx.fillText(keyText, w / 2, 397);

  ctx.fillStyle =
    data.status === 'aborted'
      ? '#FF6961'
      : data.status === 'accepted'
        ? '#54DFFF'
        : '#F4EFE5';
  ctx.font = 'bold 17px Consolas, monospace';
  ctx.fillText(`STATUS: ${data.status.toUpperCase()}`, w / 2, 437);

  ctx.fillStyle = data.eveEnabled ? '#FF6961' : '#329CF5';
  ctx.font = 'bold 17px Consolas, monospace';
  ctx.fillText(`EVE: ${data.eveEnabled ? 'INTERCEPT' : 'BYPASS'}`, w / 2, 463);
}

/**
 * Renders authoritative live QBER onto `q_display_qber.png` (256x160),
 * preserving border and title, replacing sample 0.0% and indicator bar.
 * Indicator scale: 0% to 50% (11% threshold marker at x = 66px).
 */
export function drawQberDisplayCanvas(
  ctx: CanvasRenderingContext2D,
  bgImage: CanvasImageSource | null,
  data: QberDisplayState
): void {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;

  if (bgImage) {
    ctx.drawImage(bgImage, 0, 0, w, h);
  } else {
    drawFallbackQberBg(ctx);
  }

  // Clear numeric readout region (y: 41..104)
  ctx.fillStyle = '#0B111C';
  ctx.fillRect(16, 41, 224, 63);

  const isAborted = data.qber !== null && data.qber >= data.abortThreshold;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 44px Consolas, monospace';
  ctx.fillStyle = data.qber === null ? '#64748B' : isAborted ? '#FF6961' : '#54DFFF';

  const qberText =
    data.qber === null ? '--.-%' : `${(data.qber * 100).toFixed(1)}%`;
  ctx.fillText(qberText, w / 2, 73);

  // Redraw horizontal indicator bar (x: 18..238, y: 114..136, width 220px, 0..50% scale)
  const barX = 18;
  const barY = 114;
  const barW = 220;
  const barH = 22;
  ctx.fillStyle = '#1B2433';
  ctx.fillRect(barX, barY, barW, barH);

  // Subtle red high-risk zone on right (> 40% of 0..50% bar) matching original visual band
  ctx.fillStyle = isAborted ? '#7F1D1D' : '#3B181A';
  ctx.fillRect(194, barY, 44, barH);

  if (data.qber !== null) {
    const normalized = Math.max(0, Math.min(1, data.qber / QBER_BAR_MAX_SCALE));
    const fillW = Math.max(4, Math.round(normalized * barW));
    ctx.fillStyle = isAborted ? '#FF3B30' : '#1677FF';
    ctx.fillRect(barX, barY, fillW, barH);
  }

  // 11% abort threshold tick line
  const threshX = barX + Math.round((data.abortThreshold / QBER_BAR_MAX_SCALE) * barW);
  ctx.fillStyle = '#F4EFE5';
  ctx.fillRect(threshX - 1, barY - 2, 2, barH + 4);
}

/**
 * Creates a CanvasTexture preserving the original glTF texture's UV transform & flipY.
 */
export function createMatchedCanvasTexture(
  canvas: HTMLCanvasElement,
  originalTex: THREE.Texture | null
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;

  if (originalTex) {
    tex.flipY = originalTex.flipY;
    tex.offset.copy(originalTex.offset);
    tex.repeat.copy(originalTex.repeat);
    tex.rotation = originalTex.rotation;
    tex.center.copy(originalTex.center);
    tex.wrapS = originalTex.wrapS;
    tex.wrapT = originalTex.wrapT;
  } else {
    tex.flipY = false;
  }

  tex.needsUpdate = true;
  return tex;
}

export interface QuantumDisplayBindings {
  expMat: THREE.MeshStandardMaterial | null;
  qberMat: THREE.MeshStandardMaterial | null;
  expOrigTex: THREE.Texture | null;
  qberOrigTex: THREE.Texture | null;
}

interface QuantumDisplaysControllerProps {
  bindings: QuantumDisplayBindings;
  experiment: Bb84ExperimentResult | null;
  playbackRoundIndex: number;
  isPlaying: boolean;
  status: ExperimentStatus;
  eveEnabled: boolean;
}

/**
 * Non-visual controller syncing offscreen canvases & CanvasTextures to cloned GLB display materials
 * strictly when experiment state or visible round index changes (never inside useFrame).
 */
export function QuantumDisplays({
  bindings,
  experiment,
  playbackRoundIndex,
  isPlaying,
  status,
  eveEnabled,
}: QuantumDisplaysControllerProps) {
  const resourcesRef = useRef<{
    expCanvas: HTMLCanvasElement;
    expTex: THREE.CanvasTexture;
    expBg: CanvasImageSource | null;
    qberCanvas: HTMLCanvasElement;
    qberTex: THREE.CanvasTexture;
    qberBg: CanvasImageSource | null;
  } | null>(null);

  useEffect(() => {
    if (!bindings.expMat || !bindings.qberMat || typeof document === 'undefined') {
      return;
    }

    const expCanvas = document.createElement('canvas');
    expCanvas.width = EXPERIMENT_DISPLAY_WIDTH;
    expCanvas.height = EXPERIMENT_DISPLAY_HEIGHT;
    const expBg = (bindings.expOrigTex?.image as CanvasImageSource | undefined) ?? null;
    const expTex = createMatchedCanvasTexture(expCanvas, bindings.expOrigTex);

    const qberCanvas = document.createElement('canvas');
    qberCanvas.width = QBER_DISPLAY_WIDTH;
    qberCanvas.height = QBER_DISPLAY_HEIGHT;
    const qberBg = (bindings.qberOrigTex?.image as CanvasImageSource | undefined) ?? null;
    const qberTex = createMatchedCanvasTexture(qberCanvas, bindings.qberOrigTex);

    const expCtx = expCanvas.getContext('2d');
    if (expCtx) {
      drawExperimentDisplayCanvas(expCtx, expBg, {
        rounds: [],
        visibleRoundLimit: 0,
        siftedPreviewBits: '',
        status: 'idle',
        eveEnabled: false,
      });
      expTex.needsUpdate = true;
    }

    const qberCtx = qberCanvas.getContext('2d');
    if (qberCtx) {
      drawQberDisplayCanvas(qberCtx, qberBg, {
        qber: null,
        abortThreshold: 0.11,
      });
      qberTex.needsUpdate = true;
    }

    bindings.expMat.map = expTex;
    bindings.expMat.emissiveMap = expTex;
    bindings.expMat.emissive.set('#ffffff');
    bindings.expMat.emissiveIntensity = 1.45;
    bindings.expMat.needsUpdate = true;

    bindings.qberMat.map = qberTex;
    bindings.qberMat.emissiveMap = qberTex;
    bindings.qberMat.emissive.set('#ffffff');
    bindings.qberMat.emissiveIntensity = 1.55;
    bindings.qberMat.needsUpdate = true;

    resourcesRef.current = {
      expCanvas,
      expTex,
      expBg,
      qberCanvas,
      qberTex,
      qberBg,
    };

    return () => {
      expTex.dispose();
      qberTex.dispose();
      resourcesRef.current = null;
    };
  }, [bindings.expMat, bindings.qberMat, bindings.expOrigTex, bindings.qberOrigTex]);

  useEffect(() => {
    const res = resourcesRef.current;
    if (!res) return;

    const rounds = experiment?.rounds ?? [];
    const visibleRoundLimit =
      rounds.length === 0
        ? 0
        : isPlaying
          ? Math.min(rounds.length, playbackRoundIndex + 1)
          : rounds.length;

    const remainingBits = experiment?.estimation.remainingAliceBits ?? [];
    const siftedPreview =
      remainingBits.length > 0
        ? remainingBits.slice(0, 12).join('')
        : (experiment?.sifting.aliceBits.slice(0, 12).join('') ?? '');

    const expCtx = res.expCanvas.getContext('2d');
    if (expCtx) {
      drawExperimentDisplayCanvas(expCtx, res.expBg, {
        rounds,
        visibleRoundLimit,
        siftedPreviewBits: siftedPreview,
        status,
        eveEnabled,
      });
      res.expTex.needsUpdate = true;
    }

    const qberCtx = res.qberCanvas.getContext('2d');
    if (qberCtx) {
      drawQberDisplayCanvas(qberCtx, res.qberBg, {
        qber: experiment?.estimation.qber ?? null,
        abortThreshold: experiment?.estimation.abortThreshold ?? 0.11,
      });
      res.qberTex.needsUpdate = true;
    }
  }, [
    bindings.expMat,
    bindings.qberMat,
    bindings.expOrigTex,
    bindings.qberOrigTex,
    experiment,
    playbackRoundIndex,
    isPlaying,
    status,
    eveEnabled,
  ]);

  return null;
}
