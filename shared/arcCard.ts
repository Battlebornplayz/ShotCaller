import type { ArcEntry, ArcSettings, ArcTopLine } from './arcRaiders';

/** What the gun card says at the top: one score from the gun's own numbers, and short answers in plain words. */

/** How many hits a knock takes, against a light shield. Comes from the hits-to-knock table. */
export type HitsToKnock = (gun: ArcEntry) => number | null;

const guns = (entries: ArcEntry[]) => entries.filter((e) => e.kind === 'weapon');
const fact = (e: ArcEntry, label: string) => e.facts?.find((f) => f.label === label)?.value ?? null;

/** Seconds from the first hit to the knock, every shot landing, reloads included. */
export function knockSeconds(gun: ArcEntry, hits: number | null): number | null {
  const rpm = gun.stats?.['Rounds per minute'];
  if (!hits || !rpm) return null;
  const magazine = gun.stats?.['Magazine'] ?? Infinity;
  const reloads = Math.floor((hits - 1) / magazine);
  const reload = gun.stats?.['Reload seconds'];
  // A one-shot gun's fire rate already has its reload in it.
  if (magazine > 1 && reloads && reload === undefined) return null;
  return ((hits - 1) * 60) / rpm + (magazine > 1 && reload !== undefined ? reloads * reload : 0);
}

/** 0 to 10: how many of the others it beats. Ties count half. */
function placed(value: number, others: number[], lowerIsBetter = false): number {
  if (!others.length) return 5;
  const beaten = others.reduce((n, o) => n + (o === value ? 0.5 : value > o !== lowerIsBetter ? 1 : 0), 0);
  return (beaten / others.length) * 10;
}

export interface ArcScore {
  /** All 0 to 10. Null when the guide lacks the numbers for it. */
  players: number | null;
  robots: number | null;
  range: number | null;
  /** The three together, players counting double. Only when all three are known. */
  total: number | null;
}

/** One score per gun, from its real numbers and nobody's opinion. All guns at tier I. */
export function gunScore(entries: ArcEntry[], gun: ArcEntry, hits: HitsToKnock): ArcScore | null {
  if (gun.kind !== 'weapon') return null;
  const score = (of: (g: ArcEntry) => number | null | undefined, lowerIsBetter = false) => {
    const value = of(gun);
    if (value === null || value === undefined) return null;
    const others = guns(entries)
      .filter((g) => g.id !== gun.id)
      .map(of)
      .filter((v): v is number => typeof v === 'number');
    return placed(value, others, lowerIsBetter);
  };
  const players = score((g) => knockSeconds(g, hits(g)), true);
  const robots = score((g) => g.stats?.['ARC armor multiplier']);
  const range = score((g) => g.stats?.['Range']);
  const total =
    players === null || robots === null || range === null
      ? null
      : Math.round(((players * 2 + robots + range) / 4) * 10) / 10;
  return { players, robots, range, total };
}

const strength = (n: number) =>
  n >= 7.5 ? 'Great' : n >= 5.5 ? 'Good' : n >= 4 ? 'Okay' : n >= 2 ? 'Weak' : 'Bad';

const distance = (range: number) =>
  range < 30 ? 'Right up close' : range < 45 ? 'Close' : range < 60 ? 'Middle distance' : 'Far away is fine';

export interface ArcAnswer {
  key: ArcTopLine;
  label: string;
  text: string;
  tone: 'good' | 'bad' | 'plain';
}

const tone = (n: number): ArcAnswer['tone'] => (n >= 5.5 ? 'good' : n < 4 ? 'bad' : 'plain');
const coins = (value: string) =>
  /^\d+$/.test(value) ? `${Number(value).toLocaleString('en-US')} Coins` : value;

