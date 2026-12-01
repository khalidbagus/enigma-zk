# ENIGMA ∞ — Runtime Interaction Report

## 1. GLB Mesh Contract & Interactive Regions (`254` Nodes)

Validated at runtime inside `src/scene/infinityMeshContract.ts` and verified against `public/models/enigma_infinity.glb`:

- **Total Required Nodes:** `254` (`83` inherited baseline nodes + `171` `INF_*` nodes).
- **Anchors (`19`):**
  - Math Lab: `INF_ANCHOR_LATTICE_ORIGIN`, `INF_ANCHOR_POLY_IN`, `INF_ANCHOR_POLY_OUT`, `INF_ANCHOR_MATRIX_IN`, `INF_ANCHOR_MATRIX_OUT`, `INF_ANCHOR_NOISE_EMIT`.
  - Hardware & Workflow: `INF_ANCHOR_KEY_INSERTED`, `INF_ANCHOR_KEY_EJECTED`, `INF_ANCHOR_STAMP_REST`, `INF_ANCHOR_STAMP_PRESS`.
  - PQC Stations: `INF_ANCHOR_RECIPIENT_KEYGEN`, `INF_ANCHOR_PK_OUT`, `INF_ANCHOR_PK_IN`, `INF_ANCHOR_SENDER_ENCAPS`, `INF_ANCHOR_CT_OUT`, `INF_ANCHOR_CT_IN`, `INF_ANCHOR_RECIPIENT_DECAPS`, `INF_ANCHOR_SECRET_LOCAL_SENDER`, `INF_ANCHOR_SECRET_LOCAL_RECIPIENT`.

---

## 2. Mechanical Controls & Coordinate Semantics

| Hardware Group | Node Names | Physical Motion / Pointer Behavior |
|---|---|---|
| Modern QWERTY Keys | `Key_A` .. `Key_Z` (`26`) | Click or physical A–Z keypress depresses Cherry MX cap `4 mm` along `local_-Y`, lights `Lamp_A..Z`, appends character in `messageText`, plays crisp switch foley (`playModernKeySwitch`). |
| Top-Right Patchbay | `Socket_A` .. `Socket_Z` (`26`) | Baked meshes (`INF_PATCH_CABLE_01..03`, `INF_PATCH_PLUG_*`) hidden on mount. Clicking connects/unplugs up to `3` dynamic `TubeGeometry` cables linking Sources (`A–I`), Processors (`J–R`), and Sinks (`S–Z`). |
| Top Rotary Selectors | `Rotor_0`, `Rotor_1`, `Rotor_2` (`3`) | Cycles experience / algorithm parameter / active operation detents (`55°` per step) with detent foley (`playEncoderDetent`). |
| Control Deck Buttons | `INF_BTN_RUN`, `PAUSE`, `STEP`, `RESET`, `KEYGEN`, `SEND`, `SIGN`, `VERIFY` (`8`) | Depress `-4.5 mm` along `local_-Y`; trigger full 4-stage demo, playback stepping, reset, ML-KEM KeyGen, Sender Encapsulate, ML-DSA Sign, or Verify. |
| Lattice Chamber | `INF_LATTICE_NODE_X00..X04_Y00..Y04_Z00..Z02` (`75`), `INF_X/Y/Z_VECTOR`, `INF_QUERY_POINT` | `+Y_math` maps strictly inward (`-Z_gltf`: `[-0.068, 0.196, -0.142] + [0.034x, 0.042z, -0.021y]`). Nodes click-select (max 2 for delta readout); dragging `INF_QUERY_POINT` temporarily pauses `OrbitControls` and dynamically snaps shortest-vector highlight to nearest node (`evaluateLatticeGrid`). |
| Pedestal Noise Dial | `INF_NOISE_DIAL` + `INF_NOISE_TICK_0..3` | Pivots `local_Z` across detents `[0°, -45°, -105°, -150°]` (`OFF` / `LOW` / `MED` / `HIGH`), applying bounded educational vector perturbation `e` to the displayed query point + noisy burst foley (`playNoiseBurst`). |
| Polynomial Engine | `INF_POLY_ROLLER_01..04`, `INF_POLY_STAGE_LED_01..04`, `INF_POLY_SENSOR_01..04` | Rotates dual involute spur gear rollers through stages `1: ENCODE`, `2: TRANSFORM`, `3: COMBINE`, `4: REDUCE` in `Z_q[x]/(x^4+1)`. |
| Matrix Cells | `INF_MATRIX_CELL_01..16` | Cloned emissive grid cells illuminating active polynomial residues or 4×4 Toy LWE elements. |
| Key Capsule & Stamp | `INF_KEY_CAPSULE`, `INF_SIGNATURE_STAMP`, `INF_SECRET_MATCH_LED` | Capsule translates `+24 mm` along `local_+Y`; stamp presses `-18 mm` along `local_-Y` on signing; match LED glows green on `K_S == K_R` or red on mismatch. |
| Tamper Switch | `INF_TAMPER_SWITCH` | Toggle flips rocker `±22°`; activates Tamper-on-Copy verification cleanly while preserving original verified bundle. |

