# ENIGMA Family Engineering Playbook

Lessons distilled from designing, modeling in Blender, integrating into React Three Fiber / Three.js, and verifying all four ENIGMA machines (**ENIGMA ZK**, **ENIGMA II**, **ENIGMA Q**, **ENIGMA ∞**).

---

## 1. Blender-to-WebGL Contract & Coordinate Discipline

- **Strict Mesh Naming Contracts (`meshContract.ts`):** Every interactive control, indicator LED, display screen, and particle anchor must follow deterministic naming (`Key_*`, `Lamp_*`, `INF_BTN_*`, `INF_ANCHOR_*`) verified against the parsed GLB JSON chunk in Vitest so Blender revisions never silently disconnect runtime bindings.
- **Keep Baked Meshes Non-Destructive:** When Phase II replaces baked static cables (as in `INF_PATCH_CABLE_01..03` and `INF_PATCH_PLUG_*`) with dynamic runtime `TubeGeometry`, hide the baked nodes on mount and restore visibility on unmount rather than mutating source GLBs.
- **Bake Coordinate Transforms Explicitly:** glTF exports Y-up (`X_gltf = X_math`, `Y_gltf = Z_math`, `Z_gltf = -Y_math`). Encode exact coordinate transforms in a shared pure helper (`mathToGltfPos` / `mathBlochToModelLocal`) tested in Vitest rather than ad-hoc offsets inside scene components.
- **Avoid Hardcoded World Coordinates in Effect Code:** Parent dynamic particle paths (`InfinityDataFlow.tsx`, `PhotonAnimation.tsx`) cleanly between live world-space positions read from named `INF_ANCHOR_*` / `Q_ANCHOR_*` nodes in the GLB.

---

## 2. React 19 StrictMode + Three.js Memory Hygiene

- **Clone Materials in `useEffect`, Never in `useMemo`:** React 19 StrictMode double-invokes render helpers and unmounts/remounts effects. Cloning `MeshStandardMaterial` inside `useEffect` — storing original material references for restoration on unmount and disposing cloned materials/geometries/textures in cleanup — eliminates orphaned displays and WebGL resource leaks.
- **Preserve Static Artwork on `CanvasTexture` Displays:** Capture each screen's baked WebP texture image at mount (`flipY` matching Three.js GLTF orientation) and repaint only bounded dynamic rectangles each frame.
- **Yield Pointer Controls During 3D Gizmo Drag:** When dragging 3D objects (`INF_QUERY_POINT`), temporarily disable `OrbitControls` (`orbitControlsEnabled = false`) and re-enable on pointer release (`window` `pointerup`/`pointercancel` safety fallback).

---

## 3. Asynchronous State, Cryptographic Integrity & UI Ergonomics

- **Mandatory `runToken` Cancellation Guards:** Track an incrementing `runToken` across every async Web Crypto / PQC run and track owned session IDs per instance so switching algorithms or clicking Reset cleanly discards stale async completions without tearing down other sessions.
- **Tamper-on-Copy Instead of Destructive Tamper:** Always mutate a fresh copy of envelopes, signatures, or ciphertexts so toggling Tamper `OFF` restores the exact verified original bundle cleanly.
- **Explicit Library Argument Audits:** Verify third-party cryptographic signatures against `.d.ts` files (`@noble/post-quantum` expects `verify(signature, message, publicKey)`, whereas other libraries use `(message, signature, publicKey)`).
- **Separate Toy Models from Standardized Primitives:** Keep educational visualizers (`src/pqc/playground/`, `src/quantum/`) pure, deterministic-testable, and loudly badged as toy math so they never leak weak parameters or non-CSPRNG entropy into real cryptography.
- **Responsive Narrow-Viewport Guardrails:** Wrap pill toolbars (`flex-wrap max-w-full`) and test `390×844` with drawers both expanded and collapsed (`Clear View`) during browser QA so small viewports stay usable.
- **Sequential Windows Verification:** Run `npm test` and `npm run build` strictly one after another on Windows to avoid `.vite` / `tsbuildinfo` lock contention and memory spikes.
