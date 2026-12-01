import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  classifyQuantumNodeName,
  Q_ALL_CONTRACT_NAMES,
  resolveQuantumTarget,
  validateQuantumMeshContract,
} from './quantumMeshContract';

describe('ENIGMA Q runtime mesh contract & target classifier', () => {
  it('enforces the exact 160-node Phase I contract (83 baseline + 77 Q_*)', () => {
    expect(Q_ALL_CONTRACT_NAMES).toHaveLength(160);

    const root = new THREE.Group();
    for (const name of Q_ALL_CONTRACT_NAMES) {
      const node = new THREE.Object3D();
      node.name = name;
      root.add(node);
    }

    const validReport = validateQuantumMeshContract(root);
    expect(validReport.valid).toBe(true);
    expect(validReport.foundCount).toBe(160);
    expect(validReport.missing).toEqual([]);

    const removed = root.getObjectByName('Q_EVE_CARRIAGE');
    if (removed) root.remove(removed);

    const brokenReport = validateQuantumMeshContract(root);
    expect(brokenReport.valid).toBe(false);
    expect(brokenReport.missing).toEqual(['Q_EVE_CARRIAGE']);
  });

  it('classifies exact node names without false prefix collisions', () => {
    expect(classifyQuantumNodeName('Q_BTN_RUN')).toEqual({
      kind: 'button',
      buttonId: 'Q_BTN_RUN',
      name: 'Q_BTN_RUN',
      concept: 'sifting',
    });
    expect(classifyQuantumNodeName('Q_BTN_FAKE')).toBeNull();
    expect(classifyQuantumNodeName('Key_Q')).toEqual({
      kind: 'key',
      letter: 'Q',
      name: 'Key_Q',
      concept: 'alice',
    });
    expect(classifyQuantumNodeName('Key_QQ')).toBeNull();
    expect(classifyQuantumNodeName('Rotor_2')?.kind).toBe('rotor');
    expect(classifyQuantumNodeName('Rotor_9')).toBeNull();
    expect(classifyQuantumNodeName('Socket_Z')?.kind).toBe('socket');
    expect(classifyQuantumNodeName('Q_STATE_D')).toEqual({
      kind: 'bloch_state',
      stateId: 'D',
      name: 'Q_STATE_D',
      concept: 'bloch',
    });
  });

  it('resolves nearest ancestor interactive target cleanly', () => {
    const parent = new THREE.Group();
    parent.name = 'Q_EVE_CARRIAGE';
    const switchNode = new THREE.Group();
    switchNode.name = 'Q_EVE_SWITCH';
    const childMesh = new THREE.Mesh();
    childMesh.name = 'mesh_primitive_0';

    switchNode.add(childMesh);
    parent.add(switchNode);

    const target = resolveQuantumTarget(childMesh);
    expect(target).toEqual({
      kind: 'eve_switch',
      name: 'Q_EVE_SWITCH',
      concept: 'eve',
    });
  });
});
