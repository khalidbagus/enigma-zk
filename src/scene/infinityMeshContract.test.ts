import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import {
  classifyInfinityNodeName,
  INF_ALL_CONTRACT_NAMES,
  INF_ANCHOR_NAMES,
  INF_REQUIRED_NODES,
  resolveInfinityTarget,
  validateInfinityMeshContract,
} from './infinityMeshContract';
import {
  drawFrontTelemetryDisplayCanvas,
  drawMatrixDisplayCanvas,
  drawOperationDisplayCanvas,
  drawOutputDisplayCanvas,
  FRONT_DISPLAY_H,
  FRONT_DISPLAY_W,
  MAT_DISPLAY_H,
  MAT_DISPLAY_W,
  OP_DISPLAY_H,
  OP_DISPLAY_W,
  OUT_DISPLAY_H,
  OUT_DISPLAY_W,
} from './InfinityDisplays';
import { createEmptyKemMetadata } from '../pqc/kem';
import { createEmptyDsaMetadata } from '../pqc/signatures';
import { createIdleMessageDemoResult } from '../pqc/messageDemo';
import { addPolynomialsMod } from '../pqc/playground/polynomials';
import { solveToyLwe } from '../pqc/playground/toyLwe';

function parseGlbNodeNames(bytes: Uint8Array): string[] {
  const decoder = new TextDecoder('utf-8');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const magic = decoder.decode(bytes.subarray(0, 4));
  if (magic !== 'glTF') throw new Error(`Invalid GLB magic: ${magic}`);
  const chunkLen = view.getUint32(12, true);
  const chunkType = decoder.decode(bytes.subarray(16, 20));
  if (chunkType !== 'JSON') throw new Error(`Expected JSON chunk, got ${chunkType}`);
  const gltfJson = JSON.parse(decoder.decode(bytes.subarray(20, 20 + chunkLen))) as {
    nodes?: { name?: string }[];
  };
  return (gltfJson.nodes ?? []).map((n) => n.name).filter((n): n is string => Boolean(n));
}

function createMockContext(width: number, height: number) {
  const calls: { fn: string; args: unknown[] }[] = [];
  const ctx = {
    canvas: { width, height },
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    drawImage: vi.fn((...args: unknown[]) => calls.push({ fn: 'drawImage', args })),
    fillRect: vi.fn((...args: unknown[]) => calls.push({ fn: 'fillRect', args })),
    strokeRect: vi.fn((...args: unknown[]) => calls.push({ fn: 'strokeRect', args })),
    fillText: vi.fn((...args: unknown[]) => calls.push({ fn: 'fillText', args })),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(),
  } as unknown as CanvasRenderingContext2D;
  return { ctx, calls };
}

