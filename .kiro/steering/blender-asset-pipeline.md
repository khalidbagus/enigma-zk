---
inclusion: fileMatch
fileMatchPattern: "assets-src/**"
---

# Blender Asset Pipeline & Family Design Charter — ENIGMA Evolution Family

These rules cover Phase I work (Blender research, modeling, export) and the hand-off of a GLB into `public/models/`. Runtime binding rules live in `3d-mesh-contract.md`. Per-machine specs: `.kiro/specs/enigma-ii/`, `.kiro/specs/enigma-q/`, `.kiro/specs/enigma-infinity/`.

## 1. Two-Phase Workflow

| Phase | Where | What | Not allowed |
| --- | --- | --- | --- |
| **I — Asset** | own folder under `assets-src/machines/<machine>/` | asset research, industrial design, deterministic Blender build, textures, manifests, clean-scene validation, renders, handover report | touching `src/`, `public/models/`, or another machine's folder |
| **II — Integration** | `src/`, `public/models/` | byte-copy the approved GLB, mesh contract, rig, store, UI, tests, acceptance report | regenerating, re-optimizing, or editing the approved Phase I GLB or textures |

- Phase I stops for the user's visual acceptance before Phase II starts.
- The final Phase I manifests outrank names, axes, or values in earlier briefs.
- Rejected directions are archived, never overwritten (ENIGMA II R1 → `assets-src/archive/enigma_ii_phase1/`).

## 2. Protected Assets

Never modify, overwrite, rename, or delete without explicit user approval:

- `public/models/enigma_machine.glb`, `enigma_ii.glb`, `enigma_q.glb`, `enigma_infinity.glb`
- `assets-src/machines/enigma_zk/`, `enigma_ii_phase1_r2/`, `enigma_q_phase1/`, `enigma_infinity_phase1/`, `assets-src/shared/`, `assets-src/archive/`
- `.kiro/` (edit only when the user asks)

**Promotion to `public/models/`:** record hashes of the existing models; compare the source SHA-256 against the approved value; byte-copy; verify the destination hash. Never silently replace a different existing file. Copy only while the Vite dev server is stopped (Windows EBUSY / chokidar).

## 3. Family Design Charter

- Each generation is the **same Enigma, evolved**, not a new device placed next to it. Heritage that must stay recognizable: walnut case, upright lid with badge and instruction plaque, front flap, stepped deck, keyboard, lampboard, three rotors, 26 sockets, metal hinges.
- Reference priority for a new machine: original ENIGMA ZK geometry, then the accepted previous generations, then that machine's concept board. Do not copy concept-board geometry that is impractical to build, animate, or click.
- Keep inherited hardware at true physical scale. Grow the machine with integrated wings, gantries, and decks, never by uniform scaling. Document final dimensions.
- One accent per generation; walnut, gunmetal, chrome, and restrained brass stay structural:

| Machine | Accent | Key hexes |
| --- | --- | --- |
| Classic ZK | warm amber / brass | `#ffb84d`, `#A77A3D` |
| ENIGMA II | restrained gold | `#FFC857`, `#D6A344` |
| ENIGMA Q | blue | `#1677FF`, `#329CF5`, `#54DFFF`, `#174CB8` |
| ENIGMA ∞ | violet | `#7038D4`, `#A16BF5`, `#BB86FC`, `#D9C2FF`; amber `#FFC857` = noise, red `#FF3B30` = failure |

- Avoid excessive bloom, fully emissive surfaces, and neon strips. Machines should read as premium precision instruments.
- Every new component must map to a real concept in the experiment. No decorative-only controls.
- Physical metaphors must not mislead: no public cable carrying a secret, and no engraved values implying users change real security parameters. Toy/educational labels where applicable.

## 4. Asset Research & Licensing

