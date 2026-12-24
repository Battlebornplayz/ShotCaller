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
  /** Player level it needs. */
  level?: number;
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
}

const entryKey = (e: ArcEntry) => `${e.kind}:${e.name.toLowerCase().replace(/[^a-z0-9]/g, '')}`;

/** Joins the research files into one set. The first file to use an id, or an entry's name, wins. */
export function mergeArcContent(parts: Partial<ArcContent>[]): ArcContent {
  const byId = <T extends { id: string }>(pick: (p: Partial<ArcContent>) => T[] | undefined): T[] => {
    const seen = new Map<string, T>();
    for (const p of parts) for (const x of pick(p) ?? []) if (!seen.has(x.id)) seen.set(x.id, x);
    return [...seen.values()];
  };
  const first = (pick: (p: Partial<ArcContent>) => string | null | undefined) => parts.map(pick).find(Boolean) ?? null;
  return {
    gameVersion: first((p) => p.gameVersion),
    checkedOn: first((p) => p.checkedOn),
    sources: byId((p) => p.sources),
    guides: byId((p) => p.guides),
    tips: byId((p) => p.tips),
    loadouts: byId((p) => p.loadouts),
    entries: [...new Map(byId((p) => p.entries).reverse().map((e) => [entryKey(e), e])).values()].reverse(),
    glossary: parts.flatMap((p) => p.glossary ?? []),
    patches: parts.flatMap((p) => p.patches ?? []).sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '')),
  };
}