describe('ENIGMA Infinity GLB Mesh Contract & Displays', () => {
  it('promotes the exact validated static GLB to public/models/enigma_infinity.glb with all 254 required nodes', async () => {
    const fsModName = 'node:' + 'fs';
    const cryptoModName = 'node:' + 'crypto';
    const fsMod = (await import(/* @vite-ignore */ fsModName)) as {
      existsSync: (url: URL) => boolean;
      readFileSync: (url: URL) => Uint8Array;
    };
    const cryptoMod = (await import(/* @vite-ignore */ cryptoModName)) as {
      createHash: (alg: string) => { update: (data: Uint8Array) => { digest: (enc: string) => string } };
    };

    const APPROVED_INFINITY_GLB_SHA256 =
      'a3957ddf996784e7a0859c51aa0111757dff7e55730a1903b9ab5fa3907a49bc';

    const prodUrl = new URL('../../public/models/enigma_infinity.glb', import.meta.url);
    const srcUrl = new URL(
      '../../assets-src/machines/enigma_infinity_phase1/ENIGMA_INFINITY_Static.glb',
      import.meta.url,
    );

    const prodBytes = new Uint8Array(fsMod.readFileSync(prodUrl));
    const prodHash = cryptoMod.createHash('sha256').update(prodBytes).digest('hex');
    expect(prodHash).toBe(APPROVED_INFINITY_GLB_SHA256);

    if (fsMod.existsSync(srcUrl)) {
      const srcBytes = new Uint8Array(fsMod.readFileSync(srcUrl));
      const srcHash = cryptoMod.createHash('sha256').update(srcBytes).digest('hex');
      expect(prodHash).toBe(srcHash);
    }

    const names = parseGlbNodeNames(prodBytes);
    const root = new THREE.Group();
    for (const nodeName of names) {
      const node = new THREE.Object3D();
      node.name = nodeName;
      root.add(node);
    }

    const report = validateInfinityMeshContract(root);
    expect(INF_REQUIRED_NODES.length).toBe(171);
    expect(INF_ALL_CONTRACT_NAMES.length).toBe(254);
    expect(report.valid).toBe(true);
    expect(report.missing).toEqual([]);
    expect(report.foundCount).toBe(254);
    expect(report.totalRequired).toBe(254);

    for (const anchor of INF_ANCHOR_NAMES) {
      expect(names).toContain(anchor);
    }
  });

  it('classifies interactive targets directly and via Three.js parent hierarchy traversal', () => {
    expect(classifyInfinityNodeName('Key_H')).toMatchObject({ kind: 'key', letter: 'H' });
    expect(classifyInfinityNodeName('Socket_A')).toMatchObject({ kind: 'socket', letter: 'A' });
    expect(classifyInfinityNodeName('INF_BTN_SEND')).toMatchObject({
      kind: 'button',
      buttonId: 'INF_BTN_SEND',
    });
    expect(classifyInfinityNodeName('INF_NOISE_DIAL')).toMatchObject({ kind: 'noise_dial' });
    expect(classifyInfinityNodeName('INF_LATTICE_NODE_X04_Y02_Z01')).toMatchObject({
      kind: 'lattice_node',
      nodeId: 'INF_LATTICE_NODE_X04_Y02_Z01',
    });

    const parent = new THREE.Group();
    parent.name = 'INF_KEY_CAPSULE';
    const child = new THREE.Mesh();
    child.name = 'INF_KEY_CAPSULE_CORE_SUBMESH';
    parent.add(child);
    expect(resolveInfinityTarget(child)).toMatchObject({ kind: 'key_capsule' });
  });

  it('draws all 4 Infinity CanvasTextures cleanly without emitting secret material', () => {
    const op = createMockContext(OP_DISPLAY_W, OP_DISPLAY_H);
    drawOperationDisplayCanvas(op.ctx, {} as CanvasImageSource, {
      algorithmLabel: 'ML-KEM-768',
      parameterLabel: 'k=3 · q=3329',
      operationLabel: 'ENCAPSULATE',
      workflowStage: 'complete',
      completedStages: 4,
      errorReason: null,
    });
    expect(op.calls.some((c) => c.fn === 'fillText' && String(c.args[0]).includes('VERIFIED'))).toBe(
      true
    );

    const out = createMockContext(OUT_DISPLAY_W, OUT_DISPLAY_H);
    drawOutputDisplayCanvas(out.ctx, {} as CanvasImageSource, {
      kemMeta: { ...createEmptyKemMetadata('ML-KEM-768'), hasKeypair: true, publicKeyBytesLen: 1184 },
      dsaMeta: createEmptyDsaMetadata('ML-DSA-65'),
      demoResult: {
        ...createIdleMessageDemoResult('ML-KEM-768', 'ML-DSA-65'),
        stage: 'rejected',
        tampered: true,
        failureLayer: 'signature',
      },
      tamperEnabled: true,
    });
    const outTexts = out.calls.filter((c) => c.fn === 'fillText').map((c) => String(c.args[0]));
    expect(outTexts.some((t) => t.includes('REJECT (SIGNATURE)'))).toBe(true);
    expect(outTexts.some((t) => t.includes('ON (COPY)'))).toBe(true);

    const mat = createMockContext(MAT_DISPLAY_W, MAT_DISPLAY_H);
    const toyLwe = solveToyLwe({ q: 17, seed: 2026 });
    drawMatrixDisplayCanvas(mat.ctx, null, {
      q: 17,
      polyResult: addPolynomialsMod([1, 2, 3, 4], [5, 6, 7, 8], 17),
      toyLwe,
      nearestNodeId: 'INF_LATTICE_NODE_X02_Y02_Z01',
      nearestCoords: [2, 2, 1],
      nearestDist: 0,
      noiseLevel: 0,
    });
    const matTexts = mat.calls.filter((c) => c.fn === 'fillText').map((c) => String(c.args[0]));
    expect(matTexts.some((t) => t.includes('TOY MODULAR ARITHMETIC'))).toBe(true);
    expect(matTexts.some((t) => t.includes(`b=[${toyLwe.bModQ.join(', ')}]`))).toBe(true);
    expect(matTexts.some((t) => t.includes('(2,2,1) | d=0.00'))).toBe(true);

    const front = createMockContext(FRONT_DISPLAY_W, FRONT_DISPLAY_H);
    drawFrontTelemetryDisplayCanvas(front.ctx, null, {
      kemStatus: 'AGREED',
      dsaStatus: 'VALID',
      cipherLabel: 'AES-256-GCM',
      coeffs: [3, 8, 10, 12],
      routeCount: 3,
      maxRoutes: 3,
      tamperEnabled: false,
      systemState: 'AUTH VERIFIED · PQC',
      recoveredMessage: 'HELLO',
      activeLamp: 'H',
    });
    expect(
      front.calls.some((c) => c.fn === 'fillText' && String(c.args[0]).includes('MSG:HELLO'))
    ).toBe(true);
  });
});
