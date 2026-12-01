import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { isLetter, type Letter } from '../enigma/engine';
import type {
  DsaPublicMetadata,
  KemPublicMetadata,
  MessageDemoResult,
  NoiseDetentLevel,
  WorkflowStageId,
} from '../pqc/types';
import { ALL_LETTERS } from './meshContract';

export interface InfinityKeyMaterialEntry {
  mat: THREE.MeshStandardMaterial;
  baseEmissive: THREE.Color;
  baseIntensity: number;
}

export interface InfinityIndicatorBindings {
  lamps: Map<Letter, THREE.MeshStandardMaterial[]>;
  keyMats: Map<Letter, InfinityKeyMaterialEntry[]>;
  matrixCells: (THREE.MeshStandardMaterial | null)[];
  rotorWinTrims: (THREE.MeshStandardMaterial | null)[];
  rotorMarkers: (THREE.MeshStandardMaterial | null)[];
  polyStageLeds: (THREE.MeshStandardMaterial | null)[];
  polySensors: (THREE.MeshStandardMaterial | null)[];
  noiseTicks: (THREE.MeshStandardMaterial | null)[];
  noiseLevelLed: THREE.MeshStandardMaterial | null;
  noiseCore: THREE.MeshStandardMaterial | null;
  noiseCoreObj: THREE.Object3D | null;
  publicKeyLed: THREE.MeshStandardMaterial | null;
  encapsulateLed: THREE.MeshStandardMaterial | null;
  decapsulateLed: THREE.MeshStandardMaterial | null;
  senderSecretLed: THREE.MeshStandardMaterial | null;
  recipientSecretLed: THREE.MeshStandardMaterial | null;
  secretMatchLed: THREE.MeshStandardMaterial | null;
  capsuleLed: THREE.MeshStandardMaterial | null;
  capsuleCoreMat: THREE.MeshStandardMaterial | null;
  sigValidLed: THREE.MeshStandardMaterial | null;
  sigInvalidLed: THREE.MeshStandardMaterial | null;
  tamperSwitchLed: THREE.MeshStandardMaterial | null;
  matrixStatusLed: THREE.MeshStandardMaterial | null;
}

interface InfinityIndicatorsProps {
  bindings: InfinityIndicatorBindings;
  pressedKey: Letter | null;
  activeLamp: Letter | null;
  liveCipherMode: boolean;
  activePolyStage: 0 | 1 | 2 | 3 | 4;
  matrixCellActiveFlags: readonly boolean[];
  noiseLevel: NoiseDetentLevel;
  kemMeta: KemPublicMetadata;
  dsaMeta: DsaPublicMetadata;
  demoResult: MessageDemoResult;
  workflowStage: WorkflowStageId;
  tamperEnabled: boolean;
  keyCapsuleInserted: boolean;
  isPlaying: boolean;
  playbackPhase: number;
  reducedMotion: boolean;
}

const VIOLET_DIM = new THREE.Color('#26183F');
const VIOLET_MID = new THREE.Color('#7038D4');
const VIOLET_BRT = new THREE.Color('#A16BF5');
const VIOLET_LGT = new THREE.Color('#BB86FC');
const BLUE_PQC = new THREE.Color('#3B82F6');
const CYAN_PQC = new THREE.Color('#22D3EE');
const INDIGO_PQC = new THREE.Color('#6366F1');
const LAVENDER = new THREE.Color('#D9C2FF');
const AMBER = new THREE.Color('#FFC857');
const RED_ALERT = new THREE.Color('#FF3B30');
const LAMP_UNLIT = new THREE.Color('#807994');

