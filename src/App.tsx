import { useEffect } from 'react';
import { Hud } from './components/Hud';
import { isLetter } from './enigma/engine';
import { EnigmaScene } from './scene/EnigmaScene';
import { useEnigmaInfinityStore } from './store/useEnigmaInfinityStore';
import { useEnigmaIIStore } from './store/useEnigmaIIStore';
import { useEnigmaStore } from './store/useEnigmaStore';
import { useQuantumStore } from './store/useQuantumStore';

export default function App() {
  const initFromUrlHash = useEnigmaStore((s) => s.initFromUrlHash);
  const activeMachine = useEnigmaStore((s) => s.activeMachine);
  const pressClassicKey = useEnigmaStore((s) => s.pressPhysicalKey);
  const pressEnigmaIIKey = useEnigmaIIStore((s) => s.pressPhysicalKey);
  const pressQuantumKey = useQuantumStore((s) => s.pressPhysicalKey);
  const backspaceQuantumPlaintext = useQuantumStore((s) => s.backspaceAesPlaintext);
  const pressInfinityKey = useEnigmaInfinityStore((s) => s.pressPhysicalKey);
  const backspaceInfinityMessage = useEnigmaInfinityStore((s) => s.backspaceMessage);
  const cancelPendingInfinityPatch = useEnigmaInfinityStore((s) => s.cancelPendingPatch);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      useQuantumStore.getState().setReducedMotion(true);
      useEnigmaInfinityStore.getState().setReducedMotion(true);
    }
  }, []);

  useEffect(() => {
    initFromUrlHash(window.location.hash);

    const onHashChange = () => {
      initFromUrlHash(window.location.hash);
    };

    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [initFromUrlHash]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;

      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'Backspace' && activeMachine === 'enigma_q') {
        e.preventDefault();
        backspaceQuantumPlaintext();
        return;
      }
      if (e.key === 'Backspace' && activeMachine === 'enigma_infinity') {
        e.preventDefault();
        backspaceInfinityMessage();
        return;
      }
      if (e.key === 'Escape' && activeMachine === 'enigma_infinity') {
        if (useEnigmaInfinityStore.getState().pendingPatchSocket) {
          e.preventDefault();
          cancelPendingInfinityPatch();
          return;
        }
      }

      const upper = e.key.toUpperCase();
      if (isLetter(upper)) {
        if (activeMachine === 'enigma_ii') {
          pressEnigmaIIKey(upper);
        } else if (activeMachine === 'classic') {
          pressClassicKey(upper);
        } else if (activeMachine === 'enigma_q') {
          pressQuantumKey(upper);
        } else if (activeMachine === 'enigma_infinity') {
          pressInfinityKey(upper);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeMachine,
    pressClassicKey,
    pressEnigmaIIKey,
    pressQuantumKey,
    backspaceQuantumPlaintext,
    pressInfinityKey,
    backspaceInfinityMessage,
    cancelPendingInfinityPatch,
  ]);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#090A0D]">
      <EnigmaScene />
      <Hud />
    </main>
  );
}
