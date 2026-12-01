---
inclusion: fileMatch
fileMatchPattern: "src/scene/**"
---

# Blender ↔ Three.js Mesh Contracts — ENIGMA Evolution Workstation

Every machine binds to its GLB **by exact node name**. Blender revisions must never silently disconnect a runtime binding. Classic spec: `docs/SPEC.md` §5; requirements 13–17; design §5. Family lessons: `docs/ENIGMA_Family_Engineering_Playbook.md` §1–2.

## 0. Contract Overview

| Machine | GLB (`public/models/`) | Contract file | Required names | Validator |
| --- | --- | --- | --- | --- |
| Classic | `enigma_machine.glb` (843,916 B) | `meshContract.ts` | **83** | `validateMeshContract` |
| ENIGMA II | `enigma_ii.glb` (1,044,332 B) | `enigmaIIMeshContract.ts` | 83 + 43 `II_*` = **126** | `validateEnigmaIIMeshContract` |
| ENIGMA Q | `enigma_q.glb` (1,161,340 B) | `quantumMeshContract.ts` | 83 + 77 `Q_*` = **160** | `validateQuantumMeshContract` |
| ENIGMA ∞ | `enigma_infinity.glb` (943,992 B) | `infinityMeshContract.ts` | 83 + 171 `INF_*` = **254** | `validateInfinityMeshContract` |

- Each generation GLB was derived from `enigma_machine.glb` in Blender (5.2.3 LTS), so all four carry the 83 Classic names.
- Counts come from the contract files and their Vitest suites. Change a count only together with its test. ENIGMA II: the GLB carries 80 `II_*` nodes, 43 of them required. The older "124 / 41" figure in the Phase II report and one test title predates the two lid plates being added (`.kiro/specs/enigma-ii/tasks.md` 3.2).
- Per-machine specs: `.kiro/specs/enigma-ii/`, `.kiro/specs/enigma-q/`, `.kiro/specs/enigma-infinity/`. Blender-side rules: `blender-asset-pipeline.md`.
- `enigma_infinity.glb` is pinned by SHA-256 in `infinityMeshContract.test.ts` (`APPROVED_INFINITY_GLB_SHA256 = a3957ddf…49bc`). The test also compares it against the local `assets-src/` export when present. Re-exporting ∞ means updating that hash in the same change.
- Blender sources live in `assets-src/` (local only, gitignored). Never commit `.blend` files or put them in `public/`.

## 1. Classic Required Nodes (exact, case-sensitive, 83 total)

| Category | Names | Count |
| --- | --- | --- |
| Static chassis | `Chassis_Wood`, `Chassis_TopPlate` | 2 |
| Rotors | `Rotor_0` (left / slow), `Rotor_1` (middle), `Rotor_2` (right / fast) | 3 |
| Keys | `Key_A` … `Key_Z` | 26 |
| Lamps | `Lamp_A` … `Lamp_Z` | 26 |
| Plugboard sockets | `Socket_A` … `Socket_Z` | 26 |

Naming rules (all machines):

- The prefix is fixed, followed by an underscore and then **one uppercase letter**, a **digit 0–2**, or the zero-padded index the contract defines (`II_AES_ROUND_01..14`, `Q_KEY_BIT_01..16`, `INF_MATRIX_CELL_01..16`). Not allowed: `Key_a`, `key_A`, `Key-A`, `KeyA`, `Key_A.001`.
- Blender appends `.001` to duplicates, and `GLTFLoader` sanitizes that to `Key_A001`. Both are violations. Rename the object in Blender.
- Name the **Object** (glTF node), not just its mesh data block.
- Never model Classic plugboard cables. They are generated at runtime (§6).
- Helper nodes are allowed if they don't collide with a contract pattern. Child meshes and multi-material primitives under a contract node may use suffixed names (e.g. `Key_Q_primitive_0`), because picking walks up to the named ancestor (§5).

### 1.1 Single Source of Truth in Code

