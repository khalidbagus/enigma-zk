import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { Letter } from '../enigma/engine';
import type {
  Bb84ExperimentResult,
  ChannelNoiseLevel,
  ExperimentStatus,
  PhotonRoundRecord,
} from '../quantum/types';
import { ALL_LETTERS } from './meshContract';

export interface QuantumIndicatorBindings {
  keyBits: (THREE.MeshStandardMaterial | null)[];
  siftLeds: {
    raw: THREE.MeshStandardMaterial | null;
    basis: THREE.MeshStandardMaterial | null;
    accept: THREE.MeshStandardMaterial | null;
    discard: THREE.MeshStandardMaterial | null;
    error: THREE.MeshStandardMaterial | null;
  };
  aliceApertureMat: THREE.MeshStandardMaterial | null;
  aliceStateLedMat: THREE.MeshStandardMaterial | null;
  bobDet0LedMat: THREE.MeshStandardMaterial | null;
  bobDet1LedMat: THREE.MeshStandardMaterial | null;
  eveWarningLedMat: THREE.MeshStandardMaterial | null;
  eveSwitchLedMat: THREE.MeshStandardMaterial | null;
  eveBeamMat: THREE.MeshStandardMaterial | null;
  directBeamMat: THREE.MeshStandardMaterial | null;
  qrngCoreMat: THREE.MeshStandardMaterial | null;
  noiseTicks: (THREE.MeshStandardMaterial | null)[];
  lamps: Map<Letter, THREE.MeshStandardMaterial[]>;
}

interface QuantumIndicatorsProps {
  bindings: QuantumIndicatorBindings;
  experiment: Bb84ExperimentResult | null;
  currentRound: PhotonRoundRecord | null;
  playbackRoundIndex: number;
  playbackPhase: number;
  isPlaying: boolean;
  status: ExperimentStatus;
  eveEnabled: boolean;
  channelNoise: ChannelNoiseLevel;
  activeLamp: Letter | null;
}

const BLUE_OFF = new THREE.Color('#0F1E36');
const BLUE_BIT_0 = new THREE.Color('#1677FF');
const BLUE_BIT_1 = new THREE.Color('#54DFFF');
const RED_ALERT = new THREE.Color('#FF3B30');
const LAMP_LIT_COLOR = new THREE.Color('#54DFFF');

const NOISE_LEVELS: readonly ChannelNoiseLevel[] = [0, 0.05, 0.15, 0.25];

/**
 * Drives all independently cloned emissive indicators via refs inside useFrame()
 * without creating per-frame React state updates.
 */
