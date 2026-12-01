import type {
  BasisMatrix,
  BasisPresetId,
  LatticeEdgeData,
  LatticeNodeData,
  LatticePointSnapshot,
  Vec3Tuple,
} from '../types';

export const LATTICE_GRID_DIMS = [5, 5, 3] as const; // 5 x 5 x 3 = 75 nodes
export const LATTICE_ORIGIN_GLTF: Vec3Tuple = [-0.068, 0.196, -0.142];
export const LATTICE_STEP_M = { x: 0.034, y: 0.021, z: 0.042 } as const;

export const LATTICE_NODE_RE = /^INF_LATTICE_NODE_X0([0-4])_Y0([0-4])_Z0([0-2])$/;

/**
 * Authoritative mathematical -> glTF Y-up coordinate mapping verified in ENIGMA_INFINITY_Lattice_Manifest.json:
 * pos_gltf = origin_gltf + [x * 0.034, z * 0.042, -y * 0.021]
 * Notice +Y_math maps to -Z_gltf (strictly inward from front node X00_Y00_Z00).
 */
export function mathToGltfPos(mathPos: Vec3Tuple): Vec3Tuple {
  return [
    Number((LATTICE_ORIGIN_GLTF[0] + mathPos[0] * LATTICE_STEP_M.x).toFixed(5)),
    Number((LATTICE_ORIGIN_GLTF[1] + mathPos[2] * LATTICE_STEP_M.z).toFixed(5)),
    Number((LATTICE_ORIGIN_GLTF[2] - mathPos[1] * LATTICE_STEP_M.y).toFixed(5)),
  ];
}

export function buildCanonicalLatticeNodes(): LatticeNodeData[] {
  const nodes: LatticeNodeData[] = [];
  for (let ix = 0; ix < LATTICE_GRID_DIMS[0]; ix++) {
    for (let iy = 0; iy < LATTICE_GRID_DIMS[1]; iy++) {
      for (let iz = 0; iz < LATTICE_GRID_DIMS[2]; iz++) {
        const mathCoords: Vec3Tuple = [ix, iy, iz];
        nodes.push({
          id: `INF_LATTICE_NODE_X0${ix}_Y0${iy}_Z0${iz}`,
          mathCoords,
          initialGltfPos: mathToGltfPos(mathCoords),
        });
      }
    }
  }
  return nodes;
}

export function buildCanonicalLatticeEdges(): LatticeEdgeData[] {
  const edges: LatticeEdgeData[] = [];
  const [nx, ny, nz] = LATTICE_GRID_DIMS;

  for (let ix = 0; ix < nx - 1; ix++) {
    for (let iy = 0; iy < ny; iy++) {
      for (let iz = 0; iz < nz; iz++) {
        edges.push({
          id: `EDGE_X_${ix}_${iy}_${iz}`,
          axis: 'X',
          fromNode: `INF_LATTICE_NODE_X0${ix}_Y0${iy}_Z0${iz}`,
          toNode: `INF_LATTICE_NODE_X0${ix + 1}_Y0${iy}_Z0${iz}`,
        });
      }
    }
  }
  for (let ix = 0; ix < nx; ix++) {
    for (let iy = 0; iy < ny - 1; iy++) {
      for (let iz = 0; iz < nz; iz++) {
        edges.push({
          id: `EDGE_Y_${ix}_${iy}_${iz}`,
          axis: 'Y',
          fromNode: `INF_LATTICE_NODE_X0${ix}_Y0${iy}_Z0${iz}`,
          toNode: `INF_LATTICE_NODE_X0${ix}_Y0${iy + 1}_Z0${iz}`,
        });
      }
    }
  }
  for (let ix = 0; ix < nx; ix++) {
    for (let iy = 0; iy < ny; iy++) {
      for (let iz = 0; iz < nz - 1; iz++) {
        edges.push({
          id: `EDGE_Z_${ix}_${iy}_${iz}`,
          axis: 'Z',
          fromNode: `INF_LATTICE_NODE_X0${ix}_Y0${iy}_Z0${iz}`,
          toNode: `INF_LATTICE_NODE_X0${ix}_Y0${iy}_Z0${iz + 1}`,
        });
      }
    }
  }
  return edges; // 60 + 60 + 50 = 170 edges
}

export const CANONICAL_LATTICE_NODES: readonly LatticeNodeData[] = buildCanonicalLatticeNodes();
export const CANONICAL_LATTICE_EDGES: readonly LatticeEdgeData[] = buildCanonicalLatticeEdges();

export function matrixDet3(c0: Vec3Tuple, c1: Vec3Tuple, c2: Vec3Tuple): number {
  return (
    c0[0] * (c1[1] * c2[2] - c1[2] * c2[1]) -
    c1[0] * (c0[1] * c2[2] - c0[2] * c2[1]) +
    c2[0] * (c0[1] * c1[2] - c0[2] * c1[1])
  );
}

/**
 * Produces bounded educational 3x3 basis matrices B.
 * Shear preset keeps det(B) == 1 (unimodular shear of canonical lattice) while Skewed demonstrates
 * a mild general linear transform where det(B) != 1 (changing the lattice itself).
 */
