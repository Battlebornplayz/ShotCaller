import type { ArcRegion } from './arcConditions';
import type { ArcBench, ArcRaid, ArcRisk } from './arcRaid';

/**
 * ARC Raiders guide: the content format, search, weapon comparison and matching text read off the screen. Plain data
 * and pure functions, shared by the main process (screen reader, Ask AI tools) and the renderer (hub, overlay).
 * Every fact points at its sources, so the hub can always say where something came from.
 */

export type ArcTopic =
  | 'getting-started'
  | 'looting'
  | 'extraction'
  | 'combat'
  | 'arc-enemies'
  | 'pvp'
  | 'stealth'
  | 'crafting'
  | 'skills'
  | 'quests'
  | 'economy'
  | 'maps'
  | 'squad'
  | 'solo'
  | 'settings';

export const ARC_TOPICS: Record<ArcTopic, string> = {
  'getting-started': 'Getting started',
  looting: 'Looting',
  extraction: 'Extraction',
  combat: 'Combat',
  'arc-enemies': 'Fighting ARC',
  pvp: 'Other players',
  stealth: 'Stealth',
  crafting: 'Crafting',
  skills: 'Skills',
  quests: 'Quests',
  economy: 'Money',
  maps: 'Maps',
  squad: 'Squads',
  solo: 'Solo',
  settings: 'Settings',
};

export type ArcKind =
  | 'weapon'
  | 'enemy'
  | 'map'
  | 'item'
  | 'gadget'
  | 'shield'
  | 'augment'
  | 'skill'
  | 'quest'
  | 'trader'
  | 'workshop'
  | 'event';

export const ARC_KINDS: Record<ArcKind, string> = {
  weapon: 'Weapons',
  enemy: 'Enemies',
  map: 'Maps',
  item: 'Items',
  gadget: 'Gadgets',
  shield: 'Shields',
  augment: 'Augments',
  skill: 'Skills',
  quest: 'Quests',
  trader: 'Traders',
  workshop: 'Workshop',
  event: 'Events',
};

export type ArcLevel = 'beginner' | 'advanced';
/** Confirmed by several sources, only one source, or sources that disagree. */
export type ArcChecked = 'confirmed' | 'single-source' | 'disputed';

/** What the fact-check found: these replace the researcher's own label. */
export type ArcVerdictKind = ArcChecked | 'unverified' | 'outdated' | 'wrong';

export interface ArcVerdict {
  /** The tip, guide, question, loadout or entry it's about. */
  id: string;
  /** One fact label, stat name, "summary" or "plainUse"; null for the whole thing. */
  field: string | null;
  verdict: ArcVerdictKind;
  note?: string | null;
  sources?: { title: string; url: string; date?: string | null }[];
}

export interface ArcQuestion {
  id: string;
  topic: ArcTopic;
  question: string;
  answer: string;
  sources: string[];
  checked?: ArcChecked;
}

/** What opens at a player level. */
export interface ArcUnlock {
  level: number;
  what: string;
  sources: string[];
}

/** Something a trader sells, and the player level it opens at (0: from the start). */
export interface ArcShopItem {
  trader: string;
  level: number;
  /** With its tier, as the shop writes it: "Osprey I". */
  item: string;
}

export interface ArcSource {
  id: string;
  title: string;
  url: string;
  kind: 'official' | 'wiki' | 'video' | 'article' | 'community';
  author?: string | null;
  date?: string | null;
}

export interface ArcTip {
  id: string;
  topic: ArcTopic;
  level: ArcLevel;
  title: string;
  text: string;
  sources: string[];
  /** Where in a video source it's said, in seconds, by source id. */
  times?: Record<string, number>;
  checked?: ArcChecked;
}

export interface ArcGuide {
  id: string;
  title: string;
  level: ArcLevel;
  summary: string;
  steps: { title: string; text: string }[];
  sources: string[];
}