export function InfinityIndicators({
  bindings,
  pressedKey,
  activeLamp,
  liveCipherMode,
  activePolyStage,
  matrixCellActiveFlags,
  noiseLevel,
  kemMeta,
  dsaMeta,
  demoResult,
  workflowStage,
  tamperEnabled,
  keyCapsuleInserted,
  isPlaying,
  playbackPhase,
  reducedMotion,
}: InfinityIndicatorsProps) {
  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const lerpT = 1 - Math.exp(-15 * dt);
    const t = clock.elapsedTime;

    // 1. Stage-aware Lamp_A..Z illumination:
    //    - Rejected / Tampered: all lamps stay dark (zero plaintext disclosure)
    //    - AES-256-GCM encryption: sweep public ciphertext bytes projected onto A..Z in Cyan
    //    - verify_and_open: single clean sequential pass of verified recovered message in Amber
    //    - complete: settles calmly dark (no infinite flashing); holds subtle final letter under reducedMotion
    //    - Idle + liveCipherMode: lights encrypted ciphertext character in Cyan
    //    - Idle + compose mode: tactile violet input-echo for pressed key
    let stageLamp: Letter | null = null;
    let lampDiffuse = LAVENDER;
    let lampEmissive = VIOLET_LGT;

    if (!tamperEnabled && workflowStage !== 'rejected') {
      const previewBytes = demoResult.envelope?.aesCiphertextPreviewBytes;
      if (workflowStage === 'aes_encrypt' && previewBytes && previewBytes.length > 0 && !reducedMotion) {
        const clamped = Math.max(0, Math.min(0.9999, playbackPhase));
        const byteIdx = Math.min(previewBytes.length - 1, Math.floor(clamped * previewBytes.length));
        stageLamp = ALL_LETTERS[previewBytes[byteIdx] % 26] ?? null;
        lampDiffuse = CYAN_PQC;
        lampEmissive = CYAN_PQC;
      } else if (
        (workflowStage === 'verify_and_open' || (workflowStage === 'complete' && reducedMotion)) &&
        demoResult.signatureValid === true &&
        demoResult.gcmAuthenticated === true &&
        !demoResult.tampered &&
        demoResult.recoveredMessage
      ) {
        const letters: Letter[] = [];
        for (const ch of demoResult.recoveredMessage.toUpperCase()) {
          if (isLetter(ch)) letters.push(ch);
        }
        if (letters.length > 0) {
          lampDiffuse = AMBER;
          lampEmissive = AMBER;
          if (workflowStage === 'verify_and_open' && !reducedMotion) {
            const clamped = Math.max(0, Math.min(0.9999, playbackPhase));
            const idx = Math.min(letters.length - 1, Math.floor(clamped * letters.length));
            stageLamp = letters[idx];
          } else {
            // Reduced motion steady non-flashing final letter
            stageLamp = letters[letters.length - 1];
          }
        }
      } else if (workflowStage !== 'complete') {
        stageLamp = activeLamp;
        if (liveCipherMode && activeLamp) {
          lampDiffuse = CYAN_PQC;
          lampEmissive = CYAN_PQC;
        }
      }
    }

    for (const ch of ALL_LETTERS) {
      const mats = bindings.lamps.get(ch);
      if (!mats) continue;
      const lit = stageLamp === ch;
      for (const m of mats) {
        m.color.copy(lit ? lampDiffuse : LAMP_UNLIT);
        m.emissive.copy(lit ? lampEmissive : VIOLET_DIM);
        m.emissiveIntensity = THREE.MathUtils.lerp(m.emissiveIntensity, lit ? 4.0 : 0.0, lerpT);
      }
    }

    // 1b. Multi-color Cherry MX keycap legend lighting across stages (Violet / Blue / Cyan / Red / Amber)
    let stageKeyColor: THREE.Color | null = null;
    let stageKeyBaseIntensity = 0;
    if (tamperEnabled || workflowStage === 'rejected') {
      stageKeyColor = RED_ALERT;
      stageKeyBaseIntensity = 1.9 + 0.35 * Math.sin(t * 4.0);
    } else if (workflowStage === 'kem_keygen' || workflowStage === 'kem_encapsulate') {
      stageKeyColor = VIOLET_LGT;
      stageKeyBaseIntensity = 1.7 + 0.25 * Math.sin(t * 3.0);
    } else if (workflowStage === 'kem_decapsulate') {
      stageKeyColor = BLUE_PQC;
      stageKeyBaseIntensity = 2.0 + 0.25 * Math.sin(t * 3.2);
    } else if (workflowStage === 'aes_encrypt') {
      stageKeyColor = CYAN_PQC;
      stageKeyBaseIntensity = 1.7;
    } else if (workflowStage === 'dsa_sign') {
      stageKeyColor = INDIGO_PQC;
      stageKeyBaseIntensity = 2.0;
    } else if (workflowStage === 'verify_and_open') {
      stageKeyColor = AMBER;
      stageKeyBaseIntensity = 1.6;
    }

    for (const ch of ALL_LETTERS) {
      const keyEntries = bindings.keyMats.get(ch);
      if (!keyEntries) continue;
      const isPressed = pressedKey === ch;
      const matchesStageLamp = stageLamp === ch && (workflowStage === 'aes_encrypt' || workflowStage === 'verify_and_open');
      for (const entry of keyEntries) {
        if (isPressed) {
          entry.mat.emissive.lerp(VIOLET_LGT, lerpT);
          entry.mat.emissiveIntensity = THREE.MathUtils.lerp(entry.mat.emissiveIntensity, 3.8, lerpT);
        } else if (stageKeyColor) {
          entry.mat.emissive.lerp(stageKeyColor, lerpT);
          entry.mat.emissiveIntensity = THREE.MathUtils.lerp(
            entry.mat.emissiveIntensity,
            matchesStageLamp ? 3.5 : stageKeyBaseIntensity,
            lerpT
          );
        } else {
          entry.mat.emissive.lerp(entry.baseEmissive, lerpT);
          entry.mat.emissiveIntensity = THREE.MathUtils.lerp(
            entry.mat.emissiveIntensity,
            liveCipherMode ? Math.max(entry.baseIntensity, 1.35) : entry.baseIntensity,
            lerpT
          );
        }
      }
    }

    // 2. 16 independent Matrix Register cells with strong active vs idle contrast
    for (let i = 0; i < 16; i++) {
      const mat = bindings.matrixCells[i];
      if (!mat) continue;
      const active = Boolean(matrixCellActiveFlags[i]);
      mat.emissive.lerp(active ? LAVENDER : VIOLET_DIM, lerpT);
      mat.emissiveIntensity = THREE.MathUtils.lerp(mat.emissiveIntensity, active ? 3.8 : 0.28, lerpT);
      mat.roughness = THREE.MathUtils.lerp(mat.roughness, active ? 0.14 : 0.62, lerpT);
    }

    if (bindings.matrixStatusLed) {
      const anyActive = matrixCellActiveFlags.some(Boolean);
      bindings.matrixStatusLed.emissiveIntensity = THREE.MathUtils.lerp(
        bindings.matrixStatusLed.emissiveIntensity,
        anyActive ? 3.2 : 0.9,
        lerpT
      );
    }

    // 3. Rotor selector window trims & rear pointers pulse subtly during active workflow
    for (let s = 0; s < 3; s++) {
      const wt = bindings.rotorWinTrims[s];
      const mk = bindings.rotorMarkers[s];
      const pulse = 2.6 + 0.4 * Math.sin(t * 2.5 + s * 1.1);
      if (wt) wt.emissiveIntensity = THREE.MathUtils.lerp(wt.emissiveIntensity, pulse, lerpT);
      if (mk) mk.emissiveIntensity = THREE.MathUtils.lerp(mk.emissiveIntensity, pulse * 0.95, lerpT);
    }

    // 4. Polynomial stage LEDs & overhead optical read-head sensors
    for (let i = 0; i < 4; i++) {
      const led = bindings.polyStageLeds[i];
      const sensor = bindings.polySensors[i];
      const isStageActive = activePolyStage === i + 1 || (activePolyStage === 0 && isPlaying);
      if (led) {
        led.emissive.lerp(isStageActive ? LAVENDER : VIOLET_DIM, lerpT);
        led.emissiveIntensity = THREE.MathUtils.lerp(led.emissiveIntensity, isStageActive ? 4.0 : 0.45, lerpT);
      }
      if (sensor) {
        sensor.emissive.lerp(isStageActive ? AMBER : VIOLET_MID, lerpT);
        sensor.emissiveIntensity = THREE.MathUtils.lerp(sensor.emissiveIntensity, isStageActive ? 3.4 : 0.8, lerpT);
      }
    }

    // 5. Noise chamber dial ticks, level LED & spinning amber core
    for (let idx = 0; idx < 4; idx++) {
      const tick = bindings.noiseTicks[idx];
      if (!tick) continue;
      const isSelected = noiseLevel === idx;
      tick.emissive.lerp(idx === 3 ? RED_ALERT : idx === 2 ? AMBER : VIOLET_LGT, lerpT);
      tick.emissiveIntensity = THREE.MathUtils.lerp(tick.emissiveIntensity, isSelected ? 4.4 : 0.35, lerpT);
    }
    if (bindings.noiseLevelLed) {
      bindings.noiseLevelLed.emissive.lerp(noiseLevel === 3 ? RED_ALERT : AMBER, lerpT);
      bindings.noiseLevelLed.emissiveIntensity = THREE.MathUtils.lerp(
        bindings.noiseLevelLed.emissiveIntensity,
        0.5 + noiseLevel * 1.35,
        lerpT
      );
    }
    if (bindings.noiseCore) {
      bindings.noiseCore.emissiveIntensity = THREE.MathUtils.lerp(
        bindings.noiseCore.emissiveIntensity,
        1.1 + noiseLevel * 1.2 + (noiseLevel > 0 ? 0.3 * Math.sin(t * 5) : 0),
        lerpT
      );
    }
    if (bindings.noiseCoreObj && !reducedMotion) {
      bindings.noiseCoreObj.rotation.y += dt * (0.35 + noiseLevel * 1.4);
    }

    // 6. Key Stations + Relocated Secret Match LED + Shared-Key Capsule
    const activeKem = demoResult.stage !== 'idle' ? demoResult.kem : kemMeta;
    const agreed = activeKem.secretsMatch === true && workflowStage !== 'rejected';
    const mismatch = activeKem.secretsMatch === false || (demoResult.failureLayer === 'kem');

    if (bindings.publicKeyLed) {
      bindings.publicKeyLed.emissiveIntensity = THREE.MathUtils.lerp(
        bindings.publicKeyLed.emissiveIntensity,
        activeKem.hasKeypair ? 3.8 : 0.45,
        lerpT
      );
    }
    if (bindings.encapsulateLed) {
      bindings.encapsulateLed.emissiveIntensity = THREE.MathUtils.lerp(
        bindings.encapsulateLed.emissiveIntensity,
        activeKem.hasCiphertext ? 3.8 : 0.45,
        lerpT
      );
    }
    if (bindings.senderSecretLed) {
      bindings.senderSecretLed.emissiveIntensity = THREE.MathUtils.lerp(
        bindings.senderSecretLed.emissiveIntensity,
        activeKem.hasCiphertext ? 4.2 : 0.35,
        lerpT
      );
    }
    if (bindings.decapsulateLed) {
      bindings.decapsulateLed.emissiveIntensity = THREE.MathUtils.lerp(
        bindings.decapsulateLed.emissiveIntensity,
        activeKem.recipientSharedFingerprint ? 3.8 : 0.35,
        lerpT
      );
    }
    if (bindings.recipientSecretLed) {
      bindings.recipientSecretLed.emissive.lerp(mismatch ? RED_ALERT : LAVENDER, lerpT);
      bindings.recipientSecretLed.emissiveIntensity = THREE.MathUtils.lerp(
        bindings.recipientSecretLed.emissiveIntensity,
        activeKem.recipientSharedFingerprint ? 4.2 : 0.35,
        lerpT
      );
    }
    // Critical contract: relocated INF_SECRET_MATCH_LED on optical read-head boss only glows on actual agreement
    if (bindings.secretMatchLed) {
      bindings.secretMatchLed.emissive.lerp(mismatch ? RED_ALERT : agreed ? AMBER : VIOLET_DIM, lerpT);
      bindings.secretMatchLed.emissiveIntensity = THREE.MathUtils.lerp(
        bindings.secretMatchLed.emissiveIntensity,
        agreed ? 4.6 : mismatch ? 4.0 : 0.25,
        lerpT
      );
    }
    if (bindings.capsuleLed) {
      bindings.capsuleLed.emissive.lerp(agreed && keyCapsuleInserted ? VIOLET_LGT : VIOLET_DIM, lerpT);
      bindings.capsuleLed.emissiveIntensity = THREE.MathUtils.lerp(
        bindings.capsuleLed.emissiveIntensity,
        agreed && keyCapsuleInserted ? 4.0 : 0.4,
        lerpT
      );
    }
    if (bindings.capsuleCoreMat) {
      bindings.capsuleCoreMat.emissive.lerp(agreed ? VIOLET_LGT : VIOLET_MID, lerpT);
      bindings.capsuleCoreMat.emissiveIntensity = THREE.MathUtils.lerp(
        bindings.capsuleCoreMat.emissiveIntensity,
        agreed && keyCapsuleInserted ? 3.6 : 1.0,
        lerpT
      );
    }

    // 7. Signature Valid/Invalid & Guarded Tamper Switch LEDs
    const sigValid = demoResult.stage !== 'idle' ? demoResult.signatureValid === true : dsaMeta.verified === true;
    const sigInvalid = demoResult.stage !== 'idle'
      ? demoResult.signatureValid === false
      : dsaMeta.verified === false;

    if (bindings.sigValidLed) {
      bindings.sigValidLed.emissive.lerp(sigValid ? VIOLET_BRT : VIOLET_DIM, lerpT);
      bindings.sigValidLed.emissiveIntensity = THREE.MathUtils.lerp(
        bindings.sigValidLed.emissiveIntensity,
        sigValid ? 4.5 : 0.3,
        lerpT
      );
    }
    if (bindings.sigInvalidLed) {
      bindings.sigInvalidLed.emissive.copy(RED_ALERT);
      bindings.sigInvalidLed.emissiveIntensity = THREE.MathUtils.lerp(
        bindings.sigInvalidLed.emissiveIntensity,
        sigInvalid || tamperEnabled ? 4.6 : 0.25,
        lerpT
      );
    }
    if (bindings.tamperSwitchLed) {
      bindings.tamperSwitchLed.emissive.copy(RED_ALERT);
      bindings.tamperSwitchLed.emissiveIntensity = THREE.MathUtils.lerp(
        bindings.tamperSwitchLed.emissiveIntensity,
        tamperEnabled ? 4.8 + 0.6 * Math.sin(t * 7) : 0.35,
        lerpT
      );
    }
  });

  return null;
}
