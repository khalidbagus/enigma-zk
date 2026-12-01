import type { Bit, PhotonRoundRecord, SiftingResult } from './types';

/**
 * BB84 Basis Reconciliation & Sifting.
 * Alice and Bob compare bases over an assumed authenticated public classical channel:
 * rounds with matching bases are retained; mismatched rounds are discarded.
 */
export function siftRounds(rounds: readonly PhotonRoundRecord[]): SiftingResult {
  const siftedRounds: PhotonRoundRecord[] = [];
  const aliceBits: Bit[] = [];
  const bobBits: Bit[] = [];

  for (const round of rounds) {
    if (round.basisMatch) {
      siftedRounds.push(round);
      aliceBits.push(round.aliceBit);
      bobBits.push(round.bobBit);
    }
  }

  const discardedCount = rounds.length - siftedRounds.length;
  const basisAgreementRate = rounds.length > 0 ? siftedRounds.length / rounds.length : 0;

  return {
    totalRounds: rounds.length,
    siftedRounds,
    discardedCount,
    aliceBits,
    bobBits,
    basisAgreementRate,
    authenticatedClassicalChannelAssumed: true,
  };
}