/** Mistakes in the content, in plain words. Run by the tests, so a bad import never ships. */
export function checkArcContent(c: ArcContent): string[] {
  const out: string[] = [];
  const ids = new Set(c.sources.map((s) => s.id));
  for (const s of c.sources) if (!/^https:\/\//.test(s.url)) out.push(`source ${s.id}: needs an https link`);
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
  for (const l of c.loadouts) sourced(`loadout ${l.id}`, l.sources);
  for (const g of c.glossary) sourced(`term ${g.term}`, g.sources);
  for (const p of c.patches) sourced(`patch ${p.version}`, p.sources);
  for (const e of c.entries) {
    sourced(`${e.kind} ${e.id}`, e.sources);
    if (!ARC_KINDS[e.kind]) out.push(`${e.id}: unknown kind "${e.kind}"`);
    if (e.kind === 'weapon' && !e.plainType) out.push(`weapon ${e.id}: no plain type`);
    if (e.rank) sourced(`${e.id} rank`, e.rank.sources);
    for (const [k, v] of Object.entries(e.stats ?? {})) if (!Number.isFinite(v)) out.push(`${e.id}: stat "${k}" isn't a number`);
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
  | { type: 'term'; item: ArcTerm; score: number };

/** Every word has to appear somewhere; words in the name count most, then the plain type, then the text. */
export function searchArc(c: ArcContent, query: string, limit = 40): ArcHit[] {
  const words = fold(query).split(/[^a-z0-9]+/).filter(Boolean);
  if (!words.length) return [];
  const score = (name: string, extra: string, body: string): number => {
    const n = fold(name);
    const x = fold(extra);
    const b = fold(body);
    let total = n === words.join(' ') ? 20 : 0;
    for (const w of words) {
      const s = n.split(/[^a-z0-9]+/).includes(w) ? 10 : n.includes(w) ? 6 : x.includes(w) ? 4 : b.includes(w) ? 1 : 0;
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
        [item.summary, ...(item.plainUse ?? []), ...(item.tips ?? []), ...(item.facts ?? []).map((f) => `${f.label} ${f.value}`)].join(' '),
      ),
    })),
    ...c.guides.map((item) => ({
      type: 'guide' as const,
      item,
      score: score(item.title, item.summary, item.steps.map((s) => `${s.title} ${s.text}`).join(' ')),
    })),
    ...c.tips.map((item) => ({ type: 'tip' as const, item, score: score(item.title, ARC_TOPICS[item.topic] ?? '', item.text) })),
    ...c.loadouts.map((item) => ({
      type: 'loadout' as const,
      item,
      score: score(item.name, item.purpose, [...item.items, item.notes ?? ''].join(' ')),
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
  label: string;
  value: number;
  average: number;
  verdict: 'better' | 'average' | 'worse';
}

/** Within this much of the average counts as average. */
const NEAR = 0.1;
/** Fewer weapons than this with a stat is no average worth showing. */
const MIN_WEAPONS = 4;

/** Each of a weapon's numbers against the average of every weapon that has that number. */
export function compareWeapon(entries: ArcEntry[], weapon: ArcEntry): ArcStatCompare[] {
  const weapons = entries.filter((e) => e.kind === 'weapon');
  return Object.entries(weapon.stats ?? {}).flatMap(([label, value]) => {
    const all = weapons.map((w) => w.stats?.[label]).filter((v): v is number => typeof v === 'number');
    if (all.length < MIN_WEAPONS) return [];
    const average = all.reduce((s, v) => s + v, 0) / all.length;
    const diff = average ? (value - average) / Math.abs(average) : 0;
    const verdict = diff > NEAR ? 'better' : diff < -NEAR ? 'worse' : 'average';
    return [{ label, value, average, verdict }] as ArcStatCompare[];
  });
}

const listWords = (w: string[]) => (w.length < 2 ? w.join('') : `${w.slice(0, -1).join(', ')} and ${w[w.length - 1]}`);

/** "Better than most at damage and range. Worse at fire rate." Null when there are no numbers to compare. */
export function compareSentence(stats: ArcStatCompare[]): string | null {
  if (!stats.length) return null;
  const at = (v: ArcStatCompare['verdict']) => stats.filter((s) => s.verdict === v).map((s) => s.label.toLowerCase());
  const better = at('better');
  const worse = at('worse');
  if (!better.length && !worse.length) return 'About average at everything.';
  return [better.length && `Better than average at ${listWords(better)}.`, worse.length && `Worse at ${listWords(worse)}.`]
    .filter(Boolean)
    .join(' ');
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

const tokens = (s: string) => fold(s).split(/[^a-z0-9]+/).filter(Boolean);
const TIERS: Record<string, string> = { i: 'I', l: 'I', '1': 'I', ii: 'II', ll: 'II', il: 'II', li: 'II', '11': 'II', iii: 'III', lll: 'III', '111': 'III', iv: 'IV', lv: 'IV' };

/** One wrong, missing or extra letter: Windows' text reader slips now and then. */
function oneOff(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i);
}
const sameWord = (read: string, name: string) => read === name || (name.length >= 6 && oneOff(read, name));

/**
 * The entry whose name is on screen, nearest to any point in `near` (the mouse, the crosshair). A name only counts
 * on a short line of its own, so a quest text or chat message that mentions a gun doesn't set it off.
 */
export function findOnScreen(lines: ArcScreenLine[], entries: ArcEntry[], near: { x: number; y: number }[]): ArcSighting | null {
  let best: { hit: ArcSighting; distance: number; words: number } | null = null;
  for (const line of lines) {
    const read = tokens(line.text);
    if (!read.length) continue;
    const distance = Math.min(...near.map((p) => Math.hypot(p.x - line.x, p.y - line.y)));
    for (const entry of entries) {
      const name = tokens(entry.name);
      if (!name.length) continue;
      const at = read.findIndex((_, i) => name.every((w, j) => read[i + j] !== undefined && sameWord(read[i + j], w)));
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

export interface ArcSettings {
  /** Read the names of things on screen. Off until the player has seen what the game's rules say. */
  screenReader: boolean;
  /** Save a picture now and then, so the reader can be checked against the real game. Stays on this PC. */
  recorder: boolean;
  /** Your level, typed in: used to flag things you can't use yet. */
  level: number | null;
}

export const DEFAULT_ARC_SETTINGS: ArcSettings = { screenReader: false, recorder: false, level: null };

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
