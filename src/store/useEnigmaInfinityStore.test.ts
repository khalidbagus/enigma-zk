import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { INFINITY_SCENARIOS, useEnigmaInfinityStore } from './useEnigmaInfinityStore';
import { releaseAllKemSessions } from '../pqc/kem';
import { releaseAllDsaSessions } from '../pqc/signatures';

describe('useEnigmaInfinityStore state, scenarios, tamper-on-copy, and cancellation', () => {
  beforeEach(() => {
    useEnigmaInfinityStore.getState().resetAll();
  });

  afterEach(() => {
    useEnigmaInfinityStore.getState().resetAll();
    releaseAllKemSessions();
    releaseAllDsaSessions();
  });

  it('defines all 7 guided learning scenarios A..G cleanly', () => {
    expect(Object.keys(INFINITY_SCENARIOS)).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G']);

    const store = useEnigmaInfinityStore.getState();
    store.setScenario('B');
    expect(useEnigmaInfinityStore.getState().scenario).toBe('B');
    expect(useEnigmaInfinityStore.getState().noiseLevel).toBeGreaterThan(0);

    store.setScenario('C');
    expect(useEnigmaInfinityStore.getState().experience).toBe('math_lab');
    expect(useEnigmaInfinityStore.getState().mathLesson).toBe('polynomials');

    store.setScenario('E');
    expect(useEnigmaInfinityStore.getState().experience).toBe('ml_dsa');

    store.setScenario('F');
    expect(useEnigmaInfinityStore.getState().experience).toBe('ml_kem');
    expect(useEnigmaInfinityStore.getState().activeConcept).toBe('ml_kem');

    store.setScenario('G');
    expect(useEnigmaInfinityStore.getState().activeConcept).toBe('tamper');
  });

  it('updates Math Lab lattice, noise dial detent, polynomial steps, and patchbay routes', () => {
    const store = useEnigmaInfinityStore.getState();

    store.setBasisPreset('shear', 0.35);
    expect(useEnigmaInfinityStore.getState().basisPreset).toBe('shear');
    expect(useEnigmaInfinityStore.getState().basisMatrix.det).toBe(1);

    // Under shear s=0.35, B*[3,3,2] = [3, 4.47, 2] is closest to query [3, 4, 2]
    store.setQueryPoint([3, 4, 2]);
    expect(useEnigmaInfinityStore.getState().nearestNode.nodeId).toBe(
      'INF_LATTICE_NODE_X03_Y03_Z02'
    );

    // Switching back to orthogonal I3 snaps nearest lattice node directly to [3, 4, 2]
    store.setBasisPreset('orthogonal');
    expect(useEnigmaInfinityStore.getState().nearestNode.nodeId).toBe(
      'INF_LATTICE_NODE_X03_Y04_Z02'
    );

    store.cycleNoiseLevel();
    expect(useEnigmaInfinityStore.getState().noiseLevel).toBe(1);

    const beforeStage = useEnigmaInfinityStore.getState().polyStageActive;
    store.stepPolynomialStage();
    expect(useEnigmaInfinityStore.getState().polyStageActive).toBe(
      ((beforeStage % 4) + 1) as 1 | 2 | 3 | 4
    );

    store.applyGuidedPatchPreset(1);
    expect(useEnigmaInfinityStore.getState().patchRoutes.length).toBe(3);

    store.resetPatchRoutes();
    expect(useEnigmaInfinityStore.getState().patchRoutes.length).toBe(3);

    // Clicking an occupied socket ('A') unplugs 'A-J'; then clicking 'B' and 'K' creates custom route 'B-K'
    store.clickPatchSocket('A');
    expect(useEnigmaInfinityStore.getState().patchRoutes.length).toBe(2);
    store.clickPatchSocket('B');
    expect(useEnigmaInfinityStore.getState().pendingPatchSocket).toBe('B');
    store.clickPatchSocket('K');
    expect(useEnigmaInfinityStore.getState().pendingPatchSocket).toBeNull();
    expect(useEnigmaInfinityStore.getState().patchRoutes[2]?.id).toBe('B-K');

    store.clearAllPatchRoutes();
    expect(useEnigmaInfinityStore.getState().patchRoutes).toHaveLength(0);
    store.clickPatchSocket('Q');
    expect(useEnigmaInfinityStore.getState().pendingPatchSocket).toBe('Q');
    store.cancelPendingPatch();
    expect(useEnigmaInfinityStore.getState().pendingPatchSocket).toBeNull();
    store.clickPatchSocket('A');
    store.clickPatchSocket('J');
    expect(useEnigmaInfinityStore.getState().patchRoutes).toHaveLength(1);
    expect(useEnigmaInfinityStore.getState().patchRoutes[0]?.id).toBe('A-J');
  });

  it('executes complete HELLO ML-KEM + AES-256-GCM + ML-DSA demo, steps playback to complete, and enforces tamper-on-copy restore', async () => {
    const store = useEnigmaInfinityStore.getState();
    store.setMessageText('HELL');
    store.pressPhysicalKey('O');
    expect(useEnigmaInfinityStore.getState().activeLamp).toBe('O');

    await store.runCompleteMessageDemo();

    let st = useEnigmaInfinityStore.getState();
    expect(st.activeLamp).toBeNull();
    expect(st.demoId).toBeTruthy();
    expect(st.demoResult.stage).toBe('complete');
    expect(st.demoResult.recoveredMessage).toBe('HELLO');
    expect(st.demoResult.signatureValid).toBe(true);
    expect(st.demoResult.gcmAuthenticated).toBe(true);
    expect(st.demoResult.secretAgreed).toBe(true);

    // With reducedMotion=false and slower per-stage durations (~12.4s total), playback advances smoothly to 'complete'
    expect(st.workflowStage).toBe('kem_keygen');
    useEnigmaInfinityStore.getState().setPlaybackSpeed(0.5);
    expect(useEnigmaInfinityStore.getState().playbackSpeed).toBe(0.5);
    useEnigmaInfinityStore.getState().setPlaybackSpeed(1);
    for (let i = 0; i < 20; i++) {
      useEnigmaInfinityStore.getState().advancePlayback(0.9);
    }
    expect(useEnigmaInfinityStore.getState().workflowStage).toBe('complete');

    // Enable tamper on message copy -> immediate cryptographic rejection without plaintext echo
    await store.setTamperTarget('message');
    await store.toggleTamperSwitch(true);
    st = useEnigmaInfinityStore.getState();
    expect(st.tamperEnabled).toBe(true);
    expect(st.activeLamp).toBeNull();
    expect(st.workflowStage).toBe('rejected');
    expect(st.demoResult.tampered).toBe(true);
    expect(st.demoResult.failureLayer).toBe('signature');
    expect(st.demoResult.recoveredMessage).toBeNull();

    // Switch target to aes_ciphertext while active -> rejects at AES-GCM layer
    await store.setTamperTarget('aes_ciphertext');
    st = useEnigmaInfinityStore.getState();
    expect(st.workflowStage).toBe('rejected');
    expect(st.demoResult.failureLayer).toBe('aes_gcm');

    // Disable tamper -> restores exact original untampered bundle without losing HELLO
    await store.toggleTamperSwitch(false);
    st = useEnigmaInfinityStore.getState();
    expect(st.tamperEnabled).toBe(false);
    expect(st.workflowStage).toBe('complete');
    expect(st.demoResult.recoveredMessage).toBe('HELLO');
  });

  it('invalidates stale artifacts when switching ML-KEM or ML-DSA parameter sets and supports playback stepping', async () => {
    const store = useEnigmaInfinityStore.getState();
    await store.runCompleteMessageDemo();
    const initialToken = useEnigmaInfinityStore.getState().runToken;

    store.setKemParamId('ML-KEM-1024');
    let st = useEnigmaInfinityStore.getState();
    expect(st.kemParamId).toBe('ML-KEM-1024');
    expect(st.demoId).toBeNull();
    expect(st.workflowStage).toBe('idle');
    expect(st.runToken).toBeGreaterThan(initialToken);

    await store.runCompleteMessageDemo();
    store.pausePlayback();
    expect(useEnigmaInfinityStore.getState().isPaused).toBe(true);
    store.stepPlayback();
    expect(useEnigmaInfinityStore.getState().playbackCursor).toBe(1);
    store.replayPlayback();
    expect(useEnigmaInfinityStore.getState().isPlaying).toBe(true);
    expect(useEnigmaInfinityStore.getState().playbackCursor).toBe(0);
  });

  it('encrypts live keystrokes to cryptic lamp characters using established ML-KEM AES-256-GCM key', async () => {
    const store = useEnigmaInfinityStore.getState();
    store.setLiveCipherMode(true);
    expect(useEnigmaInfinityStore.getState().liveCipherMode).toBe(true);
    expect(useEnigmaInfinityStore.getState().standaloneKemMeta.secretsMatch).toBe(true);

    store.pressPhysicalKey('H');
    expect(useEnigmaInfinityStore.getState().livePlainStream).toBe('H');

    // Wait briefly for Web Crypto AES-GCM promise resolution
    await new Promise((r) => setTimeout(r, 40));
    const st = useEnigmaInfinityStore.getState();
    expect(st.liveCipherStream).toMatch(/^[A-Z]$/);
    expect(st.activeLamp).toBe(st.liveCipherStream);
  });
});
