# Third-Party Notices — ENIGMA ∞

This document tracks third-party software packages and external 3D asset sources integrated into **ENIGMA ∞ (Generation III Post-Quantum Cryptography Workstation)** in this repository.

> **Inherited Baseline Notice:** Original procedural `INF_*` geometry and permissively licensed third-party `INF_*` software/assets listed below do **not** alter redistribution rights for the inherited WWII Enigma baseline (`public/models/enigma_machine.glb`, derived from Open3DModel `Enigma.obj` via `enigma_zk/scripts/prep_enigma_glb.py`). Inherited baseline licensing must be verified separately prior to public redistribution.

---

## 1. Cryptographic Dependencies (`package.json` / `node_modules/`)

### `@noble/post-quantum` (`0.7.1`)

- **License:** MIT License
- **Source:** `https://www.npmjs.com/package/@noble/post-quantum` (`node_modules/@noble/post-quantum/LICENSE`)
- **Usage:** Standardized FIPS 203 (`ml_kem512`, `ml_kem768`, `ml_kem1024`) and FIPS 204 (`ml_dsa44`, `ml_dsa65`, `ml_dsa87`) primitives wrapped in `src/pqc/kem.ts` and `src/pqc/signatures.ts`.

```text
The MIT License (MIT)

Copyright (c) 2024 Paul Miller (https://paulmillr.com)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the “Software”), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED “AS IS”, WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```

### `@noble/hashes`

- **License:** MIT License
- **Source:** `node_modules/@noble/hashes/LICENSE`
- **Usage:** `sha256` hashing for canonical envelope domain digests and non-secret public key / ciphertext / signature fingerprints (`src/pqc/random.ts`, `src/pqc/envelope.ts`).

```text
The MIT License (MIT)

Copyright (c) 2022 Paul Miller (https://paulmillr.com)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the “Software”), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED “AS IS”, WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```

---

## 2. External 3D Hardware Assets (`enigma_infinity_phase1/source_assets/external/`)

These assets were modified in Blender during Phase I and compiled into `enigma_infinity_phase1/ENIGMA_INFINITY_Static.glb`, which was promoted byte-for-byte to `public/models/enigma_infinity.glb` (`SHA-256: A3957DDF996784E7A0859C51AA0111757DFF7E55730A1903B9AB5FA3907A49BC`).

### Cherry MX 1x1 Keycap (`cherry_mx_1x1.stl`)

- **License:** MIT License (`enigma_infinity_phase1/source_assets/external/cherry_mx_1x1.LICENSE.txt`)
- **Source:** `https://github.com/ConstantinoSchillebeeckx/cherry-mx-keycaps` (`STL/1x1 R3.stl`)
- **Integration:** Reoriented, decimated, scaled, UV-mapped, and instanced for modern QWERTY keys `Key_A..Key_Z`.

```text
MIT License

Copyright (c) 2017 Constantino Schillebeeckx

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### MEH01 Mechanical Encoder Roller (`meh01_roller.stl`)

- **License:** MIT License (`enigma_infinity_phase1/source_assets/external/meh01_roller.LICENSE.txt`)
- **Source:** `https://github.com/EverydayErgo/MEH01` (`stl/roller.stl`)
- **Integration:** Remeshed, decimated, scaled, and paired with brass flanges/violet detent collars on selector wheels `Rotor_0`, `Rotor_1`, and `Rotor_2`.

```text
MIT License

Copyright (c) 2025 EverydayErgo

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### Involute Spur Gear (`involute_spur_gear.stl`)

- **License:** CC0 1.0 Universal (`enigma_infinity_phase1/source_assets/external/involute_spur_gear.LICENSE.txt`)
- **Source:** `https://github.com/koppi/involute-gear-collection` (`angle-14.5/teeth-18.stl`)
- **Author:** Jakob Flierl (`koppi`)
- **Integration:** Reoriented onto local-X axles, decimated, and mounted as flanking gears on `INF_POLY_ROLLER_01..04`.
