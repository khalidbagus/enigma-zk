---
inclusion: always
---

# Architecture & Stack Conventions — ENIGMA Evolution Workstation (`enigma-zk`)

A 100% client-side Vite SPA for Kiroween 2026 (Resurrection category). It stages four 3D cipher machines side by side, each backed by real cryptography or a pure simulation engine:

| Machine | `MachineId` | Scene X | Theme |
| --- | --- | --- | --- |
| Classic ENIGMA ZK | `classic` | `-0.68` | WWII Enigma I / M3 + zero-knowledge `#v1.` link sharing |
| ENIGMA II | `enigma_ii` | `-0.30` | AES-256-GCM with a non-extractable key cartridge |
| ENIGMA Q | `enigma_q` | `+0.15` | BB84 QKD simulation → AES-256-GCM demo |
| ENIGMA ∞ | `enigma_infinity` | `+0.67` | ML-KEM (FIPS 203) + ML-DSA (FIPS 204) envelope + toy-math playground |

The offsets live once, in `src/scene/EnigmaScene.tsx` (`CLASSIC_X`, `ENIGMA_II_X`, `ENIGMA_Q_X`, `ENIGMA_INFINITY_X`).

## Sources of Truth

One Kiro spec per machine (requirements, design, tasks):

| Machine | Spec | Extra sources |
| --- | --- | --- |
| Classic ENIGMA ZK | `.kiro/specs/enigma-zk/` | #[[file:docs/SPEC.md]] (wins for Classic) |
| ENIGMA II | `.kiro/specs/enigma-ii/` | `assets-src/machines/enigma_ii_phase1_r2/` reports (local only) |
| ENIGMA Q | `.kiro/specs/enigma-q/` | `docs/reports/ENIGMA_Q_Phase_II_Acceptance_Report.md` |
| ENIGMA ∞ | `.kiro/specs/enigma-infinity/` | `docs/architecture/ENIGMA_INFINITY_*.md`, `docs/reports/ENIGMA_INFINITY_*.md` |

- Family conventions and lessons: `docs/ENIGMA_Family_Engineering_Playbook.md`. Blender and asset rules: `blender-asset-pipeline.md`.
- Third-party attribution: `THIRD_PARTY_NOTICES.md`.
- Repository-wide submission tasks (README, LICENSE, git, deploy) live in `.kiro/specs/enigma-zk/tasks.md` Phase 6.

## Governance

- `docs/SPEC.md` wins for the Classic machine. If a request conflicts with it, say so instead of silently diverging.
- `.kiro/` is read-only during implementation work. Edit specs, steering, or hooks only when the user explicitly asks. `.kiro/` must stay tracked in Git.
- Items marked **⚑ Decision** in `tasks.md` (D1 motion values, D2 cable technique) wait for the user. Do not "fix" them on your own.
- `assets-src/` (Blender sources, about 157 MB) is local only and gitignored. Runtime GLBs live in `public/models/`, showcase renders in `docs/renders/`.
- The four runtime GLBs and the approved Phase I folders are protected (`blender-asset-pipeline.md` §2). Never regenerate, re-optimize, or overwrite them during app work.
- Additive changes only: a new feature for one machine must not change another machine's store, rig, crypto module, or tests. Never weaken an existing implementation or test to make a new one easier.

## Stack (installed versions; do not add alternatives)

| Concern | Use | Do not use |
| --- | --- | --- |
| Build | Vite 6 (`@vitejs/plugin-react`) | CRA, Next.js, webpack |
| UI | React 19 function components + hooks, under `<StrictMode>` | class components (except the existing `GlbErrorBoundary`), `React.FC` |
| Language | TypeScript 5.7, `strict: true` | `any`, `@ts-ignore`, unexplained non-null `!` |
| Styling | Tailwind CSS 4 via `@tailwindcss/vite` | CSS-in-JS, component kits |
| Icons | `lucide-react` | icon fonts, CDN sprites |
| 3D | `three` 0.174, `@react-three/fiber` 9, `@react-three/drei` 10, `@react-three/postprocessing` 3 | imperative render loops outside R3F |
| State | `zustand` 5, one independent store per machine, no middleware | Redux, Context-as-store, `persist` |
| Compression | `fflate` (Classic wire format only) | pako, `CompressionStream` |
| Crypto | Web Crypto API (`crypto.subtle`) for PBKDF2, HKDF, AES-GCM, and randomness | crypto-js, tweetnacl, forge, Node `crypto` polyfills |
| Post-quantum | `@noble/post-quantum` **pinned `0.7.1`**, ML-KEM / ML-DSA only | other PQC libraries, hand-rolled lattice crypto |
| Tests | `vitest` 3 (`npm test`) | jest, watch mode in automation |