- Research before building (Sketchfab, Poly Haven, BlenderKit, GrabCAD, CGTrader, TurboSquid, Open3DModel, GitHub). Record URL, author, license, redistribution and modification rights, complexity, format, runtime suitability, and decision.
- No purchases without authorization. Do not assume a downloadable asset may be redistributed inside a public GLB.
- Track the inherited baseline license separately. MIT/CC0 additions do not clear inherited geometry.
- Prefer simple original procedural geometry for interaction-sensitive parts.
- Adopted external parts go into `THIRD_PARTY_NOTICES.md` (current: Cherry MX keycap MIT, MEH01 thumbwheel MIT, involute spur gear CC0-1.0, baseline Enigma provenance).

## 5. Blender Engineering

- Blender **5.2.3 LTS**: `C:\Program Files\Blender Foundation\Blender 5.2\blender.exe --background --python <script.py>`. Builders must be deterministic and re-runnable.
- **Coordinates:** Blender Z-up, front −Y → glTF Y-up, front +Z: `(X, Y, Z)_blender → (X, Z, −Y)_gltf`. Validate the exported orientation and report the lowest world-space Y. Do not add a second vertical offset to a model already at desk height.
- **Pivots:** apply transforms first, then set origins: axle centers for rotating parts, documented rest positions plus anchors for translating parts. Verify the exported glTF local axes; do not assume Blender axes survive unchanged.
- **Parent-preserve-world:** update the view layer before computing inverse parent matrices; anchors must move with their parent assembly; validate hierarchy after export.
- **Naming:** preserve the 83 inherited names exactly. New objects use the machine prefix (`II_`, `Q_`, `INF_`). Name the Object, not just its mesh data. No `.001` suffixes.
- **Interactivity:** every independently interactive part stays a separate, addressable node. Use linked mesh data or instancing for repeats without merging interactive nodes.
- **Legacy formats:** avoid FBX 6100 (unsupported in 5.2). Prefer GLB, FBX ≥ 7100, or OBJ+MTL; relink broken MTL texture paths by filename.
- **Surfaces:** avoid high-frequency bump noise on dark metal; use controlled bevels and roughness.
- **Clearance:** check every documented pose (keys, rotors, capsule, stamp, switches, dials, cables).

## 6. Textures & Displays

- Size budget: repeated small textures 128 px, secondary ≤ 512 px, hero decals ≤ 768 px.
- Generate artwork deterministically; neutral idle values (`READY`, `---`, `0 / 4`); never bake fake success results.
- Dynamic displays get clean `[0..1]` UV quads plus a display contract: dimensions, material and mesh, UV orientation, `baseColor` / `emissive` bindings, and exact dynamic pixel rectangles to mask at runtime.

## 7. Export & Budgets

- GLB, packed textures, WebP (Q72–85), Draco level 6, glTF Y-up. No studio lights, cameras, desks, or backgrounds in the production GLB. No Blender-only shaders.
- Budgets are targets, not reasons to break the approved design. As-built reference: II 1.04 MB / 60.9k verts; Q 1.16 MB / 66.4k verts; ∞ 0.94 MB / 61.7k verts. Keep each GLB well under 5 MB (repository rule). Profile runtime cost before re-optimizing an accepted asset.

## 8. Phase I Deliverables & Validation

- Master `.blend`, Static `.glb`, Asset Research `.md`, Phase I report, scripts (build, validate, textures), `source_assets/`, `renders/`.
- Manifests: Interaction (all phases); plus Optical Path (Q); plus Lattice, Data Path, Display, Animation (∞). Each machine-readable, listing names, parents, rest transforms, local axes, travel and rotation ranges, materials, roles, clickable/emissive flags, and data bindings. Separate required runtime nodes from decorative ones.
- Renders: three-quarter hero, front, top, side, close-ups as needed, and comparisons against ZK and the full family at true relative scale.
- **Clean-scene validation:** re-import the GLB into an empty scene and verify required nodes, hierarchy, pivots, anchors, texture and UV mapping, materials, dimensions, counts, file size, and hashes. Inspect raw glTF JSON when needed.
