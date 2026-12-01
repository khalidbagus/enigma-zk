# ENIGMA ∞ — Architecture Document

## 1. Overview & Separation of Concerns

**ENIGMA ∞** (Generation III) integrates into the four-generation Enigma application using strict architectural separation across five layers:

1. **Real Post-Quantum Cryptography Layer (`src/pqc/`)**
   Framework-free TypeScript wrapping `@noble/post-quantum` v0.7.1 (`ml_kem512`/`768`/`1024`, `ml_dsa44`/`65`/`87`) and browser Web Crypto (`HKDF-SHA-256`, `AES-256-GCM`). Holds secret keys and raw shared secrets strictly inside private module maps (`kemVault`, `dsaVault`, `demoArtifactVault`), exposing only public byte sizes, SHA-256 fingerprints, timings, and verification status.
2. **Educational Math Lab Layer (`src/pqc/playground/`)**
   Pure mathematical helpers completely isolated from standardized PQC randomness:
   - `lattice.ts`: canonical 5×5×3 grid (75 nodes, 170 edges), `p = Bn`, unimodular/skewed `3×3` basis presets, exhaustive finite-grid nearest-point search, and rigid `mathToGltfPos` coordinate transform.
   - `vectors.ts`: clamped query point state and bounded pedestal noise perturbation `e` for detents `0..3` (`OFF`, `LOW`, `MED`, `HIGH`).
   - `modularArithmetic.ts`: canonical Euclidean modular reduction (`modPositive`), `addMod`, `mulMod`, `matVecMulExact`, `matVecMulMod`.
   - `polynomials.ts`: 4-stage negacyclic arithmetic in `Z_q[x] / (x^4 + 1)`.
   - `toyLwe.ts`: deterministic 4×4 `b = As + e mod q` with explicit educational disclaimer (`TOY_LWE_DISCLAIMER`).
   - `patchRouting.ts`: 26-socket semantic patch validation (`A–Z`) capped at `PATCH_MAX_CABLES = 3`.
3. **Independent State & Procedural Audio Layer (`src/store/`, `src/audio/`)**
   - `src/store/useEnigmaInfinityStore.ts`: manages scenarios `A–G`, Math Lab state, PQC sessions, async `runToken` cancellation guards, playback cursor stepping, tamper-on-copy state, and zero-secret event feed.
   - `src/audio/foley.ts`: additive Web Audio API synthesizer methods (`playModernKeySwitch`, `playEncoderDetent`, `playLatticePing`, `playNoiseBurst`, `playGearTick`, `playCapsuleSlide`, `playSignatureStamp`, `playVerifyChime`, `playTamperReject`).
4. **3D Scene & StrictMode-Safe Rig Layer (`src/scene/`)**
   - `infinityMeshContract.ts`: validates all `254` required GLB nodes (`83` baseline + `171` `INF_*`) and classifies pointer targets via parent hierarchy traversal (`resolveInfinityTarget`).
   - `InfinityRig.tsx`: clones materials cleanly inside `useEffect` with deterministic unmount restoration, applies mechanical animations (`useFrame`), and delegates sub-systems to:
     - `InfinityDisplays.tsx`: 4 live `CanvasTexture` surfaces (`INF_OPERATION_DISPLAY`, `INF_OUTPUT_DISPLAY`, `INF_MATRIX_DISPLAY`, `INF_FRONT_TELEMETRY_DISPLAY`).
     - `InfinityIndicators.tsx`: 4×4 matrix cells, polynomial stage LEDs/sensors, key/signature status LEDs, tamper switch LED, noise dial LEDs, and lampboard `Lamp_A..Z`.
     - `InfinityPolynomialEngine.tsx`: gear/roller rotation and per-stage glow for `INF_POLY_ROLLER_01..04`.
     - `LatticePlayground.tsx`: dynamic 75-node positions, rebuilt 170-edge `LineSegments` geometry, `INF_X/Y/Z_VECTOR` scaling, interactive `INF_QUERY_POINT` + perturbation offset line + nearest-neighbor delta connector.
     - `InfinityDataFlow.tsx`: world-space Bezier particle pulses traveling across `INF_ANCHOR_*` nodes along the PQC pipeline.
     - `InfinityPatchbay.tsx`: hides static baked patch meshes (`INF_PATCH_CABLE_01..03`, `INF_PATCH_PLUG_01_A..03_B`) on mount and renders dynamic braided `TubeGeometry` cables for active routes.
5. **Four-Machine Staging & Violet HUD (`src/scene/EnigmaScene.tsx`, `src/components/`)**
   - `EnigmaScene.tsx` places all four machines across the shared tabletop (`CLASSIC_X = -0.68`, `ENIGMA_II_X = -0.30`, `ENIGMA_Q_X = 0.15`, `ENIGMA_INFINITY_X = 0.67`) with `useEnigmaStore` camera preset interpolation and auto-paused orbit controls during 3D lattice query drag.
   - `InfinityExperimentPanel.tsx`, `InfinityInspector.tsx`, `InfinityGuides.tsx`, and `Hud.tsx` deliver the Scenario `A–G` switcher, live metadata-only telemetry inspector, concept guides, Clear View collapse toggle, and mobile-responsive header/footer controls.

---

## 2. GLB Promotion & File Inventory

| File | Role |
|---|---|
| `public/models/enigma_infinity.glb` | Byte-for-byte copy of `enigma_infinity_phase1/ENIGMA_INFINITY_Static.glb` (`SHA-256: A3957DDF996784E7A0859C51AA0111757DFF7E55730A1903B9AB5FA3907A49BC`, `943,992` bytes) |
| `src/pqc/{types,algorithms,random,events,kem,signatures,envelope,messageDemo}.ts` | Real FIPS 203/204 + Web Crypto HKDF/AES-GCM implementation |
| `src/pqc/playground/{lattice,vectors,modularArithmetic,polynomials,toyLwe,patchRouting}.ts` | Isolated educational math playground |
| `src/store/useEnigmaInfinityStore.ts` | Independent Zustand store for ENIGMA ∞ |
| `src/scene/{infinityMeshContract,InfinityRig,InfinityDisplays,InfinityIndicators,InfinityPolynomialEngine,InfinityDataFlow,InfinityPatchbay,LatticePlayground}.tsx` | WebGL scene & interactive mesh subsystems |
| `src/components/{InfinityExperimentPanel,InfinityInspector,InfinityGuides}.tsx` | Violet-accented HUD panels & guides |
