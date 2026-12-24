import type { GameModule } from '../types';

/**
 * ARC Raiders (Embark Studios). A guide built from sourced research (content/), and an optional screen reader that
 * says what the thing you're looking at is in plain words. ShotCaller never touches the game's memory or process
 * (Easy Anti-Cheat), and never reads its log folder: it has held private Discord data.
 */
export const arcRaiders: GameModule = {
  id: 'arc-raiders',
  name: 'ARC Raiders',
  steamAppId: 1808500,
  exeNames: ['PioneerGame.exe', 'PioneerGame-Win64-Shipping.exe'],
  initials: 'AR',
  color: '#c8662b',
  overlayPanels: [{ id: 'look', title: 'What you’re looking at' }],
  autoOverlay: true,
};