export interface ArcLoadout {
  id: string;
  name: string;
  purpose: string;
  items: string[];
  notes?: string;
  sources: string[];
}

export interface ArcEntry {
  id: string;
  kind: ArcKind;
  /** Exactly what the game shows, without the tier numeral. */
  name: string;
  /** What you'd call it in everyday words: "Assault rifle", "Healing item". */
  plainType?: string;
  /** One to three short sentences on when to use it. */
  plainUse?: string[];
  group?: string | null;
  rarity?: string | null;
  summary: string;
  facts?: { label: string; value: string }[];
  /** Weapons: the game's own numbers at tier I, bigger is better. */
  stats?: Record<string, number>;
  /** A dated community tier list's verdict. */
  rank?: { tier: string; sources: string[] };
  tips?: string[];
  sources: string[];
}

export interface ArcTerm {
  term: string;
  meaning: string;
  sources: string[];
}

export interface ArcPatch {
  version: string;
  date: string | null;
  title?: string;
  changes: string[];
  sources: string[];
}

export interface ArcContent {
  gameVersion: string | null;
  checkedOn: string | null;
  sources: ArcSource[];
  guides: ArcGuide[];
  tips: ArcTip[];
  loadouts: ArcLoadout[];
  glossary: ArcTerm[];
  entries: ArcEntry[];
  patches: ArcPatch[];
  faq: ArcQuestion[];
  unlocks: ArcUnlock[];
}

const entryKey = (e: ArcEntry) => `${e.kind}:${e.name.toLowerCase().replace(/[^a-z0-9]/g, '')}`;

/** Every entry, minus the ones an earlier file already described. One file may use a name twice (rarities). */
function mergeEntries(parts: Partial<ArcContent>[]): ArcEntry[] {
  const taken = new Set<string>();
  return parts.flatMap((p) => {
    const fresh = (p.entries ?? []).filter((e) => !taken.has(entryKey(e)));
    for (const e of fresh) taken.add(entryKey(e));
    return fresh;
  });
}

/** Joins the research files into one set. The first file to use an id, or an entry's name, wins. */
export function mergeArcContent(parts: Partial<ArcContent>[]): ArcContent {
  const byId = <T extends { id: string }>(pick: (p: Partial<ArcContent>) => T[] | undefined): T[] => {
    const seen = new Map<string, T>();
    for (const p of parts) for (const x of pick(p) ?? []) if (!seen.has(x.id)) seen.set(x.id, x);
    return [...seen.values()];
  };
  const first = (pick: (p: Partial<ArcContent>) => string | null | undefined) =>
    parts.map(pick).find(Boolean) ?? null;
  return {
    gameVersion: first((p) => p.gameVersion),
    checkedOn: first((p) => p.checkedOn),
    sources: byId((p) => p.sources),
    guides: byId((p) => p.guides),
    tips: byId((p) => p.tips),
    loadouts: byId((p) => p.loadouts),
    entries: mergeEntries(parts),
    faq: byId((p) => p.faq),
    unlocks: parts.flatMap((p) => p.unlocks ?? []).sort((a, b) => a.level - b.level),
    glossary: parts.flatMap((p) => p.glossary ?? []),
    patches: parts.flatMap((p) => p.patches ?? []).sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '')),
  };
}

/** Unlocks have no id in the research, so verdicts go by what they say. */
export const unlockId = (u: ArcUnlock) => `unlock:${u.what}`;

/**
 * Drops everything the fact-check found wrong or out of date: whole tips and entries, or single facts and numbers.
 * Better a gap than a mistake.
 */
