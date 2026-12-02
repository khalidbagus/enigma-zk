# Classic ENIGMA ZK

[User guide](index.md) · [Next ENIGMA II](enigma-ii.md)

Classic gives you a working rotor cipher and a separate encrypted-link workflow. The 3D keys, rotors, and lamps show the mechanical cipher in motion. The link encrypts your sample text in the browser using the configured machine settings and an optional passphrase.

![Classic ENIGMA ZK after encrypting a sample, with mechanical controls and the link on the left, the Enigma rig in the center, and the ZK Inspector on the right](images/classic-walkthrough.jpg)

## Run the mechanical cipher

1. Choose **Classic ZK** in the top rail and **Classic** in the camera bar.
2. Under **Mechanical Key Factor**, set **Wheel 1** to `I`, **Wheel 2** to `II`, and **Wheel 3** to `III`. Set their letters to `A`, `A`, `A`.
3. Start with **Plugboard (0/5 swaps)**. If a cable is connected, remove it using its **×** control. If the top rail shows **Sync**, use it to return the live rotors to the configured start.
4. With the cursor outside the text fields, press and release `A` five times. Watch the lampboard and the bottom rail.

**Expected result.** **STREAM** reads `BDZGO`. **KEY** still shows `I-II-III [A A A]`, while **LIVE ROTORS** ends at `A A F`. Sync the live rotors before repeating the experiment.

![Detailed crop of the Classic control dock showing rotor selectors, plugboard controls, Encrypt and Copy, Replay, and the generated link](images/classic-controls.jpg)

### Try double-stepping and the plugboard

- **Double-stepping.** With rotors `I–II–III` and an empty plugboard, change the starting letters to `ADU`. Sync if needed. Press a letter three times, checking **LIVE ROTORS** after each press. The sequence is `ADU → ADV → AEW → BFX`. The middle rotor steps on the second and third keypresses in succession.
- **Patch a cable.** Choose **Zoom Sockets**, then click any two different unused sockets on the front of the 3D machine. Check that the pair appears under **Plugboard** and the Inspector’s `S:` field changes. Remove the cable, reconnect the same two sockets in reverse order, and compare the canonical text. A pair is a two-way swap, so the app records it in a consistent order. Remove the cable before rerunning the historical vector.
- **Replay a sample.** Enter sample text in **Encrypt** and choose **Replay**. Watch the key, rotor, and lamp sequence, then sync the wheels before doing another hand-typed run.

**Fun fact.** The reflector makes the mechanical cipher reciprocal. Resetting to the same starting settings and typing the ciphertext recovers the letters you started with. With the settings from the first exercise, sync and type `BDZGO` to see `AAAAA`. [Historical engine tests](../../src/enigma/engine.test.ts)

## Make and unlock a sample link

1. Return the configured wheels to `I–II–III`, the starting letters to `AAA`, and the plugboard to zero swaps.
2. Open **ZK Inspector**, choose **Encrypt**, and enter `MEET AT THE WORKBENCH`. The app also has a **Paste .env Demo** button with built-in sample text.
3. Keep the **Optional Passphrase** empty for this sample. Choose **Encrypt & Copy ZK Link**. When the link appears, use its **Copy** button if needed.
4. Open the copied link in a new tab, or choose **Decrypt** and paste it into **Enigma ZK Link or #v1. Hash Fragment**.
5. Match the sender's rotor order, starting letters, and plugboard. Choose **Unlock Secret** and wait for the animation.

**Expected result.** The recovered text is `MEET AT THE WORKBENCH` and **Copy Secret** appears. Repeat with a throwaway passphrase and enter that same passphrase in the receiving tab.

### Read the ZK Inspector

![ZK Inspector close-up showing the canonical rotor settings, PBKDF2, and payload salt, nonce, byte counts, and ciphertext](images/classic-inspector.jpg)

| Inspector field | What it tells you |
| --- | --- |
| **Canonical Mechanical Key** | The exact configured rotor order (`R:`), starting letters (`P:`), and sorted plugboard pairs (`S:`). The live wheels can step during animation while this string stays fixed. |
| **KDF** and **Cipher** | The browser uses PBKDF2-SHA-256 with 250,000 iterations to derive a key, then AES-256-GCM to encrypt the compressed text. |
| **Salt**, **IV / Nonce**, and **Ciphertext + 16B GCM Tag** | The values carried in the versioned `#v1.` fragment. A fresh encryption uses new random salt and IV values. |
| **Plain**, **Deflate**, and **URL Hash** | Original bytes, compressed bytes, and fragment length. Short text can take more bytes after compression. |

Try changing one configured rotor letter in **Decrypt** and choosing **Unlock Secret** again. The Inspector shows the changed `P:` field and authentication fails. Restore the correct letter and recover the same sample. A mismatched passphrase or cable setting can produce the same error.

The historical rotor output drives the lamps. The versioned link contains AES-GCM ciphertext over the compressed original text, including punctuation and case. The app feeds the configured machine string into key derivation and also uses it as authenticated data. Use disposable sample text for these exercises. [Link format and cryptography](../../src/crypto/zk.ts)
