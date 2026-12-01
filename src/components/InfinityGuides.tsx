import type { InfinityConceptId } from '../scene/infinityMeshContract';
import { useEnigmaInfinityStore } from '../store/useEnigmaInfinityStore';

const CONCEPT_CARDS: Record<
  InfinityConceptId,
  { title: string; badge: string; body: string }
> = {
  lattice: {
    title: '3D Integer Lattice Playground',
    badge: 'Educational Math Lab',
    body: 'A 5×5×3 finite grid illustrating lattice vectors p = Bn and finite-grid nearest point search. Real ML-KEM and ML-DSA operate in 256-degree polynomial module lattices, never this 3D toy grid.',
  },
  basis: {
    title: 'Lattice Basis Transformation',
    badge: 'Geometry',
    body: 'Unimodular basis matrices (det = ±1) preserve the underlying infinite lattice while changing coordinates; general transformations change the lattice itself.',
  },
  noise: {
    title: 'Perturbation & Noise Dial',
    badge: 'Pedestal Control (local_Z)',
    body: 'Controls a bounded educational perturbation vector e moving the query point inside the lattice chamber. Never connected to ML-KEM, ML-DSA, or AES randomness.',
  },
  polynomial: {
    title: 'Negacyclic Polynomial Engine',
    badge: '4-Stage Processing',
    body: 'Visualizes arithmetic in Z_q[x]/(x^4 + 1) across 4 geared rollers (ENCODE -> TRANSFORM -> COMBINE -> REDUCE) with involute brass gears and optical read-head sensors.',
  },
  matrix: {
    title: 'Toy LWE Matrix Register',
    badge: 'TOY LWE — MODEL ONLY',
    body: 'Computes b = As + e mod q with a 4×4 public matrix A, small secret s, and bounded error e. Demonstrates why small noise turns linear equations into a hard search problem at scale.',
  },
  patchbay: {
    title: 'Top-Right Lattice Patchbay',
    badge: '3-Cable Signal Bus',
    body: 'Routes educational math operands (A–I) into processors (J–R) and monitors (S–Z). Real standardized PQC algorithms run independently without reading patchbay wiring.',
  },
  ml_kem: {
    title: 'ML-KEM (FIPS 203) Key Stations',
    badge: 'Key Establishment',
    body: 'Recipient generates (ek, dk) locally; only public ek travels over the upper conduit. Sender encapsulates CT + local secret K_S; Recipient independently decapsulates K_R using dk.',
  },
  key_capsule: {
    title: 'Shared-Key Capsule',
    badge: 'Local Secret Availability',
    body: 'Indicates local shared-secret agreement and key-wrap readiness for Web Crypto HKDF-SHA-256 and AES-256-GCM. Never stores or exposes raw secret bytes in UI telemetry.',
  },
  ml_dsa: {
    title: 'ML-DSA (FIPS 204) Signature Stamp',
    badge: 'Authentication',
    body: 'Generates an independent signing keypair and signs canonical binary envelope bytes. Verification proves consistency with the trusted verification key.',
  },
  tamper: {
    title: 'Guarded Tamper Challenge Switch',
    badge: 'Layer Isolation',
    body: 'Flips bits strictly inside a copied envelope, signature, KEM ciphertext, or AES ciphertext to prove layer-accurate rejection while keeping the original artifact intact.',
  },
  telemetry: {
    title: 'Front Telemetry & Display Suite',
    badge: '4 Live Displays',
    body: 'Four synchronized CanvasTexture displays show public byte sizes, SHA-256 fingerprints, toy math residues, and authenticated recovery results—with secrets withheld.',
  },
  rotors: {
    title: 'CNC Encoder Thumbwheels',
    badge: 'MIT MEH01 · local_X',
    body: 'Three horizontal optical thumbwheels select Experience/Algorithm (Rotor 0), Parameter/Lesson (Rotor 1), and Operation (Rotor 2). Entropy never depends on wheel angle.',
  },
  controls: {
    title: 'Modern QWERTY & Control Deck',
    badge: 'Cherry MX 4 mm Travel',
    body: 'Types message characters with single active violet lamp feedback and executes Run, Pause, Step, Reset, KeyGen, Send, Sign, and Verify steps.',
  },
};

export function InfinityGuides() {
  const activeConcept = useEnigmaInfinityStore((s) => s.activeConcept);
  const card = CONCEPT_CARDS[activeConcept];

  return (
    <section className="rounded-2xl border border-violet-500/30 bg-zinc-950/80 p-3.5 shadow-xl backdrop-blur-xl">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold tracking-wider text-violet-300 uppercase">
          {card.title}
        </span>
        <span className="rounded-md border border-violet-500/30 bg-violet-500/15 px-1.5 py-0.5 font-mono text-[10px] text-violet-200">
          {card.badge}
        </span>
      </div>
      <p className="text-xs leading-relaxed text-zinc-300">{card.body}</p>
    </section>
  );
}
