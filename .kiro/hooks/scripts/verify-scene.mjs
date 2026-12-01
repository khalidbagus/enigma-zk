#!/usr/bin/env node
// Enigma ZK: scene verification for the `scene-typecheck-mesh-contract` hook.
//  1. Runs `npx tsc --noEmit` (project-local TypeScript only; never prompts to install).
//  2. Loads src/scene/meshContract.ts through Vite's SSR module loader and checks that the
//     exported REQUIRED_MESH_NAMES evaluates to exactly the 83 contract names from docs/SPEC.md §5.2
//     (no missing, no duplicates, no unexpected names). Works for literal or generated lists.
//     All four GLBs share these 83 names; the ENIGMA II / Q / Infinity extensions are checked
//     by their Vitest suites (src/scene/*MeshContract.test.ts).
// Exits non-zero if either check fails. Shell-agnostic (PowerShell, cmd, bash).

import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const contractPath = resolve(root, 'src', 'scene', 'meshContract.ts');
let failed = false;

// 1. TypeScript
// The root tsconfig.json is solution-style (`"files": []` + references), so a bare
// `tsc --noEmit` checks zero files. Target the app project when it exists.
const tscProject = existsSync(resolve(root, 'tsconfig.app.json')) ? ' -p tsconfig.app.json' : '';
const tscCmd = `npx --no-install tsc --noEmit${tscProject}`;
console.log(`[RUN] ${tscCmd}`);
const tsc = spawnSync(tscCmd, {
  cwd: root,
  stdio: ['ignore', 'inherit', 'inherit'],
  shell: true,
  timeout: 150_000,
});
if (tsc.status !== 0) {
  console.error(`[FAIL] TypeScript check failed (exit ${tsc.status ?? 'timeout/signal'})`);
  failed = true;
} else {
  console.log('[PASS] TypeScript: 0 errors');
}

// 2. Mesh contract
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const EXPECTED = [
  'Chassis_Wood',
  'Chassis_TopPlate',
  'Rotor_0',
  'Rotor_1',
  'Rotor_2',
  ...LETTERS.map((l) => `Key_${l}`),
  ...LETTERS.map((l) => `Lamp_${l}`),
  ...LETTERS.map((l) => `Socket_${l}`),
];

async function loadRequiredNames() {
  const require = createRequire(resolve(root, 'package.json'));
  let vitePath;
  try {
    vitePath = require.resolve('vite');
  } catch {
    throw new Error('vite is not installed in this project (run npm install)');
  }
  const { createServer } = await import(pathToFileURL(vitePath).href);
  const server = await createServer({
    root,
    configFile: false,
    logLevel: 'silent',
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  try {
    const mod = await server.ssrLoadModule('/src/scene/meshContract.ts');
    return mod.REQUIRED_MESH_NAMES;
  } finally {
    await server.close();
  }
}

console.log('[RUN] Verifying REQUIRED_MESH_NAMES in src/scene/meshContract.ts');
if (!existsSync(contractPath)) {
  console.error('[FAIL] src/scene/meshContract.ts not found (see tasks.md 2.1)');
  failed = true;
} else {
  try {
    const names = await loadRequiredNames();
    if (!Array.isArray(names) || !names.every((n) => typeof n === 'string')) {
      throw new Error('REQUIRED_MESH_NAMES is not exported as an array of strings');
    }
    const seen = new Set();
    const dupes = names.filter((n) => (seen.has(n) ? true : (seen.add(n), false)));
    const expectedSet = new Set(EXPECTED);
    const missing = EXPECTED.filter((n) => !seen.has(n));
    const unexpected = [...seen].filter((n) => !expectedSet.has(n));

    for (const n of missing) {
      const near = [...seen].find(
        (f) => f.toLowerCase() === n.toLowerCase() || f.replace(/[._-]?\d{3}$/, '') === n,
      );
      console.error(`  missing: ${n}${near ? `   (near miss: "${near}")` : ''}`);
    }
    for (const n of unexpected) console.error(`  unexpected: ${n}`);
    for (const n of dupes) console.error(`  duplicate: ${n}`);

    if (missing.length || unexpected.length || dupes.length) {
      console.error(`[FAIL] Mesh contract: ${EXPECTED.length - missing.length}/${EXPECTED.length} required names`);
      failed = true;
    } else {
      console.log(`[PASS] Mesh contract: ${EXPECTED.length}/${EXPECTED.length} names, no duplicates`);
    }
  } catch (err) {
    console.error(`[FAIL] Could not evaluate meshContract.ts: ${err instanceof Error ? err.message : err}`);
    failed = true;
  }
}

process.exit(failed ? 1 : 0);