- `src/pqc/` also imports `@noble/hashes` (`sha256` for public-key fingerprints). It arrives transitively through `@noble/post-quantum` and is not declared in `package.json`. Ask before relying on it further.
- Ask before adding any dependency not in this table. Exception: a self-hosted font file is an asset, not a dependency.

## Module Layout & Boundaries

```text
src/
  App.tsx, main.tsx, index.css
  audio/foley.ts        procedural Web Audio for all four machines
  components/           dark-glass HUD, machine switcher, per-machine panels, inspectors, guides
  crypto/               zk.ts (Classic), aesGcm.ts (II), qkdBridge.ts (Q → AES) + tests
  enigma/               engine.ts (historical Enigma I / M3) + tests
  quantum/              pure BB84 engine: states, measurement, channel, Eve, sifting, estimation, PA, random
  pqc/                  kem.ts, signatures.ts, envelope.ts, messageDemo.ts, algorithms.ts, random.ts, events.ts
  pqc/playground/       toy math only: lattice, toyLwe, polynomials, vectors, modularArithmetic, patchRouting
  scene/                4 rigs, 4 mesh contracts, cables, displays, Bloch sphere, photon/data-flow effects
  store/                useEnigmaStore, useEnigmaIIStore, useQuantumStore, useEnigmaInfinityStore + tests
```

- **Pure modules** (`src/enigma`, `src/crypto`, `src/quantum`, `src/pqc`) import no React, Three, Zustand, or DOM APIs besides `crypto`, `TextEncoder` / `TextDecoder`, `atob` / `btoa`. They must run under Vitest `environment: 'node'`.
- `src/enigma/engine.ts` owns the Classic domain types (`RotorId`, `Letter`, `MachineKeyConfig`), rotor tables, stepping, signal path, `validateMachineConfig`, and `canonicalizeMachineKey`.
- `src/crypto/qkdBridge.ts` is the only bridge from `src/quantum/` into AES-GCM. It leaves `zk.ts` and `aesGcm.ts` untouched.
- `src/pqc/playground/` never imports from `kem.ts`, `signatures.ts`, or `envelope.ts`, and real crypto never imports from the playground. See `zero-knowledge-security.md` §10.
- **Store ownership of crypto calls:**
  - `useEnigmaStore` → `encryptSecret` / `decryptSecret` (`zk.ts`). It also owns `activeMachine`, `cameraPreset`, mute, and the URL hash.
  - `useEnigmaIIStore` → `aesGcm.ts`.
  - `useQuantumStore` → `quantum/bb84.ts` and `runQkdAesDemo`.
  - `useEnigmaInfinityStore` → `pqc/kem`, `pqc/signatures`, `pqc/messageDemo`, and the playground.
  - Components call store actions. They may import constants, labels, and types for display (e.g. `canonicalizeMachineKey`, `NOISE_LABELS`, `PQC_STANDARDS_REFERENCES`), but never call crypto functions directly.
- `src/audio/foley.ts` exports the singleton `foley` and never imports a store. Stores call `foley.*`.
- `src/scene/` binds to meshes **by exact name** from the matching contract file (see `3d-mesh-contract.md`).
- `App.tsx` owns the global listeners: `hashchange` → `initFromUrlHash`, and one `keydown` handler that routes letters to the active machine's `pressPhysicalKey` (Backspace for Q and ∞, Escape cancels a pending ∞ patch). It ignores form fields, modifier keys, and repeats.

## TypeScript Conventions

