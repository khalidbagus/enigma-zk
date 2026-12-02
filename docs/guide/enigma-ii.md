# ENIGMA II

[User guide](index.md) · [Previous machine](classic-zk.md) · [Next machine](enigma-q.md)

ENIGMA II turns authenticated encryption into a bench experiment. The key cartridge holds a browser-generated AES key. **Cipher & Key** runs the cryptography and reports the result. **14-Round Lab** illustrates the AES round structure.

![ENIGMA II with an inserted cartridge and a verified result, showing the control dock and the 3D hardware](images/enigma-ii-walkthrough.jpg)

## Encrypt, verify, and tamper

1. Choose **ENIGMA II** in the top rail, then **Cipher & Key** in the left dock.
2. Select **Insert Cartridge**. Look for the cartridge ID and **LOCKED_READY**.
3. Enter `MEET AT THE WORKBENCH` in **Plaintext Payload (UTF-8)**. Keep the default value in **Additional Authenticated Data (AAD)** for this run.
4. Select **Encrypt**. **Output Telemetry** shows the IV, tag, and ciphertext preview. Select **Decrypt** and check for **VERIFIED** and the original text.
5. Select **Tamper**. Look for **REJECTED** and the **GCM Auth Tag Rejected** toast. Select **Decrypt** again to verify the original payload the app kept.

![Cipher and Key close-up with the cartridge status, plaintext and AAD fields, action buttons, and Output Telemetry](images/enigma-ii-telemetry.jpg)

### Read Output Telemetry

| Field | What to check |
| --- | --- |
| **IV (96b)** | The per-encryption nonce. Encrypt the same text twice with the same cartridge and compare the IVs. The app tracks used nonce values for that cartridge. |
| **TAG (128b)** | The authentication tag. Decrypt checks it before returning plaintext. **Tamper** changes the final byte of a copy of this tag. |
| **CT** | A preview of the encrypted payload. The second encryption of the same text uses a fresh IV and produces a different ciphertext. |
| **Additional Authenticated Data (AAD)** | A header authenticated along with the message. It is supplied separately to AES-GCM. |

**Try changing only the header.** After a successful encryption, edit **AAD** and choose **Decrypt**. Even though the ciphertext is the same, authentication fails. Restore the original header and decrypt again. To try a fresh key, choose **New Key** and encrypt another sample. **New Key** clears the previous payload and telemetry. [Cartridge and AES-GCM implementation](../../src/crypto/aesGcm.ts) · [Actions and demo behavior](../../src/store/useEnigmaIIStore.ts)

## Compare two AES rounds

1. Open **14-Round Lab**. If the animation is running, choose **Pause**.
2. Choose round **13** and read its operation label. It includes **MixColumns**.
3. Choose round **14** and read the final-round label. The operations are **SubBytes**, **ShiftRows**, and **AddRoundKey**.
4. Try **Replay** to see the whole sequence. Use the **AES Engine** and **GHASH** camera presets to inspect the illuminated AES hardware and the authentication matrix.

![14-Round Lab close-up with round 14 selected and the final-round label showing no MixColumns](images/enigma-ii-round-lab.jpg)

**Fun fact.** AES-256 uses 14 rounds, and its final round omits MixColumns. The lab plays a conceptual sequence beside the browser's AES-GCM implementation. [NIST FIPS 197](https://csrc.nist.gov/pubs/fips/197/final)

**Reset.** Use **Reset ENIGMA II state** in **14-Round Lab** and return to **Cipher & Key** for a fresh run. The **Eject Cartridge** control temporarily removes the current key from use. **Insert Cartridge** puts that same in-session key back, while **New Key** creates a different key.