- `meshContract.ts`: `REQUIRED_MESH_NAMES` evaluates to exactly the 83 names. `QWERTZ_ROWS`, `ALL_LETTERS`, `PLUG_COLORS`, and `MeshContractReport` are defined only here.
- Generation contracts extend it by spreading `REQUIRED_MESH_NAMES` and never retype the 83 names.
- The `scene-typecheck-mesh-contract` hook (`npm run verify:scene`) evaluates `meshContract.ts` through Vite SSR and fails on missing, extra, or duplicate Classic names. The II, Q, and ∞ contracts are guarded by their Vitest suites.
- Motion constants belong in `meshContract.ts` (tasks.md 2.5): `ROTOR_STEP_RAD`, `KEY_TRAVEL_M`, `LAMP_EMISSIVE`, `LAMP_INTENSITY_ON`, `LAMP_INTENSITY_OFF`. Today they are private literals in `EnigmaRig.tsx`. Do not add new copies anywhere else.
- Contract files must stay importable in Node (type-only `three` imports, no DOM access at module scope).

## 2. Units, Origin & Orientation

- **Metric: 1 Three.js unit = 1 Blender unit = 1 meter.** Never rescale a machine at runtime to "fix" an export.
- Classic envelope: about `0.28 m W (X) × 0.15 m H (Y) × 0.34 m D (Z)`. ENIGMA II upgrades sit inside the inherited `0.2800 × 0.4814 × 0.4493 m` envelope.
- Each GLB is centered at its own origin. The **front (keyboard + plugboard) faces `+Z`, and up is `+Y`.** Keep the glTF exporter's "+Y Up" option on.
- glTF Y-up mapping: `X_gltf = X_math`, `Y_gltf = Z_math`, `Z_gltf = -Y_math`. Encode it in shared pure helpers (`mathToGltfPos` in `pqc/playground/lattice.ts`, `mathBlochToModelLocal` in `quantum/states.ts`) tested in Vitest, never as ad-hoc offsets in components.
- Machines are placed side by side by X offset only (`CLASSIC_X = -0.68`, `ENIGMA_II_X = -0.30`, `ENIGMA_Q_X = 0.15`, `ENIGMA_INFINITY_X = 0.67`, in `EnigmaScene.tsx`).
- Apply Scale & Rotation (`Ctrl+A`) on `Chassis_*`, `Key_*`, `Lamp_*`, and `Socket_*`.

## 3. Classic Pivot & Motion Rules

Values marked *SPEC* come from `docs/SPEC.md` §5.2. Where the code differs, the difference is tracked as **⚑ Decision D1** in `tasks.md`. Do not change either side until the user decides.

### Rotors: `Rotor_0`, `Rotor_1`, `Rotor_2`

- The origin sits **exactly on the axle center**, so spinning about **local X** has no wobble.
- One step = **`2π / 26` rad** about local X. The rig targets `−letterIndex × 2π/26`. The sign is part of the contract.
- At rotation `0`, letter **`A` is upright** in the rotor window.
- Animate along the shortest angular path (the difference wraps to (−π, π]), so `Z → A` moves one step forward.
- Left to right along +X: `Rotor_0`, `Rotor_1`, `Rotor_2`. Clicking a rotor steps its key position (+1, or −1 with Shift).

### Keys: `Key_A` … `Key_Z`

