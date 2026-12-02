import { BookOpen, ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';
import { type QuantumConceptId, useQuantumStore } from '../store/useQuantumStore';
import { InstrumentPanel } from './ui/InstrumentPrimitives';

const CONCEPT_COPY: Record<
  QuantumConceptId,
  { title: string; summary: string; detail: string }
> = {
  alice: {
    title: 'Alice Transmitter',
    summary: 'Encodes each random bit into a rectilinear (Z) or diagonal (X) polarization state.',
    detail:
      'In Z basis, bit 0 maps to |H⟩ and bit 1 maps to |V⟩. In X basis, bit 0 maps to |D⟩ and bit 1 maps to |A⟩. Non-orthogonal states cannot be cloned without disturbance.',
  },
  bob: {
    title: 'Bob Receiver & Detectors',
    summary: 'Chooses an independent random Z or X analyzer basis before measuring each incoming photon.',
    detail:
      'When Bob matches Alice’s basis, the outcome is deterministic (absent noise or Eve). When bases differ, Born’s rule yields 50/50 random outcomes.',
  },
  eve: {
    title: 'Eve Intercept-Resend Module',
    summary: 'Slides into the optical channel to intercept photons, measure in a guessed basis, and resend.',
    detail:
      'Whenever Eve guesses the wrong basis (~50% of rounds) and Bob used Alice’s basis, Eve collapses the state onto an orthogonal conjugate and introduces a 50% bit flip — producing ~25% expected QBER.',
  },
  bloch: {
    title: 'Bloch Sphere State Space',
    summary: 'Visualizes pure polarization states: |H⟩ (+Z), |V⟩ (−Z), |D⟩ (+X), |A⟩ (−X).',
    detail:
      'The glowing dipole vector aligns with the active prepared polarization. Orthogonal basis pairs sit at 90° on the Bloch XZ plane (corresponding to 45° optical polarization angles).',
  },
  qrng: {
    title: 'Cryptographic Random Generator',
    summary: 'Drives unpredictable Alice/Bob basis and bit selections using CSPRNG rejection sampling.',
    detail:
      'Never uses Math.random() in production experiments. Unbiased random basis selection prevents Eve from predicting analyzer orientations ahead of time.',
  },
  channel: {
    title: 'Pauli Quantum Channel',
    summary: 'Applies depolarizing noise X, Y, or Z with probability p (equal 1/3 each).',
    detail:
      'Z-basis qubits flip under Pauli X or Y (probability 2p/3); X-basis qubits flip under Pauli Z or Y (probability 2p/3). Thus expected BB84 noise QBER is 2p/3.',
  },
  measurement: {
    title: 'Projective Measurement (Born Rule)',
    summary: 'Measures incoming Bloch vector r along analyzer axis n: P(+) = (1 + r · n) / 2.',
    detail:
      'Measurement collapses the quantum state onto the eigenstate matching the detector outcome (+n for bit 0, −n for bit 1), erasing conjugate-basis coherence.',
  },
  reconciliation: {
    title: 'Basis Reconciliation',
    summary: 'Alice and Bob publicly compare basis choices (never bit values) over the classical link.',
    detail:
      'Transport controls step through or batch photon exchanges while recording each basis agreement.',
  },
  sifting: {
    title: 'Key Sifting Register',
    summary: 'Keeps only rounds where Alice and Bob chose matching bases (~50% of transmitted photons).',
    detail:
      'Mismatched basis rounds carry zero mutual correlation between Alice and Bob and are permanently discarded.',
  },
  qber: {
    title: 'QBER & Abort Threshold (11%)',
    summary: 'Reveals a random 25–35% sifted sample (min 4 bits) to measure Quantum Bit Error Rate.',
    detail:
      'Revealed sample bits are removed from the final key. If QBER ≥ 11% (Shor–Preskill threshold where asymptotic secret fraction vanishes), the protocol aborts.',
  },
  privacy: {
    title: 'Privacy Amplification (Toeplitz Hash)',
    summary: 'Compresses remaining sifted bits via a GF(2) Toeplitz universal hash based on 1 − 2h₂(QBER).',
    detail:
      'Reduces any partial information leaked to Eve during channel disturbance down to negligible levels. At least 320 estimated secret bits are required for the optional AES-256-GCM demo.',
  },
  classical: {
    title: 'Authenticated Classical Channel',
    summary: 'The physical plugboard represents classical authentication assumptions during public reconciliation.',
    detail:
      'QKD prevents passive eavesdropping on quantum photons, but public sifting and QBER checks still require an authenticated classical channel so Eve cannot impersonate Alice or Bob.',
  },
};

export function QuantumGuides() {
  const activeConcept = useQuantumStore((s) => s.activeConcept);
  const setActiveConcept = useQuantumStore((s) => s.setActiveConcept);
  const [expanded, setExpanded] = useState(false);

  const info = CONCEPT_COPY[activeConcept];

  return (
    <InstrumentPanel as="aside" ariaLabel="Quantum concept guide" className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.06em] text-[var(--era-accent)] uppercase">
          <BookOpen className="h-3.5 w-3.5" />
          {info.title}
        </span>
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
        >
          {expanded ? 'Less' : 'More'}
          {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        </button>
      </div>

      <p className="text-[11px] leading-snug text-[var(--ink-primary)]">{info.summary}</p>
      {expanded ? (
        <p className="text-[11px] leading-snug text-[var(--ink-secondary)]">{info.detail}</p>
      ) : null}

      <div className="flex flex-wrap gap-1 pt-0.5">
        {(Object.keys(CONCEPT_COPY) as QuantumConceptId[]).slice(0, 6).map((c) => {
          const active = activeConcept === c;
          return (
            <button
              key={c}
              type="button"
              aria-pressed={active}
              onClick={() => setActiveConcept(c)}
              className={`rounded-[3px] border px-2 py-0.5 font-mono text-[10px] uppercase transition-[background-color,color,border-color] duration-150 ${
                active
                  ? 'border-[var(--era-accent-border)] bg-[var(--era-accent-soft)] text-[var(--ink-primary)]'
                  : 'border-[var(--hairline)] bg-[var(--surface-inset)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              {c}
            </button>
          );
        })}
      </div>
    </InstrumentPanel>
  );
}