export function QuantumIndicators({
  bindings,
  experiment,
  currentRound,
  playbackRoundIndex: _playbackRoundIndex,
  playbackPhase,
  isPlaying,
  status,
  eveEnabled,
  channelNoise,
  activeLamp,
}: QuantumIndicatorsProps) {
  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const lerpT = 1 - Math.exp(-16 * dt);
    const t = clock.elapsedTime;

    // 1. Alice aperture & state LED
    if (bindings.aliceApertureMat) {
      const emitting = isPlaying && playbackPhase < 0.25;
      const target = emitting ? 4.8 : status === 'idle' ? 1.5 : 2.4;
      bindings.aliceApertureMat.emissiveIntensity = THREE.MathUtils.lerp(
        bindings.aliceApertureMat.emissiveIntensity,
        target,
        lerpT
      );
    }
    if (bindings.aliceStateLedMat) {
      const basisCol = currentRound?.aliceBasis === 'X' ? BLUE_BIT_0 : BLUE_BIT_1;
      bindings.aliceStateLedMat.emissive.lerp(basisCol, lerpT);
      bindings.aliceStateLedMat.emissiveIntensity = THREE.MathUtils.lerp(
        bindings.aliceStateLedMat.emissiveIntensity,
        currentRound ? 3.2 : 1.4,
        lerpT
      );
    }

    // 2. Optical direct beam vs Eve internal beam
    if (bindings.directBeamMat) {
      const activeBeam = isPlaying ? 3.6 + 0.6 * Math.sin(t * 14) : 1.6;
      bindings.directBeamMat.emissiveIntensity = THREE.MathUtils.lerp(
        bindings.directBeamMat.emissiveIntensity,
        activeBeam,
        lerpT
      );
    }
    if (bindings.eveBeamMat) {
      bindings.eveBeamMat.emissiveIntensity = THREE.MathUtils.lerp(
        bindings.eveBeamMat.emissiveIntensity,
        eveEnabled ? (isPlaying ? 3.8 : 2.2) : 0.1,
        lerpT
      );
    }

    // 3. Bob independent Detector 0 & Detector 1 LEDs
    const detectWindow = currentRound !== null && (!isPlaying || playbackPhase >= 0.75);
    const det0Target = detectWindow && currentRound?.bobBit === 0 ? 5.0 : 0.35;
    const det1Target = detectWindow && currentRound?.bobBit === 1 ? 5.0 : 0.35;
    if (bindings.bobDet0LedMat) {
      bindings.bobDet0LedMat.emissiveIntensity = THREE.MathUtils.lerp(
        bindings.bobDet0LedMat.emissiveIntensity,
        det0Target,
        lerpT
      );
    }
    if (bindings.bobDet1LedMat) {
      bindings.bobDet1LedMat.emissiveIntensity = THREE.MathUtils.lerp(
        bindings.bobDet1LedMat.emissiveIntensity,
        det1Target,
        lerpT
      );
    }

    // 4. Eve warning beacon & switch jewel LED
    const eveBlink = eveEnabled ? 2.4 + 1.8 * (0.5 + 0.5 * Math.sin(t * 6.5)) : 0.15;
    if (bindings.eveWarningLedMat) {
      bindings.eveWarningLedMat.emissive.copy(RED_ALERT);
      bindings.eveWarningLedMat.emissiveIntensity = THREE.MathUtils.lerp(
        bindings.eveWarningLedMat.emissiveIntensity,
        eveBlink,
        lerpT
      );
    }
    if (bindings.eveSwitchLedMat) {
      bindings.eveSwitchLedMat.emissiveIntensity = THREE.MathUtils.lerp(
        bindings.eveSwitchLedMat.emissiveIntensity,
        eveEnabled ? 3.8 : 0.15,
        lerpT
      );
    }

    // 5. QRNG CSPRNG core pulse
    if (bindings.qrngCoreMat) {
      const qrngTarget = isPlaying ? 3.4 + 1.4 * Math.sin(t * 18) : 1.8 + 0.4 * Math.sin(t * 2.4);
      bindings.qrngCoreMat.emissiveIntensity = THREE.MathUtils.lerp(
        bindings.qrngCoreMat.emissiveIntensity,
        qrngTarget,
        lerpT
      );
    }

    // 6. Channel Noise Dial ticks
    bindings.noiseTicks.forEach((tickMat, idx) => {
      if (!tickMat) return;
      const active = NOISE_LEVELS[idx] === channelNoise;
      tickMat.emissiveIntensity = THREE.MathUtils.lerp(
        tickMat.emissiveIntensity,
        active ? 3.8 : 0.35,
        lerpT
      );
    });

    // 7. Sifting Register 5 LEDs (RAW, BASIS, KEEP, DROP, ERR)
    const { raw, basis, accept, discard, error } = bindings.siftLeds;
    const isAborted = status === 'aborted' || (experiment?.estimation.status === 'aborted' && !isPlaying);
    const isAccepted = status === 'accepted' || (experiment?.estimation.status === 'accepted' && !isPlaying);
    const hasRounds = Boolean(experiment && experiment.rounds.length > 0);
    const setLed = (mat: THREE.MeshStandardMaterial | null, target: number) => {
      if (!mat) return;
      mat.emissiveIntensity = THREE.MathUtils.lerp(mat.emissiveIntensity, target, lerpT);
    };
    setLed(raw, isPlaying || hasRounds ? 3.2 : 0.3);
    setLed(basis, hasRounds && currentRound ? 3.2 : 0.3);
    setLed(accept, currentRound?.basisMatch || isAccepted ? 3.6 : 0.3);
    setLed(discard, currentRound && !currentRound.basisMatch ? 3.2 : 0.3);
    setLed(error, isAborted || currentRound?.bitError ? 4.2 : 0.25);

    // 8. 16-Bit Physical Key Buffer (first 16 post-sifting, post-public-sample bits)
    const keyBits = experiment?.estimation.remainingAliceBits ?? [];
    const showBuffer = !isPlaying && keyBits.length > 0 && experiment?.estimation.status !== 'aborted';
    bindings.keyBits.forEach((mat, idx) => {
      if (!mat) return;
      if (!showBuffer || idx >= keyBits.length) {
        mat.emissive.lerp(BLUE_OFF, lerpT);
        mat.emissiveIntensity = THREE.MathUtils.lerp(mat.emissiveIntensity, 0.15, lerpT);
      } else {
        const bitVal = keyBits[idx];
        mat.emissive.lerp(bitVal === 1 ? BLUE_BIT_1 : BLUE_BIT_0, lerpT);
        mat.emissiveIntensity = THREE.MathUtils.lerp(
          mat.emissiveIntensity,
          bitVal === 1 ? 3.4 : 1.4,
          lerpT
        );
      }
    });

    // 9. Inherited 26 Lamps -> single active lamp illumination (ENIGMA ZK style)
    const lampIgniteLerp = 1 - Math.exp(-36 * dt);
    const lampDecayLerp = 1 - Math.exp(-12 * dt);
    ALL_LETTERS.forEach((letter) => {
      const mats = bindings.lamps.get(letter);
      if (!mats) return;
      const isLit = activeLamp === letter;
      const tLamp = isLit ? lampIgniteLerp : lampDecayLerp;
      const targetIntensity = isLit ? 6.5 : 0;
      for (const m of mats) {
        if (isLit) {
          m.emissive.lerp(LAMP_LIT_COLOR, tLamp);
        }
        m.emissiveIntensity = THREE.MathUtils.lerp(m.emissiveIntensity, targetIntensity, tLamp);
      }
    });
  });

  return null;
}