- Keep the current `tsconfig.app.json` flags: `strict`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`, `noUncheckedSideEffectImports`, `isolatedModules`. Do not loosen them. Ask before tightening.
- Use `import type` for type-only imports.
- Use named exports. The only default export is `App`.
- Model domain values as literal unions and fixed tuples (`MachineId`, `RotorId`, `MlKemParamId`, `ChannelNoiseLevel`, `[Letter, Letter, Letter]`, `Vec3Tuple`).
- Export magic numbers as constants, defined in exactly one place (`PBKDF2_ITERATIONS`, `DEFAULT_ABORT_THRESHOLD`, `MIN_AES256_SECRET_BITS`, `HKDF_SALT_BYTES`, `PATCH_MAX_CABLES`, mesh-contract constants, …).
- Core errors are plain `Error`s with **stable messages**. Tests and the HUD rely on them (`/Decryption failed/`, `/truncated/`, `/64 KiB/`, `/Malformed base64url/`). Change a message only together with its tests.

## React & R3F Conventions

- Animate in `useFrame` by mutating Three objects held in refs or memoized bindings. React re-renders may happen per store change, never per frame.
- Use frame-rate-independent smoothing, `1 - Math.exp(-k * dt)` with `dt` clamped to `0.05`.
- **StrictMode-safe material cloning:** never mutate `mesh.material` inside `useMemo`. Clone materials in `useEffect`, keep the originals, and on cleanup restore the originals and dispose the clones. React 19 StrictMode double-invokes effects, and `useMemo` cloning breaks live `CanvasTexture` updates.
- Memoize geometries and materials. Dispose of anything created imperatively (tube geometries, cloned materials, `CanvasTexture`s) on unmount.
- Live displays (`EnigmaIIRig`, `QuantumDisplays`, `InfinityDisplays`) capture the baked screen texture at mount and repaint only bounded dynamic regions.
- While dragging a 3D gizmo (`INF_QUERY_POINT`), disable `OrbitControls` and re-enable on `pointerup` / `pointercancel` with a `window` fallback.
- Async crypto runs carry a `runToken` (and owned session IDs in ∞). Discard stale completions after Reset or a parameter switch.
- Components subscribe with narrow selectors: `useEnigmaStore((s) => s.mode)`, not `useEnigmaStore()`.
- **Windows WebGL stability (do not change):** `<Canvas dpr={[1, 1.5]}>`, `<EffectComposer multisampling={0} enableNormalPass={false}>`, `<Environment resolution={256} frames={1}>` with `<Lightformer>` children only, `<ContactShadows frames={1} resolution={256} />`. Other values caused black-frame flashes on Windows Chromium / ANGLE.
- **No runtime CDN fetches from drei/three helpers:**
  - Do not use `<Environment preset=…>` or `files=`.
  - Do not use drei `<Text>` without `font=`. troika's default font comes from `cdn.jsdelivr.net` (open item tasks.md 2.8).
  - Do not use the default Draco CDN. Use `useGLTF(url, '/draco/')`.

## Styling

- Dark-glass HUD: translucent zinc/black panels with `backdrop-blur` and low-opacity borders. Background around `#09090b` / `#0c0c0f`.
- Accent per machine: Classic amber/brass (`#f59e0b`, `#ffb84d`), ENIGMA II amber + emerald, ENIGMA Q cyan, ENIGMA ∞ violet.
- The 3D machines are the hero. Keep HUD panels compact and collapsible, and keep camera presets clear of the HUD. Check a `390×844` viewport with drawers open and collapsed; pill toolbars use `flex-wrap max-w-full`.
- Every icon-only button has an `aria-label` and a visible `focus-visible` style.

## Testing & Verification

- Unit tests sit next to their modules. Current baseline: **13 test files, 74 tests**, all green.
- `npm test` runs `vitest run --pool=threads --no-file-parallelism`. Never start watch mode (`npm run test:watch`) from an agent.
- Never lower `PBKDF2_ITERATIONS` for tests. Give KDF-heavy tests their own timeout (`it(..., 20_000)` / `30_000`).
- Randomized engines take an injectable `RandomSource`. Tests use the seeded Mulberry32 source (`createSeededRandomSource`); production uses `createCryptoRandomSource`. No new test libraries.
- **Type-check with `npx --no-install tsc --noEmit -p tsconfig.app.json`.** The root `tsconfig.json` is solution-style (`"files": []`), so a bare `tsc --noEmit` checks nothing and passes. `npm run verify:scene` runs this type-check plus the 83-name Classic contract check.
- Before reporting a task done, run these **one at a time** (parallel runs on Windows contend for `.vite` / `tsbuildinfo` locks):

```powershell
npm run verify:scene
npm test
npm run build
```

`npm run verify` chains all three with `&&`; use it only from a shell that supports `&&` (PowerShell 7+, cmd, bash).

## Shell (Windows / PowerShell)

- The dev machine is Windows with PowerShell. Run commands separately or chain with `;`. Do not rely on `&&` in Windows PowerShell 5.1.
- Do not run `npm run dev`, `vite`, or `npm run preview` from an agent, because they never exit. Ask the user to run them and report the console or Network output.
