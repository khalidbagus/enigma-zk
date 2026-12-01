import { describe, expect, it } from 'vitest';
import {
  canonicalizeMachineKey,
  encipherText,
  stepAndEncipher,
  stepPositions,
  validateMachineConfig,
  type MachineKeyConfig,
} from './engine';

describe('Enigma I/M3 Mechanical Engine', () => {
  it('matches historical vector: Rotors I-II-III at AAA encrypting AAAAA -> BDZGO', () => {
    const config: MachineKeyConfig = {
      rotors: ['I', 'II', 'III'],
      positions: ['A', 'A', 'A'],
      plugboard: [],
    };
    const { ciphertext, finalPositions } = encipherText(config, 'AAAAA');
    expect(ciphertext).toBe('BDZGO');
    expect(finalPositions).toEqual(['A', 'A', 'F']);
  });

  it('satisfies Enigma reciprocity (encrypting ciphertext with same config yields original)', () => {
    const config: MachineKeyConfig = {
      rotors: ['IV', 'II', 'V'],
      positions: ['K', 'Q', 'Z'],
      plugboard: [
        ['A', 'M'],
        ['B', 'T'],
        ['E', 'Z'],
        ['H', 'L'],
        ['P', 'R'],
      ],
    };
    const message = 'ENIGMAZEROKEYTESTMESSAGEWITHDOUBLESTEPPING';
    const { ciphertext } = encipherText(config, message);
    expect(ciphertext).not.toBe(message);
    const { ciphertext: decrypted } = encipherText(config, ciphertext);
    expect(decrypted).toBe(message);
  });

  it('never encrypts a letter to itself (reflector invariant)', () => {
    const config: MachineKeyConfig = {
      rotors: ['I', 'III', 'V'],
      positions: ['G', 'M', 'X'],
      plugboard: [
        ['A', 'Z'],
        ['C', 'K'],
      ],
    };
    const input = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.repeat(4);
    const { ciphertext } = encipherText(config, input);
    for (let i = 0; i < input.length; i++) {
      expect(ciphertext[i]).not.toBe(input[i]);
    }
  });

  it('implements the authentic double-stepping anomaly (I-II-III at ADU -> ADV -> AEW -> BFX)', () => {
    const rotors: MachineKeyConfig['rotors'] = ['I', 'II', 'III'];

    const s1 = stepPositions(rotors, ['A', 'D', 'U']);
    expect(s1.nextPositions).toEqual(['A', 'D', 'V']);
    expect(s1.steppedRotors).toEqual([false, false, true]);

    const s2 = stepPositions(rotors, s1.nextPositions);
    expect(s2.nextPositions).toEqual(['A', 'E', 'W']);
    expect(s2.steppedRotors).toEqual([false, true, true]);

    const s3 = stepPositions(rotors, s2.nextPositions);
    expect(s3.nextPositions).toEqual(['B', 'F', 'X']);
    expect(s3.steppedRotors).toEqual([true, true, true]);
  });

  it('produces symmetrical plugboard swaps regardless of pair direction', () => {
    const c1: MachineKeyConfig = {
      rotors: ['I', 'II', 'III'],
      positions: ['A', 'A', 'A'],
      plugboard: [['A', 'M'], ['B', 'T']],
    };
    const c2: MachineKeyConfig = {
      rotors: ['I', 'II', 'III'],
      positions: ['A', 'A', 'A'],
      plugboard: [['T', 'B'], ['M', 'A']],
    };
    const r1 = stepAndEncipher(c1.rotors, c1.positions, c1.plugboard, 'A');
    const r2 = stepAndEncipher(c2.rotors, c2.positions, c2.plugboard, 'A');
    expect(r1.outputLetter).toBe(r2.outputLetter);
  });

  it('canonicalizes machine key deterministically and rejects invalid configs', () => {
    const k1 = canonicalizeMachineKey({
      rotors: ['III', 'I', 'V'],
      positions: ['Q', 'W', 'E'],
      plugboard: [['T', 'B'], ['M', 'A']],
    });
    const k2 = canonicalizeMachineKey({
      rotors: ['III', 'I', 'V'],
      positions: ['Q', 'W', 'E'],
      plugboard: [['A', 'M'], ['B', 'T']],
    });
    expect(k1).toBe('ENIGMA-ZK-V1|R:III-I-V|P:QWE|S:AM,BT');
    expect(k2).toBe(k1);

    expect(
      canonicalizeMachineKey({
        rotors: ['I', 'II', 'III'],
        positions: ['A', 'A', 'A'],
        plugboard: [],
      })
    ).toBe('ENIGMA-ZK-V1|R:I-II-III|P:AAA|S:NONE');

    expect(() =>
      validateMachineConfig({
        rotors: ['I', 'I', 'III'],
        positions: ['A', 'A', 'A'],
        plugboard: [],
      })
    ).toThrow();

    expect(() =>
      validateMachineConfig({
        rotors: ['I', 'II', 'III'],
        positions: ['A', 'A', 'A'],
        plugboard: [
          ['A', 'B'],
          ['C', 'D'],
          ['E', 'F'],
          ['G', 'H'],
          ['I', 'J'],
          ['K', 'L'],
        ],
      })
    ).toThrow();

    expect(() =>
      validateMachineConfig({
        rotors: ['I', 'II', 'III'],
        positions: ['A', 'A', 'A'],
        plugboard: [
          ['A', 'B'],
          ['B', 'C'],
        ],
      })
    ).toThrow();
  });
});
