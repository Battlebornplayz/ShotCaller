import type { ArcEntry, ArcSettings, ArcTerm } from './arcRaiders';

/** One raid: how to play it, when to leave, and what to build up between raids. */

export const ARC_RISKS = ['free', 'cheap', 'good'] as const;
/** How much of your own you're ready to lose. */
export type ArcRisk = (typeof ARC_RISKS)[number];
/** Minutes left when the reminder shows. 0 turns it off. */
export const ARC_LEAVE = [15, 10, 5, 0] as const;

export type ArcApproachId = 'careful' | 'balanced' | 'bold';

export interface ArcApproach {
  id: ArcApproachId;
  name: string;
  bring: string;
  fights: string;
  leave: string;
  /** What choosing it changes. */
  set: Pick<ArcSettings, 'risk' | 'leaveAt'>;
}

const CHEAP_KIT = 'Ferro, Stitcher and a light shield';

/** The same raid played three ways, side by side. ShotCaller's own suggestions, drawn from the guide's tips. */
export function approaches(o: { ceasefire: boolean; freeBanned: boolean; squad: boolean }): ArcApproach[] {
  const together = o.squad ? ' Stay close to your squad.' : '';
  return [
    {
      id: 'careful',
      name: 'Careful',
      bring: o.freeBanned
        ? `Free kits aren’t allowed here. Pick another map, or bring only ${CHEAP_KIT}.`
        : 'A free kit. If you die, you lose nothing of your own.',
      fights: o.ceasefire
        ? `Players can’t hurt you. Walk around the big robots.${together}`
        : `Hide from players and walk around robots.${together}`,
      leave: 'With 10 minutes left, or as soon as your bag is worth it.',
      set: { risk: 'free', leaveAt: 10 },
    },
    {
      id: 'balanced',
      name: 'Balanced',
      bring: `A cheap kit of your own: ${CHEAP_KIT}. Unlike a free kit, it can have a Safe Pocket.`,
      fights: o.ceasefire
        ? `Players can’t hurt you. Shoot small robots, and big ones only from cover.${together}`
        : `Shoot small robots. Fight players only from cover, when you see them first.${together}`,
      leave: 'With 10 minutes left. Finish the building you’re in, then go.',
      set: { risk: 'cheap', leaveAt: 10 },
    },
    {
      id: 'bold',
      name: 'Bold',
      bring: 'Your better guns and a medium shield. Only bring what you can replace.',
      fights: o.ceasefire
        ? `Players can’t hurt you, so go after the big robots.${together}`
        : `Go to the high-loot places and expect to fight players there.${together}`,
      leave: 'With 5 minutes left. Some exits will have closed by then, so know two.',
      set: { risk: 'good', leaveAt: 5 },
    },
  ];
}

/** Most raids are 30 minutes; the guide lists these as longer. */
const LONGER: Record<string, number> = { 'ARC Frigate': 35, 'Hidden Bunker': 40, 'Locked Gate': 40 };
export const raidMinutes = (conditions: string[]): number =>
  Math.max(30, ...conditions.map((c) => LONGER[c] ?? 0));

export interface ArcRaid {
  endsAt: number;
  /** What's in the bag, by what it sells for. */
  bag: number;
}

export interface ArcRaidNow {
  /** "9:58" */
  left: string;
  /** Why to go now, or null while there's no reason to. */
  leave: string | null;
}

/** Null when there's no raid, or its time is up. */
export function raidNow(
  raid: ArcRaid | null,
  settings: Pick<ArcSettings, 'leaveAt' | 'bagWorth'>,
  now: number,
): ArcRaidNow | null {
  if (!raid || raid.endsAt <= now) return null;
  const s = Math.ceil((raid.endsAt - now) / 1000);
  const time = s <= settings.leaveAt * 60;
  const full = settings.bagWorth > 0 && raid.bag >= settings.bagWorth;
  return {
    left: `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`,
    leave: time ? 'Time to head for an exit.' : full ? 'Your bag is worth it. Head for an exit.' : null,
  };
}

// ---------------------------------------------------------------------------------------------
// What to build next

export const ARC_BENCHES = ['workshop-gear-bench', 'workshop-medical-lab', 'workshop-gunsmith'] as const;
export type ArcBench = (typeof ARC_BENCHES)[number];

export interface ArcBuild {
  bench: ArcEntry;
  level: number;
  needs: string;
}

/** Every bench to level 1 before any goes to 2, the player's first choice leading. */
export function nextBuilds(
  entries: ArcEntry[],
  first: ArcBench,
  built: Partial<Record<ArcBench, number>>,
): ArcBuild[] {
  const order = [first, ...ARC_BENCHES.filter((b) => b !== first)];
  return order
    .flatMap((id): ArcBuild[] => {
      const bench = entries.find((e) => e.id === id);
      const level = (built[id] ?? 0) + 1;
      const needs = bench?.facts?.find((f) => f.label === `Level ${level}`)?.value;
      return bench && needs ? [{ bench, level, needs }] : [];
    })
    .sort((a, b) => a.level - b.level);
}

// ---------------------------------------------------------------------------------------------
// Game words, explained where they first come up

/** "ARC" and "Raider" are in every other sentence, and in the game's own name. */
const TOO_COMMON = new Set(['ARC', 'Raider', 'Speranza traders']);

export function termsIn(glossary: ArcTerm[], text: string): ArcTerm[] {
  return glossary
    .filter((g) => !TOO_COMMON.has(g.term))
    .flatMap((g) => {
      const word = g.term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const at = text.search(new RegExp(`\\b${word}(s|es)?\\b`, 'i'));
      return at < 0 ? [] : [{ g, at }];
    })
    .sort((a, b) => a.at - b.at)
    .map((x) => x.g);
}
