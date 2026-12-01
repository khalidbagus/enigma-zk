import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import {
  createMatchedCanvasTexture,
  drawExperimentDisplayCanvas,
  drawQberDisplayCanvas,
  EXPERIMENT_DISPLAY_HEIGHT,
  EXPERIMENT_DISPLAY_WIDTH,
  QBER_DISPLAY_HEIGHT,
  QBER_DISPLAY_WIDTH,
} from './QuantumDisplays';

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

describe('QuantumDisplays live CanvasTexture & UV helpers', () => {
  it('renders Q_EXPERIMENT_DISPLAY preserving background image and masking variable regions', () => {
    const { ctx, calls } = createMockContext(
      EXPERIMENT_DISPLAY_WIDTH,
      EXPERIMENT_DISPLAY_HEIGHT
    );
    const fakeBg = {} as CanvasImageSource;

    drawExperimentDisplayCanvas(ctx, fakeBg, {
      rounds: [],
      visibleRoundLimit: 0,
      siftedPreviewBits: '',
      status: 'idle',
      eveEnabled: false,
    });

    expect(calls[0]?.fn).toBe('drawImage');
    const textStrings = calls
      .filter((c) => c.fn === 'fillText')
      .map((c) => String(c.args[0]));
    expect(textStrings).toContain('STATUS: IDLE');
    expect(textStrings).toContain('EVE: BYPASS');
  });

  it('renders QBER display with --.-% before sufficient samples and percentage after', () => {
    const { ctx: idleCtx, calls: idleCalls } = createMockContext(
      QBER_DISPLAY_WIDTH,
      QBER_DISPLAY_HEIGHT
    );
    drawQberDisplayCanvas(idleCtx, null, { qber: null, abortThreshold: 0.11 });
    expect(
      idleCalls.filter((c) => c.fn === 'fillText').map((c) => c.args[0])
    ).toContain('--.-%');

    const { ctx: activeCtx, calls: activeCalls } = createMockContext(
      QBER_DISPLAY_WIDTH,
      QBER_DISPLAY_HEIGHT
    );
    drawQberDisplayCanvas(activeCtx, {} as CanvasImageSource, {
      qber: 0.254,
      abortThreshold: 0.11,
    });
    expect(
      activeCalls.filter((c) => c.fn === 'fillText').map((c) => c.args[0])
    ).toContain('25.4%');
  });

  it('copies flipY and UV transform from original GLB texture cleanly', () => {
    const orig = new THREE.Texture();
    orig.flipY = false;
    orig.offset.set(0.1, 0.2);
    orig.repeat.set(0.5, 0.5);
    orig.rotation = 0.25;
    orig.center.set(0.5, 0.5);

    const matched = createMatchedCanvasTexture({} as HTMLCanvasElement, orig);
    expect(matched.flipY).toBe(false);
    expect(matched.colorSpace).toBe(THREE.SRGBColorSpace);
    expect(matched.offset.x).toBeCloseTo(0.1, 6);
    expect(matched.repeat.y).toBeCloseTo(0.5, 6);
    expect(matched.rotation).toBeCloseTo(0.25, 6);
    matched.dispose();
  });
});
