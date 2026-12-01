import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  II_AES_ROUND_NAMES,
  II_GCM_CELL_NAMES,
  II_REQUIRED_MESH_NAMES,
  resolveEnigmaIITarget,
  validateEnigmaIIMeshContract,
} from './enigmaIIMeshContract';

describe('ENIGMA II Mesh Contract & Strict Ancestor Raycast Resolver', () => {
  it('resolves exact contract targets through nested multi-material GLTF child primitives', () => {
    const keyGroup = new THREE.Group();
    keyGroup.name = 'Key_Q';
    const childMesh = new THREE.Mesh();
    childMesh.name = 'Key_Q_primitive_0';
    keyGroup.add(childMesh);

    expect(resolveEnigmaIITarget(childMesh)).toEqual({
      kind: 'key',
      letter: 'Q',
      name: 'Key_Q',
    });

    const roundObj = new THREE.Group();
    roundObj.name = 'II_AES_ROUND_14';
    const roundPrim = new THREE.Mesh();
    roundPrim.name = 'II_AES_Round_Mesh';
    roundObj.add(roundPrim);

    expect(resolveEnigmaIITarget(roundPrim)).toEqual({
      kind: 'aes_round',
      round: 14,
      name: 'II_AES_ROUND_14',
    });

    const cellObj = new THREE.Mesh();
    cellObj.name = 'II_GCM_CELL_16';
    expect(resolveEnigmaIITarget(cellObj)).toEqual({
      kind: 'gcm_cell',
      cell: 16,
      name: 'II_GCM_CELL_16',
    });

    const cartRing = new THREE.Mesh();
    cartRing.name = 'II_KEY_CARTRIDGE_RING';
    expect(resolveEnigmaIITarget(cartRing)).toEqual({
      kind: 'key_cartridge',
      name: 'II_KEY_CARTRIDGE_RING',
    });
  });

  it('rejects out-of-range or broad-prefix names instead of misclassifying', () => {
    const fakeKey = new THREE.Mesh();
    fakeKey.name = 'KEY_SPACE_EXTRA';
    expect(resolveEnigmaIITarget(fakeKey)).toBeNull();

    const outOfRangeRound = new THREE.Mesh();
    outOfRangeRound.name = 'II_AES_ROUND_15';
    expect(resolveEnigmaIITarget(outOfRangeRound)).toBeNull();

    const outOfRangeCell = new THREE.Mesh();
    outOfRangeCell.name = 'II_GCM_CELL_17';
    expect(resolveEnigmaIITarget(outOfRangeCell)).toBeNull();

    const housing = new THREE.Mesh();
    housing.name = 'II_AES_CORE_HOUSING';
    expect(resolveEnigmaIITarget(housing)).toBeNull();
  });

  it('validates all 83 baseline + 41 ENIGMA II upgrade nodes on a complete root', () => {
    expect(II_AES_ROUND_NAMES).toHaveLength(14);
    expect(II_GCM_CELL_NAMES).toHaveLength(16);

    const root = new THREE.Group();
    for (const name of II_REQUIRED_MESH_NAMES) {
      const node = new THREE.Object3D();
      node.name = name;
      root.add(node);
    }

    const report = validateEnigmaIIMeshContract(root);
    expect(report.valid).toBe(true);
    expect(report.missing).toEqual([]);
  });
});
