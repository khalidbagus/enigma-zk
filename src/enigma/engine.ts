export type RotorId = 'I' | 'II' | 'III' | 'IV' | 'V';

export type Letter =
  | 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'I' | 'J' | 'K' | 'L' | 'M'
  | 'N' | 'O' | 'P' | 'Q' | 'R' | 'S' | 'T' | 'U' | 'V' | 'W' | 'X' | 'Y' | 'Z';

export interface MachineKeyConfig {
  /** Left-to-right [Rotor_0, Rotor_1, Rotor_2]; 3 distinct rotors from I..V */
  rotors: [RotorId, RotorId, RotorId];
  /** Initial starting letter positions [Rotor_0, Rotor_1, Rotor_2] */
  positions: [Letter, Letter, Letter];
  /** 0 to 5 disjoint letter swap pairs */
  plugboard: [Letter, Letter][];
}

export const ALPHABET: readonly Letter[] = [
  'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M',
  'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z',
] as const;

export const ROTOR_IDS: readonly RotorId[] = ['I', 'II', 'III', 'IV', 'V'] as const;

export const MAX_PLUGBOARD_PAIRS = 5;

interface RotorSpec {
  wiring: string;
  forward: number[];
  inverse: number[];
  notch: number;
  notchLetter: Letter;
}

function buildRotorSpec(wiring: string, notchLetter: Letter): RotorSpec {
  const forward = Array.from(wiring, (ch) => ch.charCodeAt(0) - 65);
  const inverse = new Array<number>(26);
  for (let i = 0; i < 26; i++) {
    inverse[forward[i]] = i;
  }
  return {
    wiring,
    forward,
    inverse,
    notch: notchLetter.charCodeAt(0) - 65,
    notchLetter,
  };
}

export const ROTOR_SPECS: Record<RotorId, RotorSpec> = {
  I: buildRotorSpec('EKMFLGDQVZNTOWYHXUSPAIBRCJ', 'Q'),
  II: buildRotorSpec('AJDKSIRUXBLHWTMCQGZNPYFVOE', 'E'),
  III: buildRotorSpec('BDFHJLCPRTXVZNYEIWGAKMUSQO', 'V'),
  IV: buildRotorSpec('ESOVPZJAYQUIRHXLNFTGKDCMWB', 'J'),
  V: buildRotorSpec('VZBRGITYUPSDNHLXAWMJQOFECK', 'Z'),
};

const UKW_B_WIRING = 'YRUHQSLDPXNGOKMIEBFZCWVJAT';
const UKW_B = Array.from(UKW_B_WIRING, (ch) => ch.charCodeAt(0) - 65);

export function isLetter(value: string): value is Letter {
  return value.length === 1 && value >= 'A' && value <= 'Z';
}

export function letterToIndex(letter: Letter): number {
  return letter.charCodeAt(0) - 65;
}

export function indexToLetter(index: number): Letter {
  const normalized = ((index % 26) + 26) % 26;
  return ALPHABET[normalized];
}

export function stepLetter(letter: Letter, delta: number): Letter {
  return indexToLetter(letterToIndex(letter) + delta);
}

/**
 * Validates mechanical key configuration invariants and returns normalized plugboard pairs.
 */
export function validateMachineConfig(config: MachineKeyConfig): [Letter, Letter][] {
  if (config.rotors.length !== 3) {
    throw new Error('Machine configuration must specify exactly 3 rotors.');
  }
  const rotorSet = new Set<RotorId>(config.rotors);
  if (rotorSet.size !== 3) {
    throw new Error('All 3 rotors must be distinct.');
  }
  for (const r of config.rotors) {
    if (!ROTOR_IDS.includes(r)) {
      throw new Error(`Invalid rotor ID: ${String(r)}`);
    }
  }

  if (config.positions.length !== 3) {
    throw new Error('Machine configuration must specify exactly 3 rotor positions.');
  }
  for (const p of config.positions) {
    if (!isLetter(p)) {
      throw new Error(`Invalid rotor position: ${String(p)}`);
    }
  }

  if (config.plugboard.length > MAX_PLUGBOARD_PAIRS) {
    throw new Error(`Plugboard supports at most ${MAX_PLUGBOARD_PAIRS} pairs.`);
  }

  const usedLetters = new Set<Letter>();
  const normalizedPairs: [Letter, Letter][] = [];

  for (const pair of config.plugboard) {
    if (pair.length !== 2 || !isLetter(pair[0]) || !isLetter(pair[1])) {
      throw new Error(`Invalid plugboard pair: ${JSON.stringify(pair)}`);
    }
    const [a, b] = pair;
    if (a === b) {
      throw new Error(`Plugboard pair cannot connect a letter to itself: ${a}`);
    }
    if (usedLetters.has(a) || usedLetters.has(b)) {
      throw new Error(`Plugboard letter ${usedLetters.has(a) ? a : b} is patched more than once.`);
    }
    usedLetters.add(a);
    usedLetters.add(b);
    normalizedPairs.push(a < b ? [a, b] : [b, a]);
  }

  normalizedPairs.sort((p1, p2) => {
    const s1 = p1[0] + p1[1];
    const s2 = p2[0] + p2[1];
    return s1 < s2 ? -1 : s1 > s2 ? 1 : 0;
  });

  return normalizedPairs;
}

