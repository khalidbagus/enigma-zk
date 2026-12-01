import { beforeEach, describe, expect, it } from 'vitest';
import { createSeededRandomSource } from '../quantum/random';
import { QUANTUM_SCENARIOS, useQuantumStore } from './useQuantumStore';

describe('useQuantumStore lifecycle, scenarios, and cancellation guards', () => {
  beforeEach(() => {
    useQuantumStore.getState().resetExperiment();
    useQuantumStore.getState().clearPlugboard();
    useQuantumStore.getState().setScenario('A');
  });

  it('exposes Scenarios A-F with Scenario F defaulting to 2048 rounds', () => {
    expect(Object.keys(QUANTUM_SCENARIOS)).toEqual(['A', 'B', 'C', 'D', 'E', 'F']);
    expect(QUANTUM_SCENARIOS.F.roundCount).toBe(2048);

    useQuantumStore.getState().setScenario('C');
    expect(useQuantumStore.getState().eveEnabled).toBe(true);
    expect(useQuantumStore.getState().channelNoise).toBe(0);

    useQuantumStore.getState().setScenario('F');
    expect(useQuantumStore.getState().batchSize).toBe(2048);
    expect(useQuantumStore.getState().eveEnabled).toBe(false);
  });

  it('supports run, pause, resume, step, and reset transitions', () => {
    const store = useQuantumStore.getState();
    store.setBatchSize(64);
    store.runExperiment(createSeededRandomSource(42));

    let s = useQuantumStore.getState();
    expect(s.status).toBe('transmitting');
    expect(s.isPlaying).toBe(true);
    expect(s.experiment?.rounds).toHaveLength(64);
    expect(s.experiment?.events.length).toBeGreaterThan(0);

    s.pauseExperiment();
    s = useQuantumStore.getState();
    expect(s.isPlaying).toBe(false);
    expect(s.isPaused).toBe(true);

    s.resumeExperiment();
    s = useQuantumStore.getState();
    expect(s.isPaused).toBe(false);
    expect(s.isPlaying).toBe(true);

    s.stepExperiment();
    s = useQuantumStore.getState();
    expect(s.playbackRoundIndex).toBe(1);

    s.resetExperiment();
    s = useQuantumStore.getState();
    expect(s.status).toBe('idle');
    expect(s.experiment).toBeNull();
    expect(s.isPlaying).toBe(false);
  });

  it('supports manual state controls, rotor stepping, and plugboard pairs', () => {
    const s0 = useQuantumStore.getState();
    s0.setScenario('E');
    s0.setManualState('D');
    expect(useQuantumStore.getState().manualAliceBasis).toBe('X');
    expect(useQuantumStore.getState().manualAliceBit).toBe(0);

    s0.stepRotorSelector(0);
    expect(useQuantumStore.getState().manualAliceBit).toBe(1);
    expect(useQuantumStore.getState().selectedBlochState).toBe('A');

    s0.stepExperiment(createSeededRandomSource(7));
    expect(useQuantumStore.getState().manualRounds).toHaveLength(1);
    expect(useQuantumStore.getState().experiment?.estimation.status).toBe('insufficient_data');

    s0.clickPlugSocket('A');
    s0.clickPlugSocket('Q');
    expect(useQuantumStore.getState().plugboard).toEqual([['A', 'Q']]);
    s0.clearPlugboard();
    expect(useQuantumStore.getState().plugboard).toEqual([]);
  });

  it('ignores stale AES demo completions when resetExperiment advances runToken', async () => {
    const store = useQuantumStore.getState();
    store.setScenario('F');
    store.runExperiment(createSeededRandomSource(123));

    const promise = useQuantumStore.getState().executeAesDemo();
    useQuantumStore.getState().resetExperiment();
    await promise;

    expect(useQuantumStore.getState().experiment).toBeNull();
    expect(useQuantumStore.getState().aesDemo).toBeNull();
    expect(useQuantumStore.getState().isAesBusy).toBe(false);
  });

  it('types into AES plaintext in Auto mode and streams 5-bit photons (A=00000..Z=11001) in Manual mode', () => {
    const store = useQuantumStore.getState();
    expect(store.aesPlaintext).toBe('HELLO');
    store.setAesPlaintext('Q');
    store.pressPhysicalKey('K');

    let s = useQuantumStore.getState();
    expect(s.pressedKey).toBe('K');
    expect(s.activeLamp).toBe('K');
    expect(s.aesPlaintext).toBe('QK');

    s.backspaceAesPlaintext();
    expect(useQuantumStore.getState().aesPlaintext).toBe('Q');

    // Manual mode 5-bit stream lights that typed letter's lamp directly
    s.setScenario('E');
    s.setManualAliceBasis('Z');
    s.pressPhysicalKey('A', createSeededRandomSource(11));

    s = useQuantumStore.getState();
    expect(s.lastTypedLetter).toBe('A');
    expect(s.lastTypedBits).toBe('00000');
    expect(s.activeLamp).toBe('A');
    expect(s.manualRounds).toHaveLength(5);
    expect(s.manualRounds.map((r) => r.aliceBit)).toEqual([0, 0, 0, 0, 0]);

    s.pressPhysicalKey('Z', createSeededRandomSource(12));
    s = useQuantumStore.getState();
    expect(s.lastTypedLetter).toBe('Z');
    expect(s.lastTypedBits).toBe('11001');
    expect(s.activeLamp).toBe('Z');
    expect(s.manualRounds).toHaveLength(10);
    expect(s.manualRounds.slice(5).map((r) => r.aliceBit)).toEqual([1, 1, 0, 0, 1]);
  });

  it('runs the 2-Stage Secure Message Demo (Stage 1 QKD -> Stage 2 AES-256-GCM + cipher lamps) and blocks Stage 2 if Eve aborts', async () => {
    const store = useQuantumStore.getState();
    store.setReducedMotion(true);
    store.setAesPlaintext('HELLO');

    // With Eve enabled, Stage 1 aborts and Stage 2 remains blocked
    store.setEveEnabled(true);
    store.runStage1KeyEstablishment(createSeededRandomSource(101));
    expect(useQuantumStore.getState().experiment?.estimation.status).toBe('aborted');
    expect(useQuantumStore.getState().experiment?.privacy.aes256Eligible).toBe(false);

    // Bypass Eve and establish 2,048-round BB84 key in Stage 1
    store.setEveEnabled(false);
    store.setChannelNoise(0);
    store.runStage1KeyEstablishment(createSeededRandomSource(2026));
    const s1 = useQuantumStore.getState();
    expect(s1.experiment?.rounds).toHaveLength(2048);
    expect(s1.experiment?.privacy.aes256Eligible).toBe(true);

    // Stage 2 sends HELLO, populates 5-letter cipher lamp trace, and verifies AES-256-GCM
    await store.runStage2AnimatedSend();
    const s2 = useQuantumStore.getState();
    expect(s2.lastCipherTrace).toHaveLength(5);
    expect(s2.aesDemo?.verified).toBe(true);
    expect(s2.aesDemo?.decryptedPlaintext).toBe('HELLO');
    expect(s2.isSendingMessage).toBe(false);
  });
});