/** Whether to pick it up: against the gun you use if you've said which, or else against the middle of the pack. */
function takeGun(gun: ArcEntry, total: number | null, mine: ArcEntry | null, mineTotal: number | null) {
  if (mine && mine.id === gun.id) return ['It’s the gun you use', 'plain'] as const;
  if (total === null)
    return (gun.stats?.['ARC armor multiplier'] ?? 0) >= 2
      ? (['Take it for big robots', 'plain'] as const)
      : null;
  if (mine && mineTotal !== null) {
    if (total >= mineTotal + 0.5) return [`Take it, it beats your ${mine.name}`, 'good'] as const;
    if (total <= mineTotal - 0.5) return [`Leave it, your ${mine.name} is better`, 'bad'] as const;
    return [`About as good as your ${mine.name}`, 'plain'] as const;
  }
  return total >= 5
    ? (['Take it', 'good'] as const)
    : (['Take it if you have nothing better', 'plain'] as const);
}

/** "3.7 out of 10, worse than most, but good for a Common gun". */
function scoreWords(entries: ArcEntry[], gun: ArcEntry, total: number, hits: HitsToKnock): string {
  const words = total >= 5.5 ? 'better than most' : total < 4 ? 'worse than most' : 'about average';
  const same = guns(entries)
    .filter((g) => g.id !== gun.id && g.rarity && g.rarity === gun.rarity)
    .map((g) => gunScore(entries, g, hits)?.total)
    .filter((t): t is number => typeof t === 'number');
  const stands = total < 5.5 && same.length >= 3 && placed(total, same) >= 6;
  return `${total} out of 10, ${words}${stands ? `, but good for ${/^[AEIOU]/.test(gun.rarity!) ? 'an' : 'a'} ${gun.rarity} gun` : ''}`;
}

/** The lines the player chose for the top of the card. Leaves out what the guide has no numbers for. */
export function cardAnswers(
  entries: ArcEntry[],
  entry: ArcEntry,
  settings: Pick<ArcSettings, 'top' | 'myGun' | 'trip'>,
  hits: HitsToKnock,
  /** Nobody can hurt you in a Ceasefire, so how it does against players says nothing. */
  ceasefire = false,
): ArcAnswer[] {
  const score = gunScore(entries, entry, hits);
  const sells = fact(entry, 'Sell value');
  const out: Partial<Record<ArcTopLine, ArcAnswer>> = {};
  const add = (key: ArcTopLine, label: string, text: string, how: ArcAnswer['tone'] = 'plain') => {
    out[key] = { key, label, text, tone: how };
  };
  if (score) {
    const mine = guns(entries).find((g) => g.id === settings.myGun) ?? null;
    const range = entry.stats?.['Range'];
    if (score.total !== null) {
      const words = scoreWords(entries, entry, score.total, hits);
      add('score', 'Score', words, words.includes('but good') ? 'plain' : tone(score.total));
    }
    if (score.players !== null && !ceasefire)
      add('players', 'Players', strength(score.players), tone(score.players));
    if (score.robots !== null) add('robots', 'Robots', strength(score.robots), tone(score.robots));
    if (range !== undefined) add('range', 'Range', distance(range));
    const take = takeGun(entry, score.total, mine, mine && (gunScore(entries, mine, hits)?.total ?? null));
    if (take) add('take', 'Verdict', take[0], take[1]);
  } else {
    const keep = fact(entry, 'Keep or recycle');
    const why = fact(entry, 'Why');
    if (keep) add('take', 'Verdict', why ? `${keep}: ${why}` : keep, keep === 'Keep' ? 'good' : 'plain');
  }
  if (sells) add('sells', 'Sells for', coins(sells));
  // What the trip is for goes first.
  const first: ArcTopLine[] = settings.trip === 'loot' ? ['take', 'sells'] : ['score', 'players', 'range'];
  return [
    ...first.filter((k) => settings.top.includes(k)),
    ...settings.top.filter((k) => !first.includes(k)),
  ].flatMap((k) => out[k] ?? []);
}

