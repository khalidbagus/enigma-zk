import { measureState } from './measurement';
import type { RandomSource } from './random';
import type { Basis, BlochVector, EveRoundRecord } from './types';

/**
 * Eve intercept-resend attack:
 * 1. Selects a random basis (unless `forcedBasis` is provided in Manual Playground)
 * 2. Measures the incoming quantum state using Born-rule probabilities
 * 3. Collapses the state and re-prepares a fresh photon in the collapsed eigenstate
 * 4. Resends it toward Bob
 */
export function performEveInterceptResend(
  incomingVector: BlochVector,
  rng: RandomSource,
  forcedBasis?: Basis
): EveRoundRecord {
  const eveBasis = forcedBasis ?? rng.nextBasis();
  const outcome = measureState(incomingVector, eveBasis, rng);

  return {
    intercepted: true,
    eveBasis,
    eveBit: outcome.bit,
    resentState: outcome.collapsedState,
    resentVector: outcome.collapsedVector,
    probabilityPlus: outcome.probabilityPlus,
  };
}

export function createBypassEveRecord(): EveRoundRecord {
  return {
    intercepted: false,
    eveBasis: null,
    eveBit: null,
    resentState: null,
    resentVector: null,
    probabilityPlus: null,
  };
}