- Raycast clickable (pointer down → the active store's `pressPhysicalKey(letter)`).
- Press travel along **local `−Y`**: *SPEC* `0.008` m. The code uses `0.012` m (`KEY_DEPRESS_METERS`, D1). On hover the key dips 1.8 mm and springs back to its cached `baseY`.

### Lamps: `Lamp_A` … `Lamp_Z`

- Each lamp gets its **own cloned material**. Never share a lit material.
- Lit: emissive *SPEC* `#ffb84d` (the procedural material uses it; the rig clone sets `#ffd055`). `emissiveIntensity` goes 0 → *SPEC* `4.0` (code: `8.5`, D1), then fades back to `0`.
- Lamp materials use `toneMapped = false`. Textured lamps reuse `map` as `emissiveMap`, so only the letter glyph glows. The active lamp also gets a backlit halo + `<Text>` overlay.
- Bloom: `<Bloom luminanceThreshold={1.0} mipmapBlur />`. Only lit lamps, overlays, and deliberate status LEDs may exceed luminance 1.0. Keep brass and metal highlights below that.

### Sockets: `Socket_A` … `Socket_Z`

- They are **raycast click targets** (two-click pairing) and **world-space anchors** for cables (`getWorldPosition()`).
- The origin sits at the jack mouth on the +Z front face.
- A pending socket pulses amber; a paired socket glows in its cable color (`PLUG_COLORS`).

### Per-machine differences (same names, different hardware)

The 83 logical names are shared, but ENIGMA ∞ modernized the inherited meshes. Always read the machine's manifest and spec before reusing Classic assumptions.

| Part | Classic / II / Q | ENIGMA ∞ |
| --- | --- | --- |
| `Key_*` | vintage round keycaps, QWERTZ (§4), 12 mm travel (`KEY_DEPRESS_METERS`) | Cherry MX-derived QWERTY keycaps, 4 mm travel (`MODERN_KEY_TRAVEL_M`) |
| `Rotor_0..2` | rotor wheels, `2π/26` steps | CNC encoder thumbwheels, `2π/12` detents (`DETENT_RAD`) |
| `Socket_*` | vertical front plugboard, Verlet cables (5) | horizontal top-right patchbay, arched cables (3) |
| Front face | plugboard | `INF_FRONT_TELEMETRY_DISPLAY` console |
| Rotor roles | Classic: key setting · II: operation / input / inspection · Q: Alice bit / Alice basis / Bob basis | experience / parameter set or lesson / operation |

Other per-machine axes to respect (from the manifests): Q deck buttons local −Y 2 mm, Eve switch local X ±22°, Eve basis selector local Z, noise dial local Y, Eve carriage along glTF Z; ∞ noise dial local **Z** (not Y), capsule 24 mm, stamp 18 mm, buttons 2 mm.

## 4. Authentic QWERTZ Layout (Classic, II, Q)

On Classic, ENIGMA II, and ENIGMA Q, `Key_*`, `Lamp_*`, and `Socket_*` follow the historical 3-row Enigma arrangement (not modern QWERTZ). ENIGMA ∞ is the exception (modern QWERTY keys, sockets in the patchbay):

```text
Row 1 (9):  Q W E R T Z U I O
Row 2 (8):   A S D F G H J K
Row 3 (9):  P Y X C V B N M L
```

The lampboard sits behind the keyboard. Within each board, Row 1 is the rearmost row (toward −Z). The plugboard repeats the layout on the vertical +Z face, with Row 1 on top. Import `QWERTZ_ROWS`; never retype the rows.

## 5. Binding, Picking & Raycasting Rules (code)

- Bind **only by name** with `getObjectByName`, iterating the contract lists. Never bind by child index, traversal order, or material name. (The one exception is cosmetic GLB material re-tuning by material name in `LoadedGlbMachine`, never used for binding.)
- **Picking:** resolve `event.object` with the contract's resolver (`resolveEnigmaIITarget`, `resolveQuantumTarget`, `resolveInfinityTarget`). It walks `curr.parent` and matches **exact regexes and `Set`s** (e.g. `^Key_[A-Z]$`, `^II_AES_ROUND_(?:0[1-9]|1[0-4])$`). Never use a broad `startsWith` on `e.object.name`: multi-material primitives and prefix collisions (`Q_BTN_*` vs `Q_BLOCH_*`) mis-route clicks. Call `stopPropagation()` once resolved.
- **Line raycast trap:** set `raycast={() => null}` on every decorative `<line>`, `<lineSegments>`, preview mesh, halo, and particle. Three.js defaults `Raycaster.params.Line.threshold` to `1.0` m and still raycasts `visible={false}` objects, so an unguarded line swallows clicks across the scene.
- Cache rest poses on bind and animate as offsets from rest. Mutate Three objects in `useFrame` with `1 − e^(−k·dt)` smoothing. Never set React state per frame.
- **Material cloning:** clone per-node materials in `useEffect` (not `useMemo`), keep the originals, and on cleanup restore them and dispose the clones (React 19 StrictMode).
- Effect paths (`PhotonAnimation.tsx`, `InfinityDataFlow.tsx`) read live world positions from named `Q_ANCHOR_*` / `INF_ANCHOR_*` / `II_*_ANCHOR` nodes. No hardcoded world coordinates.

## 6. Cables

### Classic-style plugboard (`PlugboardCables.tsx`, used by Classic, II, and Q)

- *SPEC* §5.4 says `CatmullRomCurve3` + `TubeGeometry`.
- *Implemented:* a zero-GC Verlet rope (18 segments, fixed `1/120 s` substeps, pairwise cable-to-cable separation, sleep when settled) driving a custom tube `BufferGeometry` (r = 2.8 mm), plus a magnetic cursor-following preview cable. Which approach stays is **⚑ Decision D2**.
- **World-anchored:** apply the machine X offset to the inner machine group only. Mount `<PlugboardCables>` as a sibling at world `[0, 0, 0]`, because it reads `Socket_*` world positions. Never nest it inside the offset group.
- At most **5** cables, distinct `PLUG_COLORS`, geometry and material disposed of on removal or unmount, nothing modeled in Blender.

### ENIGMA ∞ educational patchbay (`InfinityPatchbay.tsx`)

- At most `PATCH_MAX_CABLES = 3` runtime cables (`A–I → J–R → S–Z` routing, validated by `pqc/playground/patchRouting.ts`).
- Baked `INF_BAKED_PATCH_MESHES` (`INF_PATCH_CABLE_01..03`, `INF_PATCH_PLUG_0n_A/B`) are hidden on mount and restored on unmount. Never edit the source GLB to remove them.
- Socket picking uses a runtime flush hitbox plane named `INF_PATCHBAY_HITBOX` with nearest-socket (Voronoi) lookup. It is created in code and is not a GLB contract node.

## 7. Fallbacks

- **Classic only:** `ProceduralEnigma.tsx` builds all 83 contract nodes with identical names, pivots, orientation, and scale. It renders immediately as the `Suspense` fallback while the GLB loads. `GlbErrorBoundary` switches to procedural mode on 404s, Vite's SPA `index.html` response, or parse errors.
- **Not yet implemented (tasks.md 2.4):** switch Classic to procedural when `validateMeshContract(glbRoot).valid` is `false`.
- ENIGMA II, Q, and ∞ have no procedural twin. They mount under `<Suspense fallback={null}>`, so their GLBs must ship in `public/models/`.
- Draco is self-hosted at `/draco/` (`useGLTF(url, '/draco/')`, plus `useGLTF.preload`). Never use the CDN default.

## 8. Dev-Mode Validators

Each validator returns `{ valid, foundCount, totalRequired, missing }` on bind. In DEV only, when nodes are missing, it prints one warning:

```text
[EnigmaRig] Mesh contract incomplete (80/83). Missing: ['Key_Q', 'Lamp_Q', 'Socket_Q']
[QuantumRig] Mesh contract incomplete (159/160). Missing: ['Q_EVE_CARRIAGE']
```

The `[QuantumRig]` line also appears in `npm test` output, on purpose: `quantumMeshContract.test.ts` removes `Q_EVE_CARRIAGE` to check the negative case. A clean browser console means every contract is complete. For Classic near-miss hints (`Key_Q.001`, wrong case), run `npm run verify:scene`.

## 9. Blender Export Checklist (all machines)

- [ ] Units: Metric, Unit Scale `1.0`.
- [ ] Centered at the origin; the front faces +Z after export (glTF "+Y Up" on).
- [ ] All contract objects named exactly (83 / 126 / 160 / 254); no `.001` suffixes.
- [ ] Transforms applied on `Chassis_*`, `Key_*`, `Lamp_*`, `Socket_*`.
- [ ] `Rotor_0..2` origins on the axle; `A` upright at rotation 0.
- [ ] Lamp and LED materials: black emissive at rest. Display screens carry baked artwork the `CanvasTexture` repaint can preserve.
- [ ] Anchors (`*_ANCHOR_*`) exported as empties or nodes at the intended world positions.
- [ ] No Classic cable geometry. ∞ baked patch cables are allowed (they are hidden at runtime).
- [ ] glTF Binary `.glb`, Draco on, textures ≤ 1024×1024, each GLB well under 5 MB.
- [ ] Saved to `public/models/`; the matching contract test passes; the dev console shows no mesh-contract warning. For ∞, update `APPROVED_INFINITY_GLB_SHA256`.