/** Where to shoot a machine, and what to use on it. */
export const machineAnswers = (
  e: ArcEntry,
): { shoot: string | null; use: string | null; run: string | null } => ({
  shoot: fact(e, 'Weak spot'),
  use: fact(e, 'Best against it'),
  run: fact(e, 'When to run'),
});

/** The card out loud, the way a friend would say it. */
export function cardSpeech(entry: ArcEntry, answers: ArcAnswer[]): string {
  const said = (key: ArcTopLine) => answers.find((a) => a.key === key)?.text;
  const type = entry.plainType?.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase());
  const article = type && !/s$/.test(type) ? (/^[aeiou]/.test(type) ? 'an ' : 'a ') : '';
  const start = `That’s the ${entry.name}${type ? `, ${article}${type}` : ''}.`;
  if (entry.kind === 'enemy') {
    const { shoot } = machineAnswers(entry);
    return [start, shoot && `Where to shoot: ${shoot}`].filter(Boolean).join(' ');
  }
  const players = said('players')?.toLowerCase();
  const robots = said('robots')?.toLowerCase();
  const against =
    players && robots
      ? players === robots
        ? `It’s ${players} against players and robots.`
        : `It’s ${players} against players and ${robots} against robots.`
      : players
        ? `It’s ${players} against players.`
        : robots
          ? `It’s ${robots} against robots.`
          : null;
  return [
    start,
    said('score') && `I’d give it ${said('score')}.`,
    against,
    said('take') && `${said('take')}.`,
    said('sells') && `Sells for ${said('sells')}.`,
  ]
    .filter(Boolean)
    .join(' ');
}

// ---------------------------------------------------------------------------------------------
// The second-monitor page

/** "Dam Battlegrounds" is "Dam" in quests and the live schedule. */
export const shortMap = (name: string) => name.replace(/ Battlegrounds$/, '');

const before = (quest: ArcEntry): string[] =>
  (fact(quest, 'Do first') ?? '')
    .split(', ')
    .map((s) => s.trim())
    .filter((s) => s && !/^none/i.test(s));

/** Ticking a quest also ticks everything that has to come before it. */
export function questsDoneBy(quests: ArcEntry[], name: string, done: string[]): string[] {
  const all = new Set(done);
  const add = (n: string) => {
    if (all.has(n)) return;
    all.add(n);
    const quest = quests.find((q) => q.name === n);
    if (quest) before(quest).forEach(add);
  };
  add(name);
  return [...all];
}

/** The quests you could have now that can be done on this map: everything before them is ticked. */
export const questsOpen = (quests: ArcEntry[], done: string[], map: string): ArcEntry[] =>
  quests.filter((q) => {
    const where = fact(q, 'Map');
    return (
      !done.includes(q.name) &&
      before(q).every((n) => done.includes(n)) &&
      !!where &&
      (where === 'Any' || where.split(', ').includes(map))
    );
  });

export interface ArcMachineHere {
  machine: ArcEntry;
  /** Set when it's only there sometimes: the guide's own words. */
  sometimes: string | null;
}

/** The machines the guide places on a map. A sentence that limits or rules out the map is shown, not judged. */
export function machinesOn(entries: ArcEntry[], map: string): ArcMachineHere[] {
  const word = map.split(' ')[0];
  return entries
    .filter((e) => e.kind === 'enemy' && !/event/i.test(e.plainType ?? ''))
    .flatMap((machine): ArcMachineHere[] => {
      const where = fact(machine, 'Where');
      if (!where) return [];
      const about = where.split(/(?<=\.)\s+/).filter((s) => s.includes(word) || /^(all|every) /i.test(s));
      if (!about.length) return [];
      const limits = about.filter((s) =>
        /\b(except|none|not|never|removed|only|rare|during|event)\b/i.test(s),
      );
      const ruledOut = limits.filter((s) => s.includes(word));
      if (ruledOut.some((s) => /^(every|all) .*except/i.test(s) || /^(none|never)\b/i.test(s))) return [];
      return [{ machine, sometimes: ruledOut.length ? ruledOut.join(' ') : null }];
    });
}