---

## 3. Live `CanvasTexture` Displays (`InfinityDisplays.tsx`)

All 4 `CanvasTexture` displays preserve static border/label WebP backgrounds while masking strictly the dynamic value boxes:

1. `INF_OPERATION_DISPLAY` (`384×512`): Algorithm / Parameters / Operation / `0..4 / 4` Stage Bar + status badge (`READY`, stage name, `VERIFIED`, `REJECTED`).
2. `INF_OUTPUT_DISPLAY` (`384×256`): Public Key Bytes, Output Bytes (`4,530 B` for ML-KEM-768+ML-DSA-65 `HELLO`), Fingerprints (`XXXX YYYY`), Verification State (`VALID · AUTH`, `REJECT (SIGNATURE/KEM/AES_GCM)`), and Tamper mode (`ON (COPY)` / `OFF`).
3. `INF_MATRIX_DISPLAY` (`512×256`): Modulus `q`, Poly `f(x)`, Toy LWE `b = [..]`, Nearest Lattice Coords `(x,y,z) | d=...`.
4. `INF_FRONT_TELEMETRY_DISPLAY` (`768×192`): Live ML-KEM / ML-DSA status, `MSG:HELLO` upon authenticated decryption, 6-node illustrative waveform, `ROUTES : 3 / 3`, `TAMPER: OFF/ACTIVE`, and active system state.

---

## 4. Guided Scenarios `A–G`

- **Scenario A:** Explore canonical 5×5×3 lattice vectors, basis presets (`Orthogonal I3`, `Unimodular Shear`, `Skewed GL3`), and nearest-node search.
- **Scenario B:** Pedestal noise dial perturbation (`OFF -> LOW -> MED -> HIGH`) shifting displayed nearest node.
- **Scenario C:** 4-stage Negacyclic Polynomial (`Z_17[x]/(x^4+1)`) and 4×4 Toy LWE mathematical inspection.
- **Scenario D:** Standalone FIPS 203 ML-KEM Recipient KeyGen -> Sender Encapsulate -> Recipient Decapsulate agreement.
- **Scenario E:** Standalone FIPS 204 ML-DSA KeyGen -> Sign -> Verify + wrong-key/modified-message rejection behavior.
- **Scenario F:** Complete 4-Stage `HELLO` Message Pipeline (`ML-KEM-768` -> `HKDF-SHA-256` -> `AES-256-GCM` -> `ML-DSA-65` -> Verified & Authenticated Recovery of `"HELLO"`).
- **Scenario G:** Interactive Tamper-on-Copy laboratory isolating failures cleanly across `signature`, `kem`, and `aes_gcm` layers without plaintext leakage.