/**
 * Produces the deterministic canonical string used in PBKDF2 IKM and AES-GCM AAD.
 */
export function canonicalizeMachineKey(config: MachineKeyConfig): string {
  const normalizedPairs = validateMachineConfig(config);
  const plugboardCanonical =
    normalizedPairs.length === 0
      ? 'NONE'
      : normalizedPairs.map(([a, b]) => `${a}${b}`).join(',');

  return `ENIGMA-ZK-V1|R:${config.rotors.join('-')}|P:${config.positions.join('')}|S:${plugboardCanonical}`;
}

export function buildPlugboardMap(plugboard: [Letter, Letter][]): number[] {
  const map = Array.from({ length: 26 }, (_, i) => i);
  for (const [a, b] of plugboard) {
    const ia = letterToIndex(a);
    const ib = letterToIndex(b);
    map[ia] = ib;
    map[ib] = ia;
  }
  return map;
}

export interface StepResult {
  nextPositions: [Letter, Letter, Letter];
  steppedRotors: [boolean, boolean, boolean];
}

/**
 * Advances rotor positions with the authentic WWII Enigma double-stepping anomaly.
 */
export function stepPositions(
  rotors: [RotorId, RotorId, RotorId],
  positions: [Letter, Letter, Letter]
): StepResult {
  let p0 = letterToIndex(positions[0]);
  let p1 = letterToIndex(positions[1]);
  let p2 = letterToIndex(positions[2]);

  const middleAtNotch = p1 === ROTOR_SPECS[rotors[1]].notch;
  const rightAtNotch = p2 === ROTOR_SPECS[rotors[2]].notch;

  let stepped0 = false;
  let stepped1 = false;
  const stepped2 = true;

  if (middleAtNotch) {
    p0 = (p0 + 1) % 26;
    p1 = (p1 + 1) % 26;
    stepped0 = true;
    stepped1 = true;
  } else if (rightAtNotch) {
    p1 = (p1 + 1) % 26;
    stepped1 = true;
  }

  p2 = (p2 + 1) % 26;

  return {
    nextPositions: [indexToLetter(p0), indexToLetter(p1), indexToLetter(p2)],
    steppedRotors: [stepped0, stepped1, stepped2],
  };
}

function passRotor(wiringTable: number[], inputIdx: number, rotorPosIdx: number): number {
  const contact = (inputIdx + rotorPosIdx) % 26;
  const mapped = wiringTable[contact];
  return (mapped - rotorPosIdx + 26) % 26;
}

/**
 * Evaluates the Enigma cipher path for a single letter at the given (already stepped) positions.
 */
export function encipherLetter(
  rotors: [RotorId, RotorId, RotorId],
  positions: [Letter, Letter, Letter],
  plugboard: [Letter, Letter][],
  letter: Letter
): Letter {
  const plugMap = buildPlugboardMap(plugboard);
  const p0 = letterToIndex(positions[0]);
  const p1 = letterToIndex(positions[1]);
  const p2 = letterToIndex(positions[2]);

  const spec0 = ROTOR_SPECS[rotors[0]];
  const spec1 = ROTOR_SPECS[rotors[1]];
  const spec2 = ROTOR_SPECS[rotors[2]];

  let signal = plugMap[letterToIndex(letter)];

  // Forward pass: Right (2) -> Middle (1) -> Left (0)
  signal = passRotor(spec2.forward, signal, p2);
  signal = passRotor(spec1.forward, signal, p1);
  signal = passRotor(spec0.forward, signal, p0);

  // Reflector UKW-B
  signal = UKW_B[signal];

  // Reverse pass: Left (0) -> Middle (1) -> Right (2)
  signal = passRotor(spec0.inverse, signal, p0);
  signal = passRotor(spec1.inverse, signal, p1);
  signal = passRotor(spec2.inverse, signal, p2);

  // Plugboard out
  signal = plugMap[signal];
  return indexToLetter(signal);
}

export interface StepAndEncipherResult {
  nextPositions: [Letter, Letter, Letter];
  outputLetter: Letter;
  steppedRotors: [boolean, boolean, boolean];
}

/**
 * Steps the rotors and enciphers one A-Z letter.
 */
export function stepAndEncipher(
  rotors: [RotorId, RotorId, RotorId],
  positions: [Letter, Letter, Letter],
  plugboard: [Letter, Letter][],
  letter: Letter
): StepAndEncipherResult {
  const { nextPositions, steppedRotors } = stepPositions(rotors, positions);
  const outputLetter = encipherLetter(rotors, nextPositions, plugboard, letter);
  return { nextPositions, outputLetter, steppedRotors };
}

/**
 * Enciphers an A-Z string (non A-Z characters pass through unchanged without stepping).
 */
export function encipherText(
  config: MachineKeyConfig,
  text: string
): { ciphertext: string; finalPositions: [Letter, Letter, Letter] } {
  const normalizedPlugboard = validateMachineConfig(config);
  let pos: [Letter, Letter, Letter] = [...config.positions];
  let out = '';

  for (const rawChar of text.toUpperCase()) {
    if (isLetter(rawChar)) {
      const res = stepAndEncipher(config.rotors, pos, normalizedPlugboard, rawChar);
      pos = res.nextPositions;
      out += res.outputLetter;
    } else {
      out += rawChar;
    }
  }

  return { ciphertext: out, finalPositions: pos };
}
