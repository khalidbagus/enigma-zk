import type { PatchRole, PatchRoute } from '../types';

export interface PatchSocketInfo {
  readonly letter: string;
  readonly role: PatchRole;
  readonly groupLabel: string;
  readonly shortLabel: string;
}

export const PATCH_MAX_CABLES = 3;

export const PATCH_ROLE_LABELS: Record<PatchRole, string> = {
  operand_a: 'Operand A / f(x)',
  operand_b: 'Operand B / g(x)',
  noise_source: 'Noise Source e',
  poly_engine: 'Polynomial Engine',
  matrix_reg: 'Matrix Register',
  lattice_bus: 'Lattice Basis Bus',
  math_monitor: 'Math Monitor',
  matrix_cells: 'Matrix LED Grid',
  telemetry_trace: 'Front Telemetry',
};

const ROLE_RANGES: readonly { letters: string; role: PatchRole; groupLabel: string }[] = [
  { letters: 'ABC', role: 'operand_a', groupLabel: 'Source: Operand A / f(x)' },
  { letters: 'DEF', role: 'operand_b', groupLabel: 'Source: Operand B / g(x)' },
  { letters: 'GHI', role: 'noise_source', groupLabel: 'Source: Perturbation / Noise e' },
  { letters: 'JKL', role: 'poly_engine', groupLabel: 'Processor: 4-Stage Poly Engine' },
  { letters: 'MNO', role: 'matrix_reg', groupLabel: 'Processor: 4×4 Matrix Multiply' },
  { letters: 'PQR', role: 'lattice_bus', groupLabel: 'Processor: Lattice Basis Bus' },
  { letters: 'STU', role: 'math_monitor', groupLabel: 'Sink: Math Monitor Display' },
  { letters: 'VWX', role: 'matrix_cells', groupLabel: 'Sink: 4×4 Cell Array' },
  { letters: 'YZ', role: 'telemetry_trace', groupLabel: 'Sink: Front Telemetry Trace' },
];

export const PATCH_SOCKET_TABLE: Record<string, PatchSocketInfo> = (() => {
  const table: Record<string, PatchSocketInfo> = {};
  for (const grp of ROLE_RANGES) {
    for (const ch of grp.letters) {
      table[ch] = {
        letter: ch,
        role: grp.role,
        groupLabel: grp.groupLabel,
        shortLabel: `${ch} · ${PATCH_ROLE_LABELS[grp.role]}`,
      };
    }
  }
  return table;
})();

function isSourceRole(role: PatchRole): boolean {
  return role === 'operand_a' || role === 'operand_b' || role === 'noise_source';
}

function isProcessorRole(role: PatchRole): boolean {
  return role === 'poly_engine' || role === 'matrix_reg' || role === 'lattice_bus';
}

export function validatePatchRoute(a: string, b: string): {
  valid: boolean;
  reason: string;
  description: string;
} {
  const sa = PATCH_SOCKET_TABLE[a.toUpperCase()];
  const sb = PATCH_SOCKET_TABLE[b.toUpperCase()];
  if (!sa || !sb) {
    return { valid: false, reason: 'Unknown socket ID.', description: 'Invalid socket' };
  }
  if (sa.letter === sb.letter) {
    return {
      valid: false,
      reason: 'Cannot patch a socket to itself.',
      description: 'Self-loop blocked',
    };
  }
  if (sa.role === sb.role) {
    return {
      valid: false,
      reason: `Both sockets belong to ${PATCH_ROLE_LABELS[sa.role]}. Connect a Source/Processor to a Processor/Sink.`,
      description: 'Same-group route blocked',
    };
  }
  if (isSourceRole(sa.role) && isSourceRole(sb.role)) {
    return {
      valid: false,
      reason: 'Source-to-Source bridge has no computational target.',
      description: 'Connect Source -> Processor or Sink',
    };
  }
  if (!isSourceRole(sa.role) && !isProcessorRole(sa.role) && !isSourceRole(sb.role) && !isProcessorRole(sb.role)) {
    return {
      valid: false,
      reason: 'Sink-to-Sink route lacks a mathematical signal source.',
      description: 'Connect Processor -> Sink',
    };
  }

  return {
    valid: true,
    reason: 'Compatible educational signal path.',
    description: `${PATCH_ROLE_LABELS[sa.role]} -> ${PATCH_ROLE_LABELS[sb.role]}`,
  };
}

export function buildPatchRoute(a: string, b: string): PatchRoute {
  const ua = a.toUpperCase();
  const ub = b.toUpperCase();
  const sa = PATCH_SOCKET_TABLE[ua];
  const sb = PATCH_SOCKET_TABLE[ub];
  const check = validatePatchRoute(ua, ub);
  return {
    id: `${ua}-${ub}`,
    fromSocket: ua,
    toSocket: ub,
    fromRole: sa.role,
    toRole: sb.role,
    description: check.description,
    valid: check.valid,
  };
}

export const DEFAULT_PATCH_ROUTES: readonly PatchRoute[] = [
  buildPatchRoute('A', 'J'), // Operand A -> Poly Engine
  buildPatchRoute('D', 'M'), // Operand B -> Matrix Register
  buildPatchRoute('G', 'P'), // Noise e -> Lattice Basis Bus
];

export const GUIDED_PATCH_PRESETS: readonly { label: string; routes: readonly [string, string][] }[] = [
  {
    label: 'Polynomial Convolution Bus',
    routes: [
      ['A', 'J'],
      ['D', 'K'],
      ['M', 'S'],
    ],
  },
  {
    label: 'Toy LWE + Noise Visualization',
    routes: [
      ['A', 'M'],
      ['G', 'O'],
      ['N', 'V'],
    ],
  },
  {
    label: 'Lattice Perturbation Bus',
    routes: [
      ['A', 'P'],
      ['G', 'Q'],
      ['R', 'Y'],
    ],
  },
];