export function buildBasisMatrix(preset: BasisPresetId, shear = 0): BasisMatrix {
  const clampedShear = Math.max(-0.35, Math.min(0.35, shear));
  if (preset === 'skewed') {
    const c0: Vec3Tuple = [0.92, 0.16 + clampedShear * 0.4, 0.0];
    const c1: Vec3Tuple = [0.18 + clampedShear * 0.5, 0.94, 0.12];
    const c2: Vec3Tuple = [0.0, 0.14, 0.96];
    const det = Number(matrixDet3(c0, c1, c2).toFixed(4));
    return {
      col0: c0,
      col1: c1,
      col2: c2,
      det,
      isUnimodular: Math.abs(Math.abs(det) - 1) < 1e-3,
      label: `Skewed GL3 (det=${det})`,
    };
  }
  if (preset === 'shear') {
    const s = Math.abs(clampedShear) < 1e-4 ? 0.25 : clampedShear;
    const c0: Vec3Tuple = [1.0, s, 0.0];
    const c1: Vec3Tuple = [0.0, 1.0, 0.0];
    const c2: Vec3Tuple = [0.0, s * 0.6, 1.0];
    const det = Number(matrixDet3(c0, c1, c2).toFixed(4));
    return {
      col0: c0,
      col1: c1,
      col2: c2,
      det,
      isUnimodular: true,
      label: `Unimodular Shear (det=1, s=${s.toFixed(2)})`,
    };
  }
  // Orthogonal + bounded shear slider stays exact identity at shear=0, or unimodular when adjusted
  if (Math.abs(clampedShear) < 1e-4) {
    return {
      col0: [1, 0, 0],
      col1: [0, 1, 0],
      col2: [0, 0, 1],
      det: 1,
      isUnimodular: true,
      label: 'Canonical Orthogonal (I3)',
    };
  }
  const c0: Vec3Tuple = [1, 0, 0];
  const c1: Vec3Tuple = [clampedShear, 1, 0];
  const c2: Vec3Tuple = [0, 0, 1];
  return {
    col0: c0,
    col1: c1,
    col2: c2,
    det: 1,
    isUnimodular: true,
    label: `Unimodular Shear (det=1, s=${clampedShear.toFixed(2)})`,
  };
}

/**
 * Evaluates p = B * n for integer coordinates n, keeping points bounded within the physical chamber.
 */
export function transformMathPoint(basis: BasisMatrix, n: Vec3Tuple): Vec3Tuple {
  return [
    basis.col0[0] * n[0] + basis.col1[0] * n[1] + basis.col2[0] * n[2],
    basis.col0[1] * n[0] + basis.col1[1] * n[1] + basis.col2[1] * n[2],
    basis.col0[2] * n[0] + basis.col1[2] * n[1] + basis.col2[2] * n[2],
  ];
}

export function euclideanDistance3(a: Vec3Tuple, b: Vec3Tuple): number {
  const dx = a[0] - b[0];
  const dy = a[1] - b[1];
  const dz = a[2] - b[2];
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

export function vectorDifference3(a: Vec3Tuple, b: Vec3Tuple): {
  delta: Vec3Tuple;
  length: number;
} {
  const delta: Vec3Tuple = [
    Number((b[0] - a[0]).toFixed(4)),
    Number((b[1] - a[1]).toFixed(4)),
    Number((b[2] - a[2]).toFixed(4)),
  ];
  return {
    delta,
    length: Number(euclideanDistance3(a, b).toFixed(4)),
  };
}

/**
 * Evaluates transformed positions of all 75 lattice nodes and performs an exhaustive
 * finite-grid search (d = ||B*n - t||_2) with deterministic lexicographic tie-breaking.
 * Explicitly NOT a general high-dimensional CVP solver.
 */
export function evaluateLatticeGrid(
  basis: BasisMatrix,
  effectiveQuery: Vec3Tuple
): {
  nodes: LatticePointSnapshot[];
  nearest: LatticePointSnapshot;
} {
  const snapshots: LatticePointSnapshot[] = [];
  let best: LatticePointSnapshot | null = null;

  for (const node of CANONICAL_LATTICE_NODES) {
    const worldMathPos = transformMathPoint(basis, node.mathCoords);
    const gltfPos = mathToGltfPos(worldMathPos);
    const dist = euclideanDistance3(worldMathPos, effectiveQuery);
    const snap: LatticePointSnapshot = {
      nodeId: node.id,
      mathCoords: node.mathCoords,
      worldMathPos,
      gltfPos,
      distanceToQuery: Number(dist.toFixed(4)),
    };
    snapshots.push(snap);

    if (
      !best ||
      snap.distanceToQuery < best.distanceToQuery - 1e-9 ||
      (Math.abs(snap.distanceToQuery - best.distanceToQuery) <= 1e-9 && snap.nodeId < best.nodeId)
    ) {
      best = snap;
    }
  }

  return {
    nodes: snapshots,
    nearest: best!,
  };
}

export function parseLatticeNodeId(
  nodeId: string
): { ix: number; iy: number; iz: number } | null {
  const m = LATTICE_NODE_RE.exec(nodeId);
  if (!m) return null;
  return { ix: Number(m[1]), iy: Number(m[2]), iz: Number(m[3]) };
}
