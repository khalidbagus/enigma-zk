# ENIGMA Q

[User guide](index.md) · [Previous machine](enigma-ii.md) · [Next machine](enigma-infinity.md)

ENIGMA Q simulates the BB84 protocol. You can prepare a single photon, choose how Bob measures it, and see what changes when Eve intercepts the transmission. In the **AES Bridge**, a successful simulated run supplies key material for an AES-GCM message in the browser.

![ENIGMA Q with the AES Bridge and recovered HELLO on the left, the Bloch sphere in the center, and Protocol Telemetry on the right](images/enigma-q-walkthrough.jpg)

## Send one photon

1. Choose **ENIGMA Q** and open **Q Inspector**.
2. In **BB84 Channel**, select scenario **E**, the manual playground. It sets **Manual**, bypasses Eve, and sets channel noise to **0%**.
3. Open **States & Bases** and choose the **Bloch** camera preset. Select Alice's `|H⟩ 0` state and set **Bob Analyzer** to **Z**.
4. Return to **BB84 Channel** and select **Send**. In **Recent Photon Rounds**, compare Alice's and Bob's results. With Eve bypassed and no noise, Bob measures `0` in the matching basis.
5. Return to **States & Bases**, set Bob to **X**, then send again from **BB84 Channel**. This mismatched measurement can return either bit. The round is marked **DISC** either way. Repeat a few times to watch how the outcomes vary.

![States and Bases close-up with the four polarization states, Alice bit and basis, Bob Analyzer, and Eve Basis](images/enigma-q-states.jpg)

**Fun fact.** BB84 is named for Charles Bennett, Gilles Brassard, and 1984. The app's Bloch sphere gives a geometric view of the two bases. A single photon illustrates a measurement. A batch of rounds provides the sample needed for QBER. Use **Reset** in **BB84 Channel** to clear the experiment. [Original BB84 paper](https://arxiv.org/abs/2003.06557)

## Establish a key and send a message

1. In **BB84 Channel**, confirm **EVE: BYPASSED** and **0%** noise.
2. Choose **AES Bridge**, then **1. Establish & Verify QKD Key (2,048 Photons)**. Stage 1 switches to **Auto BB84** for the full experiment.
3. Read **Sifting & QBER** in the Inspector. In the clean run, look for QBER of **0.00%** and a count of kept rounds near half the transmitted total.
4. Enter `HELLO` in the message field. Wait for **Transmitting…** to finish and for **2. Send** to enable.
5. Select **2. Send** and wait for the ciphertext and `DEC: HELLO`. The ciphertext differs between runs.

![AES Bridge close-up showing Key Ready, the HELLO message, and the recovered result](images/enigma-q-bridge.jpg)

### Read Q Inspector

![Protocol Telemetry close-up showing basis agreement, QBER, the error and security budget, and the recent photon rounds](images/enigma-q-telemetry.jpg)

| Readout | What it means |
| --- | --- |
| **Basis Agreement** | The percentage of rounds where Alice and Bob picked the same basis. The **kept / disc** counts here describe basis sifting. |
| **Estimated QBER** | Mismatches in the revealed sample divided by the number of revealed bits. Those bits are removed from the material used to derive the key. |
| **Recent Photon Rounds** | Alice's bit and basis, Eve's result when active, and Bob's bit and basis. **KEEP** marks a round retained after sifting and sampling, **DISC** marks a basis mismatch, and **SAMPLE** marks a revealed round. |
| **Est / Toeplitz** | The estimated number of secret bits and the number extracted by the Toeplitz hash. The educational AES bridge requires at least **320 estimated secret bits** and uses a **256-bit AES key**. |

The simulation assumes an authenticated classical channel and ideal reconciliation for its privacy-amplification model. The **11%** abort rule is part of that demonstration. The app runs the simulated BB84 rounds and then plays their event timeline, so telemetry may show an accepted run before the send button enables. [Protocol simulation](../../src/quantum/bb84.ts) · [Sampling](../../src/quantum/parameterEstimation.ts) · [Privacy amplification](../../src/quantum/privacyAmplification.ts) · [AES Bridge](../../src/crypto/qkdBridge.ts)

## Compare Eve and channel noise

1. After the clean run, return to **BB84 Channel**. Keep noise at **0%** and click **EVE: BYPASSED** to make it **EVE: ACTIVE**.
2. Go back to **AES Bridge** and establish another key. Read **Estimated QBER** and the abort message. At or above **11%**, Stage 1 discards the key and leaves Stage 2 locked. Repeat if random sampling gives an atypical result.
3. To recover, return to **BB84 Channel**, bypass Eve, and verify **0%** noise before establishing a fresh key.
4. For a noise-only comparison, choose scenario **D** with Eve bypassed. Run at **5%** and again at **25%** channel noise. Compare **Pauli (2p/3)** with **Estimated QBER**. For this simulator, the first is the expected error rate in matching bases and the second is the measured sample.

![AES Bridge close-up showing the abort warning and disabled send button after an intercepted run](images/enigma-q-abort.jpg)

Eve's measurement can disturb the state before Bob receives it. Noise can also raise the error rate. Compare the runs with one control changed at a time so the difference is visible in the Inspector.