export function applyVerdicts(c: ArcContent, verdicts: ArcVerdict[]): ArcContent {
  const bad = verdicts.filter((v) => v.verdict === 'wrong' || v.verdict === 'outdated');
  const gone = new Set(bad.filter((v) => v.field === null).map((v) => v.id));
  const badFields = new Map<string, Set<string>>();
  for (const v of bad)
    if (v.field !== null) badFields.set(v.id, (badFields.get(v.id) ?? new Set()).add(v.field));
  const keep = <T extends { id: string }>(list: T[]) => list.filter((x) => !gone.has(x.id));
  return {
    ...c,
    guides: keep(c.guides),
    tips: keep(c.tips),
    loadouts: keep(c.loadouts),
    faq: keep(c.faq),
    unlocks: c.unlocks.filter((u) => !gone.has(unlockId(u))),
    entries: keep(c.entries).map((e) => {
      const drop = badFields.get(e.id);
      if (!drop) return e;
      return {
        ...e,
        summary: drop.has('summary') ? '' : e.summary,
        plainUse: drop.has('plainUse') ? undefined : e.plainUse,
        tips: drop.has('tips') ? undefined : e.tips,
        rank: drop.has('rank') ? undefined : e.rank,
        facts: e.facts?.filter((f) => !drop.has(f.label)),
        stats: e.stats && Object.fromEntries(Object.entries(e.stats).filter(([k]) => !drop.has(k))),
      };
    }),
  };
}

export type ArcStatus = ArcChecked | 'partly' | 'unverified' | 'unchecked';

const settled = (v: ArcVerdict | undefined): ArcStatus | null =>
  v && v.verdict !== 'wrong' && v.verdict !== 'outdated' ? v.verdict : null;

/** How sure the guide is of one fact, by its label. */
export const fieldStatus = (verdicts: ArcVerdict[], field: string): ArcStatus =>
  settled(verdicts.find((v) => v.field === field)) ?? 'unchecked';

/** False for facts that are our own advice, or that already say the sources disagree. */
export const checkable = (label: string) =>
  !['Keep or recycle', 'Why'].includes(label) && !/sources disagree/i.test(label);

/** What an entry shows that can be checked. */
export const entryFields = (e: ArcEntry): string[] => [
  ...(e.summary ? ['summary'] : []),
  ...(e.plainUse?.length ? ['plainUse'] : []),
  ...(e.tips?.length ? ['tips'] : []),
  ...(e.facts ?? []).map((f) => f.label).filter(checkable),
  ...Object.keys(e.stats ?? {}),
];

/**
 * How sure the guide is of a whole tip or entry, from the verdicts about it. Only the fact-check can call something
 * confirmed; the researcher's own warnings still show before it has been checked. An entry checked fact by fact is
 * confirmed once every one of its `fields` is.
 */
export function arcStatus(verdicts: ArcVerdict[], own?: ArcChecked, fields: string[] = []): ArcStatus {
  const whole = settled(verdicts.find((v) => v.field === null));
  if (whole) return whole;
  const each = fields.map((f) => fieldStatus(verdicts, f));
  if (each.length && each.every((s) => s === each[0])) return each[0];
  if (each.includes('confirmed')) return 'partly';
  if (each.some((s) => s !== 'unchecked')) return each.find((s) => s !== 'unchecked')!;
  return own && own !== 'confirmed' ? own : 'unchecked';
}

