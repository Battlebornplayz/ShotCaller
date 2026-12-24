import { useEffect, useRef } from 'react';
import type { HotkeyAction } from '../shared/types';

/** Runs `fn` for every hotkey action sent to the overlay. */
export function useOverlayActions(fn: (action: HotkeyAction) => void): void {
  const ref = useRef(fn);
  useEffect(() => {
    ref.current = fn;
  });
  useEffect(() => window.shotcaller.onOverlayAction((e) => ref.current(e.action)), []);
}
