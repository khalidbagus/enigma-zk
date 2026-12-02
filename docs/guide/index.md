# ENIGMA Evolution Workstation User Guide

Turn the rotors of a WWII cipher machine, watch AES reject an altered message, test a simulated quantum channel, and open a signed post-quantum envelope. All four machines share one interactive browser workbench.

[Open the live workstation](https://enigma-zk-2026.web.app/) in a desktop browser with WebGL2. No account is required. Use the sample messages in this guide.

![Family camera view of the workstation, with the machine selector at the top, the control dock on the left, and camera presets along the bottom](images/workstation.jpg)

*Select **Family** in the bottom camera bar to see the bench. Use the top selector to change which machine you operate.*

## Five-minute tour

![Top rail selector with Classic ZK, ENIGMA II, ENIGMA Q, and ENIGMA Infinity](images/generation-selector.jpg)

| Choose in the top rail | Try this | Look for |
| --- | --- | --- |
| [Classic ZK](classic-zk.md) | With the default settings and no cables, click the **Classic** camera preset and press `A` five times. | `BDZGO` in **STREAM** at the bottom. Each keypress advances the live rotors. |
| [ENIGMA II](enigma-ii.md) | In **Cipher & Key**, select **Insert Cartridge**, then **Encrypt**, **Decrypt**, and **Tamper**. Use the prefilled sample or enter `HELLO`. | **VERIFIED** for the original and **REJECTED** for the altered copy. |
| [ENIGMA Q](enigma-q.md) | Open **Q Inspector**, select **AES Bridge**, and choose **1. Establish & Verify QKD Key (2,048 Photons)**. Leave Eve bypassed and noise at 0%. | The **Sifting & QBER** readout and **Key Ready**. After the animation finishes, enter `HELLO` and choose **2. Send**. |
| [ENIGMA ∞](enigma-infinity.md) | Open **∞ Inspector**, select **ML-KEM**, enter `HELLO`, and choose **Run Complete Demo**. | **SIGNATURE: VALID · GCM AUTH: VERIFIED** and the recovered message. |

Use the top **ZK Inspector**, **Q Inspector**, or **∞ Inspector** button to open the corresponding readout. On narrower windows, scroll down inside the control dock to find the Inspector. ENIGMA II’s **Output Telemetry** appears in **Cipher & Key** after encryption.

## Shared controls

| Control | Use |
| --- | --- |
| Top generation selector | Switch the active machine and its controls. |
| Bottom camera presets | Frame the family, the active machine, or a part such as **Rotors**, **Bloch**, **Lattice**, or **Telemetry**. |
| Drag / scroll over the scene | Orbit the camera and zoom. |
| `A–Z` | Operate the active machine's keyboard. Click outside a text field before using machine shortcuts. |
| Click / Shift+click a rotor | Move a rotor forward / backward where supported. |
| Click two sockets | Connect two patch sockets where supported. The socket rules depend on the generation. |
| **Clear View** or backslash (`\`) | Hide the panels for a clearer view of the hardware. Use the same shortcut to bring them back. |
| **?** | Open the controls and shortcuts popover. Press **Esc** to close it. |
| Speaker icon | Mute or restore the mechanical sound effects. |

## If you get stuck

| What you see | What to try |
| --- | --- |
| A blank scene or a WebGL recovery message | Check that WebGL2 and hardware acceleration are available. Use the recovery control if shown, or reload the page. |
| Typing leaves the machine unchanged | Click a camera preset to leave the text field, then press individual letter keys. The app ignores held-key repeats. |
| The panels or Inspector are missing | Press backslash to restore the panels. Click the Inspector button again if needed. Widen the window for the side-by-side desktop layout. |
| **2. Send** is disabled in ENIGMA Q | Wait for the transmission animation to finish, confirm **Key Ready**, and enter a sample message. After an abort, bypass Eve, set noise to **0%**, and rerun Stage 1. |
| Your outputs differ from a picture | Match the setup and compare the result labels. Salt, nonces, ciphertext, fingerprints, and simulated BB84 statistics can vary between runs. |

[Classic ZK](classic-zk.md) · [ENIGMA II](enigma-ii.md) · [ENIGMA Q](enigma-q.md) · [ENIGMA ∞](enigma-infinity.md) · [Project README](../../README.md)