/** Mistakes in the content, in plain words. Run by the tests, so a bad import never ships. */
export function checkArcContent(c: ArcContent): string[] {
  const out: string[] = [];
  const ids = new Set(c.sources.map((s) => s.id));
  for (const s of c.sources) if (!/^https:\/\//.test(s.url)) out.push(`source ${s.id}: needs an https link`);
  const entryIds = new Set<string>();
  for (const e of c.entries) {
    if (entryIds.has(e.id)) out.push(`${e.id}: id used twice`);
    entryIds.add(e.id);
  }
  const sourced = (where: string, list: string[] | undefined) => {
    if (!list?.length) out.push(`${where}: no source`);
    for (const id of list ?? []) if (!ids.has(id)) out.push(`${where}: unknown source "${id}"`);
  };
  for (const g of c.guides) {
    sourced(`guide ${g.id}`, g.sources);
    if (!g.steps.length) out.push(`guide ${g.id}: no steps`);
  }
  for (const t of c.tips) {
    sourced(`tip ${t.id}`, t.sources);
    if (!ARC_TOPICS[t.topic]) out.push(`tip ${t.id}: unknown topic "${t.topic}"`);
  }
  for (const q of c.faq) {
    sourced(`question ${q.id}`, q.sources);
    if (!ARC_TOPICS[q.topic]) out.push(`question ${q.id}: unknown topic "${q.topic}"`);
  }
  for (const u of c.unlocks) sourced(`unlock at level ${u.level}`, u.sources);
  for (const l of c.loadouts) sourced(`loadout ${l.id}`, l.sources);
  for (const g of c.glossary) sourced(`term ${g.term}`, g.sources);
  for (const p of c.patches) sourced(`patch ${p.version}`, p.sources);
  for (const e of c.entries) {
    sourced(`${e.kind} ${e.id}`, e.sources);
    if (!ARC_KINDS[e.kind]) out.push(`${e.id}: unknown kind "${e.kind}"`);
    if (e.kind === 'weapon' && !e.plainType) out.push(`weapon ${e.id}: no plain type`);
    if (e.rank) sourced(`${e.id} rank`, e.rank.sources);
    for (const [k, v] of Object.entries(e.stats ?? {}))
      if (!Number.isFinite(v)) out.push(`${e.id}: stat "${k}" isn't a number`);
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Search

const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '');

export type ArcHit =
  | { type: 'entry'; item: ArcEntry; score: number }
  | { type: 'guide'; item: ArcGuide; score: number }
  | { type: 'tip'; item: ArcTip; score: number }
  | { type: 'loadout'; item: ArcLoadout; score: number }
  | { type: 'question'; item: ArcQuestion; score: number }
  | { type: 'term'; item: ArcTerm; score: number };

/** Every word has to appear somewhere; words in the name count most, then the plain type, then the text. */
export function searchArc(c: ArcContent, query: string, limit = 40): ArcHit[] {
  const words = fold(query)
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
  if (!words.length) return [];
  const score = (name: string, extra: string, body: string): number => {
    const n = fold(name);
    const x = fold(extra);
    const b = fold(body);
    let total = n === words.join(' ') ? 20 : 0;
    for (const w of words) {
      const names = n.split(/[^a-z0-9]+/);
      const s = names.includes(w)
        ? 10
        : names.some((x) => x.startsWith(w))
          ? 8
          : n.includes(w)
            ? 6
            : x.includes(w)
              ? 4
              : b.includes(w)
                ? 1
                : 0;
      if (!s) return 0;
      total += s;
    }
    return total;
  };
  const hits: ArcHit[] = [
    ...c.entries.map((item) => ({
      type: 'entry' as const,
      item,
      score: score(
        item.name,
        [item.plainType, item.group, ARC_KINDS[item.kind]].join(' '),
        [
          item.summary,
          ...(item.plainUse ?? []),
          ...(item.tips ?? []),
          ...(item.facts ?? []).map((f) => `${f.label} ${f.value}`),
        ].join(' '),
      ),
    })),
    ...c.guides.map((item) => ({
      type: 'guide' as const,
      item,
      score: score(item.title, item.summary, item.steps.map((s) => `${s.title} ${s.text}`).join(' ')),
    })),
    ...c.tips.map((item) => ({
      type: 'tip' as const,
      item,
      score: score(item.title, ARC_TOPICS[item.topic] ?? '', item.text),
    })),
    ...c.loadouts.map((item) => ({
      type: 'loadout' as const,
      item,
      score: score(item.name, item.purpose, [...item.items, item.notes ?? ''].join(' ')),
    })),
    ...c.faq.map((item) => ({
      type: 'question' as const,
      item,
      score: score(item.question, ARC_TOPICS[item.topic] ?? '', item.answer),
    })),
    ...c.glossary.map((item) => ({ type: 'term' as const, item, score: score(item.term, '', item.meaning) })),
  ];
  return hits
    .filter((h) => h.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

// ---------------------------------------------------------------------------------------------
// How good is this gun

export interface ArcStatCompare {
  /** Plain words: "damage per second". */
  label: string;
  value: number;
  average: number;
  /** How far better than average, as a share of it (negative: worse), whichever way round the number runs. */
  gain: number;
  verdict: 'better' | 'average' | 'worse';
}

/**
 * What gets compared. Damage per shot is left out: every fast gun would look bad. So are the game's stability,
 * agility and fire-rate numbers, which the sources only have for some guns.
 */
const COMPARED: {
  label: string;
  of: (s: Record<string, number>) => number | undefined;
  lowerIsBetter?: boolean;
}[] = [
  {
    label: 'damage per second',
    of: (s) =>
      s['Damage'] && s['Rounds per minute'] ? (s['Damage'] * s['Rounds per minute']) / 60 : undefined,
  },
  { label: 'range', of: (s) => s['Range'] },
  { label: 'hurting armored robots', of: (s) => s['ARC armor multiplier'] },
  { label: 'reload time', of: (s) => s['Reload seconds'], lowerIsBetter: true },
  { label: 'staying quiet', of: (s) => s['Stealth'] },
];

/** Within this much of the average counts as average. */
const NEAR = 0.1;
/** Fewer weapons than this with a number is no average worth showing. */
const MIN_WEAPONS = 4;

/** A weapon's numbers against the average of the weapons in `entries` that have them, all at tier I. */
export function compareWeapon(entries: ArcEntry[], weapon: ArcEntry, min = MIN_WEAPONS): ArcStatCompare[] {
  if (weapon.kind !== 'weapon') return [];
  const weapons = entries.filter((e) => e.kind === 'weapon');
  return COMPARED.flatMap(({ label, of, lowerIsBetter }): ArcStatCompare[] => {
    const value = of(weapon.stats ?? {});
    const all = weapons.map((w) => of(w.stats ?? {})).filter((v): v is number => v !== undefined);
    if (value === undefined || all.length < min) return [];
    const average = all.reduce((sum, v) => sum + v, 0) / all.length;
    const gain = average ? ((value - average) / average) * (lowerIsBetter ? -1 : 1) : 0;
    return [
      { label, value, average, gain, verdict: gain > NEAR ? 'better' : gain < -NEAR ? 'worse' : 'average' },
    ];
  });
}

/** The two biggest gaps each way, in plain words. */
export function compareHighlights(stats: ArcStatCompare[]): { better: string[]; worse: string[] } {
  const top = (v: ArcStatCompare['verdict']) =>
    stats
      .filter((s) => s.verdict === v)
      .sort((a, b) => Math.abs(b.gain) - Math.abs(a.gain))
      .slice(0, 2)
      .map((s) => s.label);
  return { better: top('better'), worse: top('worse') };
}

/** "Better than average: range and reload time. Worse than average: damage per second." */
export function compareSentence(stats: ArcStatCompare[], than = 'average'): string | null {
  if (!stats.length) return null;
  const { better, worse } = compareHighlights(stats);
  if (!better.length && !worse.length)
    return than === 'average' ? 'About average at everything.' : `About the same as ${than}.`;
  return [
    better.length && `Better than ${than}: ${better.join(' and ')}.`,
    worse.length && `Worse than ${than}: ${worse.join(' and ')}.`,
  ]
    .filter(Boolean)
    .join(' ');
}

export interface ArcComparison {
  key: ArcCompareTo;
  /** "your Kettle", to go after "better than". */
  than: string;
  stats: ArcStatCompare[];
}

/** A gun against each thing the player chose: every gun, its own type, the top of the tier list, or their own gun. */
export function compareAll(
  entries: ArcEntry[],
  weapon: ArcEntry,
  settings: Pick<ArcSettings, 'compare' | 'myGun'>,
): ArcComparison[] {
  const guns = entries.filter((e) => e.kind === 'weapon');
  const mine = guns.find((e) => e.id === settings.myGun);
  const pools: Record<ArcCompareTo, { than: string; pool: ArcEntry[]; min: number }> = {
    average: { than: 'average', pool: guns, min: MIN_WEAPONS },
    // Types have as few as two guns, so two others are enough. "Special" guns have nothing in common.
    type: {
      than: 'other guns of its type',
      pool:
        weapon.group === 'Special' ? [] : guns.filter((g) => g.id !== weapon.id && g.group === weapon.group),
      min: 2,
    },
    top: {
      than: 'the top-ranked guns',
      pool: guns.filter((g) => g.rank?.tier.toUpperCase() === 'S'),
      min: MIN_WEAPONS,
    },
    mine: { than: `your ${mine?.name}`, pool: mine && mine.id !== weapon.id ? [mine] : [], min: 1 },
  };
  return ARC_COMPARE.filter((k) => settings.compare.includes(k)).flatMap((key) => {
    const { than, pool, min } = pools[key];
    const stats = compareWeapon(pool, weapon, min);
    return stats.length ? [{ key, than, stats }] : [];
  });
}

const RANK_WORDS: Record<string, string> = {
  S: 'One of the best guns',
  A: 'A very good gun',
  B: 'A decent gun',
  C: 'A below-average gun',
  D: 'A weak gun',
};
/** The community tier list's letter in plain words. */
export const rankWords = (e: ArcEntry): string | null =>
  e.rank ? (RANK_WORDS[e.rank.tier.toUpperCase()] ?? null) : null;

/** Where a trader sells this, lowest level first. "Osprey I" in the shop is the guide's "Osprey". */
export function shopFor(shop: ArcShopItem[], e: Pick<ArcEntry, 'name'>): ArcShopItem[] {
  const name = e.name.toLowerCase();
  return shop
    .filter((s) => {
      const item = s.item.toLowerCase();
      return item === name || item.replace(/ (i|ii|iii|iv|v)$/, '') === name;
    })
    .sort((a, b) => a.level - b.level);
}

/** What the player's level has opened so far, and the next level that opens something. */
export function unlocksAt(unlocks: ArcUnlock[], level: number): { open: ArcUnlock[]; next: ArcUnlock[] } {
  const later = unlocks.filter((u) => u.level > level);
  const nextLevel = Math.min(...later.map((u) => u.level));
  return { open: unlocks.filter((u) => u.level <= level), next: later.filter((u) => u.level === nextLevel) };
}

// ---------------------------------------------------------------------------------------------
// Matching text read off the screen

export interface ArcScreenLine {
  text: string;
  /** Middle of the line, in the same units as the points in `near`. */
  x: number;
  y: number;
}

export interface ArcSighting {
  entry: ArcEntry;
  /** "II" when the tier numeral was next to the name. */
  tier: string | null;
  line: string;
}

const tokens = (s: string) =>
  fold(s)
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
const TIERS: Record<string, string> = {
  i: 'I',
  l: 'I',
  '1': 'I',
  ii: 'II',
  ll: 'II',
  il: 'II',
  li: 'II',
  '11': 'II',
  iii: 'III',
  lll: 'III',
  '111': 'III',
  iv: 'IV',
  lv: 'IV',
};

/** One wrong, missing or extra letter: Windows' text reader slips now and then. */
function oneOff(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i);
}
const sameWord = (read: string, name: string) => read === name || (name.length >= 6 && oneOff(read, name));

/** Things you can look at. Skills, traders and quests share everyday words with the menus. */
const ON_SCREEN = new Set<ArcKind>(['weapon', 'item', 'gadget', 'shield', 'augment', 'enemy']);

/**
 * The entry whose name is on screen, nearest to any point in `near` (the mouse, the crosshair). A name only counts
 * on a short line of its own, so a quest text or chat message that mentions a gun doesn't set it off.
 */
export function findOnScreen(
  lines: ArcScreenLine[],
  entries: ArcEntry[],
  near: { x: number; y: number }[],
): ArcSighting | null {
  const things = entries.filter((e) => ON_SCREEN.has(e.kind));
  let best: { hit: ArcSighting; distance: number; words: number } | null = null;
  for (const line of lines) {
    const read = tokens(line.text);
    if (!read.length) continue;
    const distance = Math.min(...near.map((p) => Math.hypot(p.x - line.x, p.y - line.y)));
    for (const entry of things) {
      const name = tokens(entry.name);
      if (!name.length) continue;
      const at = read.findIndex((_, i) =>
        name.every((w, j) => read[i + j] !== undefined && sameWord(read[i + j], w)),
      );
      if (at < 0) continue;
      const tier = TIERS[read[at + name.length] ?? ''] ?? null;
      const extra = read.length - name.length - (tier ? 1 : 0);
      if (extra > (entry.kind === 'weapon' ? 3 : 1)) continue;
      // On one line the longer name wins ("Light Shield" over "Shield").
      if (!best || distance < best.distance || (distance === best.distance && name.length > best.words))
        best = { hit: { entry, tier, line: line.text }, distance, words: name.length };
    }
  }
  return best?.hit ?? null;
}

// ---------------------------------------------------------------------------------------------
// Settings and live state

export const ARC_COMPARE = ['average', 'type', 'top', 'mine'] as const;
export type ArcCompareTo = (typeof ARC_COMPARE)[number];
/** The short answers at the top of the card. */
export const ARC_TOP_LINES = ['score', 'players', 'robots', 'range', 'sells', 'take'] as const;
export type ArcTopLine = (typeof ARC_TOP_LINES)[number];
/** What opens under them. */
export const ARC_CARD_PARTS = ['sentence', 'bars', 'use', 'shop'] as const;
export type ArcCardPart = (typeof ARC_CARD_PARTS)[number];

export const ARC_GUN_TYPES = [
  'Submachine gun',
  'Assault Rifle',
  'Battle Rifle',
  'Shotgun',
  'Pistol',
  'Hand Cannon',
  'Light machine gun',
  'Sniper Rifle',
  'Special',
] as const;
export type ArcGunType = (typeof ARC_GUN_TYPES)[number];

export const ARC_CORNERS = ['top-left', 'top-right', 'bottom-left', 'bottom-right'] as const;
export type ArcCorner = (typeof ARC_CORNERS)[number];

export interface ArcSettings {
  /** How the gun card looks: sunset colors with one per gun type, or ShotCaller's own look. */
  look: 'sunset' | 'plain';
  /** Your own colors for gun types ("#ffe14d"); the rest use ours. */
  typeColors: Partial<Record<ArcGunType, string>>;
  /** What's biggest on the card: the gun's name ("Kettle") or its type ("Assault rifle"). */
  big: 'name' | 'type';
  /** Start small and open with a key, or show everything right away. */
  cardSize: 'small' | 'full';
  /** Where the card sits until you drag it. */
  corner: ArcCorner;
  top: ArcTopLine[];
  parts: ArcCardPart[];
  compare: ArcCompareTo[];
  /** The gun you use, by its id, to compare others with. */
  myGun: string | null;
  /** Server region, for the live map conditions. Nothing is looked up online until it's picked. */
  region: ArcRegion | null;
  /** The map you're going to, by its id: the second-monitor page follows it. */
  map: string | null;
  /** What this trip is for, and with whom. Changes what the card and the second-monitor page put first. */
  trip: 'loot' | 'fight';
  squad: boolean;
  /** The page on your other screen while the game runs, and which screen (null: the first that isn't the main one). */
  monitor: { on: boolean; displayId: number | null };
  /** Say the card out loud when you press the key. */
  voice: boolean;
  /** Show careful, balanced and bold side by side, or only the one that matches your settings. */
  approaches: 'all' | 'mine';
  /** What you're ready to lose in a raid. */
  risk: ArcRisk;
  /** Minutes left when it says to leave (0: never), and the Coins your bag has to be worth (0: never). */
  leaveAt: number;
  bagWorth: number;
  /** The raid you're in, when you've started its timer. */
  raid: ArcRaid | null;
  /** Which bench to build up first, and the levels you have. */
  buildFirst: ArcBench;
  built: Partial<Record<ArcBench, number>>;
  /** Explain game words where they first come up. */
  explainTerms: boolean;
  /** Raids you got out of alive, counted by you. */
  escapes: number;
  /** The first-run choices have been made. */
  setupDone: boolean;
  /** Read the names of things on screen. Off until the player has seen what the game's rules say. */
  screenReader: boolean;
  /** Save a picture now and then, so the reader can be checked against the real game. Stays on this PC. */
  recorder: boolean;
  /** Your level, typed in: used to show what traders sell you and what opens next. */
  level: number | null;
}

export const DEFAULT_ARC_SETTINGS: ArcSettings = {
  look: 'sunset',
  typeColors: {},
  big: 'name',
  cardSize: 'small',
  corner: 'top-left',
  top: [...ARC_TOP_LINES],
  parts: [...ARC_CARD_PARTS],
  compare: [...ARC_COMPARE],
  myGun: null,
  region: null,
  map: null,
  trip: 'loot',
  squad: false,
  monitor: { on: true, displayId: null },
  voice: true,
  approaches: 'all',
  risk: 'free',
  leaveAt: 10,
  bagWorth: 10_000,
  raid: null,
  buildFirst: 'workshop-gear-bench',
  built: {},
  explainTerms: true,
  escapes: 0,
  setupDone: false,
  screenReader: false,
  recorder: false,
  level: null,
};

/** Ready-made setups to start from. Everything in them can be changed after. */
export const ARC_PRESETS: { id: string; name: string; about: string; set: Partial<ArcSettings> }[] = [
  {
    id: 'new',
    name: 'New to the game',
    about: 'A small card with all six answers',
    set: {
      cardSize: 'small',
      top: [...ARC_TOP_LINES],
      parts: [...ARC_CARD_PARTS],
      compare: [...ARC_COMPARE],
      trip: 'loot',
    },
  },
  {
    id: 'loot',
    name: 'Here for the loot',
    about: 'What to take and what it sells for',
    set: {
      cardSize: 'small',
      top: ['take', 'sells', 'score', 'robots'],
      parts: ['use', 'shop'],
      compare: ['mine', 'average'],
      trip: 'loot',
    },
  },
  {
    id: 'fight',
    name: 'Here to fight',
    about: 'How it does against players, and how close to get',
    set: {
      cardSize: 'small',
      top: ['score', 'players', 'range', 'take'],
      parts: ['sentence', 'bars', 'use'],
      compare: ['mine', 'type', 'top'],
      trip: 'fight',
    },
  },
  {
    id: 'all',
    name: 'Everything, always',
    about: 'The full card right away',
    set: { cardSize: 'full', top: [...ARC_TOP_LINES], parts: [...ARC_CARD_PARTS], compare: [...ARC_COMPARE] },
  },
];

export type ArcReaderMode = 'off' | 'no-game' | 'not-front' | 'watching' | 'no-text';

export interface ArcLiveState {
  mode: ArcReaderMode;
  /** What you're looking at now, or looked at last. */
  seen: { id: string; tier: string | null; line: string; at: number } | null;
  /** The last lines read, for checking the reader. */
  lines: string[];
  /** How long the last read took, in ms. */
  readMs: number | null;
  shots: number;
}

export const EMPTY_ARC_LIVE: ArcLiveState = { mode: 'off', seen: null, lines: [], readMs: null, shots: 0 };
