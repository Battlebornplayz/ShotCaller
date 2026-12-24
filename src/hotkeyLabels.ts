import type { HotkeyAction } from '../shared/types';

export const HOTKEY_LABELS: Record<HotkeyAction, { title: string; description: string }> = {
  popup: { title: 'Show / hide overlay', description: 'Toggles the overlay (in popup mode, the only way to open it).' },
  pick1: { title: 'Pick skill 1', description: 'Takes the left skill offer.' },
  pick2: { title: 'Pick skill 2', description: 'Takes the right skill offer.' },
  nextRound: { title: 'Next round', description: 'Moves the round tracker to the next round.' },
  endMatch: { title: 'End match', description: 'Ends the match and opens the recap.' },
  huntList: { title: 'Hunt list', description: 'Shows or hides your pinned achievement hunt list.' },
  fnChest: { title: 'Fortnite: +1 chest', description: 'Adds a chest to this match, for ones you break open (they show no XP popup).' },
  arcCard: { title: 'ARC Raiders: full card', description: 'Opens everything on the gun card, or makes it small again.' },
  arcSay: { title: 'ARC Raiders: say it out loud', description: 'Reads the card for what you’re looking at out loud.' },
  arcRaid: { title: 'ARC Raiders: raid started', description: 'Starts the raid timer from the top, for the reminder to leave.' },
};

/** "Alt+S" → ["Alt", "S"] for keycap rendering. */
export function acceleratorParts(accel: string): string[] {
  return accel ? accel.split('+').map((p) => (p === 'CommandOrControl' || p === 'Control' ? 'Ctrl' : p)) : [];
}
