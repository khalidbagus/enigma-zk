# ENIGMA ∞

[User guide](index.md) · [Previous machine](enigma-q.md)

ENIGMA ∞ demonstrates three jobs in one message exchange. **ML-KEM** establishes a shared secret. **AES-256-GCM** protects the message. **ML-DSA** signs the envelope so the receiving side can verify it. The **Math Lab** connects the physical controls to educational lattice and polynomial exercises.

![ENIGMA Infinity with a verified sample message on the left, the post-quantum rig in the center, and PQC Telemetry on the right](images/enigma-infinity-walkthrough.jpg)

## Run the full message exchange

1. Choose **ENIGMA ∞** in the top rail and open **∞ Inspector**.
2. Choose scenario **F** for the complete message demo, then choose **ML-KEM** if needed. Select **ML-KEM-768** and **ML-DSA-65** to match the picture.
3. Enter `MEET AT THE WORKBENCH` and select **Run Complete Demo**.
4. Look for **SIGNATURE: VALID · GCM AUTH: VERIFIED** and the recovered sample. Follow the stage animation and read **Metadata Event Log** in the Inspector.

![PQC Telemetry close-up with ML-KEM agreement, ML-DSA verification, envelope size, and the metadata log](images/enigma-infinity-inspector.jpg)

### Read ∞ Inspector

| Readout | What to look for |
| --- | --- |
| **ML-KEM** | Encapsulation key, decapsulation key, and ciphertext sizes in **ek / dk / CT**. **Secret agreement** shows whether both sides arrived at the same secret. |
| **ML-DSA** | Public key, signing key, and signature sizes in **pk / sk / Sig**. **Verification** shows whether the signature check succeeded. |
| **Binary Signed Envelope** | The packed envelope size, IV, HKDF salt fingerprint, and combined verification result. |
| **Metadata Event Log** | Key agreement, encryption, signing, and verification events. New entries appear at the top. |
| **Playground Readout** | The selected basis, nearest point, polynomial result, toy LWE values, and patch routes. Watch these fields as you adjust **Math Lab**. |

The full demo uses HKDF-SHA-256 to derive the AES key from the ML-KEM secret. The receiver checks the signature over the envelope and only reports recovery after AES-GCM authenticates the message. [Message implementation](../../src/pqc/messageDemo.ts) · [Envelope format](../../src/pqc/envelope.ts)

## Tamper with a copy and restore it

1. With the verified envelope still on screen, select **Copy: ML-DSA Signature** as the tamper target.
2. Select **Tamper: OFF** to turn the switch on. Look for **REJECTED (SIGNATURE)** in the left dock and **Tamper Rejected (SIGNATURE)** in the event log.
3. Select **Tamper: ON** to turn it off again. The app restores the result for the original envelope.

![PQC Inspector close-up with the signature failure and the Tamper Rejected event](images/enigma-infinity-tamper.jpg)

**Try a different layer.** While tamper is off, choose **Standalone: AES-GCM CT** and turn it on again. This experiment isolates the AES-GCM check so you can compare its rejection with the signature rejection. Turn tamper off after the test. [Tamper paths and restore tests](../../src/pqc/pqc.test.ts)

## Try the individual algorithms and Live Cipher Stream

| To explore | Steps | Observable result |
| --- | --- | --- |
| Key encapsulation | Select **ML-KEM**. Under **ML-KEM Stage Steps**, choose **1. KeyGen → 2. Encaps → 3. Decaps**. | **Secret agreement** changes to **AGREED**. |
| Digital signatures | Select **ML-DSA**, enter a sample message, and use **1. KeyGen → 2. Sign → 3. Verify**. | The signature size and fingerprint appear and **Verification** becomes **VALID**. |
| Live Cipher Stream | In **ML-KEM**, choose **Live Cipher Stream: OFF** to enable it. Click a camera preset to leave the text field, then type `HELLO` one letter at a time. | The lamp and **CIPHER** stream show A–Z representations of encrypted bytes. The first typed key takes you out of the previous envelope result. Turn the stream off to return to the message demo. |

**Fun fact.** A KEM establishes a secret for later use by a symmetric cipher. A signature lets a recipient verify what was signed. The standards give them separate jobs even though ENIGMA ∞ puts them on the same workbench. [NIST FIPS 203](https://csrc.nist.gov/pubs/fips/203/final) · [NIST FIPS 204](https://csrc.nist.gov/pubs/fips/204/final)

## Explore Math Lab

![Infinity Math Lab with the 3D lattice, left-hand controls, and Playground Readout in the Inspector](images/enigma-infinity-math.jpg)

1. Choose **Math Lab** and the **Lattice** camera preset. Keep **∞ Inspector** open.
2. Choose **Reset grid**. Use **Query X** to move the query point toward the left end of the slider and watch **Nearest** in **Playground Readout**. With the default orthogonal basis and noise off, the example starts at nearest point `(2,2,1)` and moves to `(0,2,1)` at the left end.
3. Try **skewed** or **shear**, then change the **Shear** slider. The query readout lets you compare the same position against a differently arranged grid. Try a **Noise Dial** detent and return to **OFF** when finished.
4. Choose the **Poly** camera preset. Use **Step Poly Roller**, then toggle **Op: MULTIPLY / ADD** and compare **Poly (mod 17)** in the Inspector.
5. Open **Educational Patchbay Routing**. Select **Polynomial Convolution Bus** and watch the **Patchbus** routes update. Use the **Patchbay** camera to inspect the cables. **Unplug All** clears the routes and **Default** restores the starting connections.

![Math Lab control close-up with the basis controls, Query X slider, noise and polynomial buttons, and current nearest point](images/enigma-infinity-math-controls.jpg)

The visible grid has **75 points**. The code evaluates distance to each point and reports the closest in that finite grid. The polynomial, toy LWE, and patchbay controls drive the learning exercises independently of the message cryptography. [Lattice search](../../src/pqc/playground/lattice.ts) · [Patchbay rules](../../src/pqc/playground/patchRouting.ts)

**Reset.** Choose **Reset grid** for lattice experiments or the reset control at the top of the Infinity panel to start a new experiment.
