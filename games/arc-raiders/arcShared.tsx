import { createContext, useContext, useState, type CSSProperties, type ReactNode } from 'react';
import {
  checkable,
  compareAll,
  compareHighlights,
  compareSentence,
  DEFAULT_ARC_SETTINGS,
  shopFor,
  type ArcCardPart,
  type ArcChecked,
  type ArcCompareTo,
  type ArcEntry,
  type ArcGunType,
  type ArcSettings,
  type ArcStatCompare,
  type ArcStatus,
} from '../../shared/arcRaiders';
import { cardAnswers, gunScore, machineAnswers, type ArcAnswer } from '../../shared/arcCard';
import {
  arcContent,
  arcShop,
  arcSources,
  entryStatus,
  factStatus,
  hitsToKnock,
  statusOf,
  verdictNote,
} from './content';

/** Pieces shared by the ARC Raiders hub and overlay. */

const STATUS: Record<ArcStatus, [label: string, tone: string, title: string]> = {
  confirmed: [
    'Confirmed',
    'green',
    'Checked against an official source, or two sources that don’t copy each other.',
  ],
  'single-source': [
    'Lightly sourced',
    'muted',
    'Rests on one source, or only on the community wiki and players. Take it as a hint.',
  ],
  partly: ['Partly confirmed', 'muted', 'Some of this page is confirmed. A tick marks each confirmed fact.'],
  disputed: ['Sources disagree', 'gold', 'Good sources say different things about this.'],
  unverified: ['Couldn’t confirm', 'gold', 'The fact-check couldn’t find enough to back this up.'],
  unchecked: ['Not fact-checked yet', 'muted', 'It has a source, but nobody has double-checked it.'],
};

function StatusPill({ status, note }: { status: ArcStatus; note?: string | null }) {
  const [label, tone, title] = STATUS[status];
  return (
    <span className={`pill ${tone}`} style={{ fontSize: 11, justifySelf: 'start' }} title={note || title}>
      {label}
    </span>
  );
}

/** How sure the guide is of a tip, guide, question or loadout. */
export const CheckedTag = ({ id, own }: { id: string; own?: ArcChecked }) => (
  <StatusPill status={statusOf(id, own)} note={verdictNote(id)} />
);

export const EntryTag = ({ entry }: { entry: ArcEntry }) => (
  <StatusPill status={entryStatus(entry)} note={verdictNote(entry.id)} />
);

/** One fact on an entry: a quiet tick when it's confirmed, words when it isn't. Nothing while the entry is unchecked. */
export function FactTag({ entry, field }: { entry: ArcEntry; field: string }) {
  const status = factStatus(entry, field);
  if (status === 'unchecked' && (!checkable(field) || entryStatus(entry) === 'unchecked')) return null;
  if (status !== 'confirmed') return <StatusPill status={status} note={verdictNote(entry.id, field)} />;
  return (
    <span role="img" aria-label="Confirmed" title={STATUS.confirmed[2]} style={{ color: 'var(--green)' }}>
      ✓
    </span>
  );
}

/** A YouTube link that starts at the right moment. */
function atTime(url: string, seconds: number | undefined): string {
  if (seconds === undefined) return url;
  const u = new URL(url);
  if (u.hostname !== 'www.youtube.com') return url;
  u.searchParams.set('t', `${Math.floor(seconds)}s`);
  return u.toString();
}
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function Sources({ ids, times }: { ids: string[]; times?: Record<string, number> }) {
  const list = arcSources(ids);
  if (!list.length) return null;
  return (
    <details className="arc-sources">
      <summary>
        {list.length} source{list.length > 1 ? 's' : ''}
      </summary>
      <ul>
        {list.map((s) => (
          <li key={s.id}>
            <button onClick={() => void window.shotcaller.openExternal(atTime(s.url, times?.[s.id]))}>
              {s.title}
            </button>
            <span className="muted">
              {[times?.[s.id] !== undefined && `at ${clock(times[s.id])}`, s.author, s.date]
                .filter(Boolean)
                .map((x) => ` · ${x}`)}
              {s.kind === 'official' ? ' · official' : ''}
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}

/** How things should look; the hub and overlay hand it down so no tile has to ask for the settings itself. */
export const ArcLook = createContext<ArcSettings>(DEFAULT_ARC_SETTINGS);

/** A color for each gun type, so the type is clear before it's read. Never red: that means danger. */
export const GUN_COLORS: Record<ArcGunType, string> = {
  'Submachine gun': '#ffe14d',
  'Assault Rifle': '#ff7fd0',
  'Battle Rifle': '#c9a2ff',
  Shotgun: '#ffab5e',
  Pistol: '#4de3ff',
  'Hand Cannon': '#7dbbff',
  'Light machine gun': '#7dffb0',
  'Sniper Rifle': '#3df2d8',
  Special: '#f3c6ff',
};
export function gunColor(entry: ArcEntry, arc: Pick<ArcSettings, 'typeColors'>): string | undefined {
  if (entry.kind !== 'weapon') return undefined;
  const type = (entry.group ?? 'Special') as ArcGunType;
  return arc.typeColors[type] ?? GUN_COLORS[type] ?? GUN_COLORS.Special;
}

/** The game's own rarity colors, for borders only: words are colored by gun type. */
const RARITY_COLORS: Record<string, string> = {
  Common: '#9aa3ad',
  Uncommon: '#4cc46a',
  Rare: '#3fa9f5',
  Epic: '#d957c8',
  Legendary: '#f7c843',
};
export const rarityColor = (entry: ArcEntry): string | undefined => RARITY_COLORS[entry.rarity ?? ''];

/**
 * Both names: the game's own ("Kettle II") and the everyday one ("Assault rifle"). For guns the player picks which is
 * bigger; for the rest the everyday one is, because it says more.
 */
export function EntryName({
  entry,
  tier,
  size = 14,
}: {
  entry: ArcEntry;
  tier?: string | null;
  size?: number;
}) {
  const arc = useContext(ArcLook);
  const name = `${entry.name}${tier ? ` ${tier}` : ''}`;
  const nameFirst = !entry.plainType || (entry.kind === 'weapon' && arc.big === 'name');
  const color = arc.look === 'sunset' ? gunColor(entry, arc) : undefined;
  const line = (text: string, big: boolean, isType: boolean) => (
    <span
      className={`arc-name${big ? ' big' : ''}${isType && color ? ' type' : ''}`}
      style={{
        fontSize: big ? size : Math.max(11, size > 20 ? size * 0.62 : size - 3),
        color: isType ? color : undefined,
      }}
    >
      {text}
    </span>
  );
  const type = [entry.plainType ?? entry.group, entry.rarity].filter(Boolean).join(' · ');
  return (
    <span style={{ minWidth: 0 }}>
      {nameFirst ? line(name, true, false) : line(entry.plainType!, true, true)}
      {nameFirst
        ? line(type, false, true)
        : line([name, entry.rarity].filter(Boolean).join(' · '), false, false)}
    </span>
  );
}

const round = (n: number) => Math.round(n * 10) / 10;

/** Each number as a bar around what it's compared with: longer to the right is better, whatever the number means. */
export function WeaponBars({ stats, versus }: { stats: ArcStatCompare[]; versus: string }) {
  return (
    <div className="arc-bars">
      {stats.map((s) => {
        // Twice as good (or nothing at all) fills its half.
        const half = Math.min(1, Math.abs(s.gain)) * 50;
        return (
          <div key={s.label} className="arc-bar">
            <span>{s.label[0].toUpperCase() + s.label.slice(1)}</span>
            <span className="arc-bar-track">
              <span
                className={`arc-bar-fill ${s.verdict}`}
                style={{ width: `${half}%`, left: `${s.gain < 0 ? 50 - half : 50}%` }}
              />
              <span className="arc-bar-average" />
            </span>
            <span>
              <b>{round(s.value)}</b>{' '}
              <span className="muted">
                {versus} {round(s.average)}
              </span>
            </span>
          </div>
        );
      })}
    </div>
  );
}

const COMPARE_NAMES: Record<ArcCompareTo, string> = {
  average: 'All guns',
  type: 'Same type',
  top: 'Top-ranked',
  mine: 'Your gun',
};

const VERSUS: Record<ArcCompareTo, string> = {
  average: 'average gun',
  type: 'same type',
  top: 'top guns',
  mine: 'your gun',
};

/** How a gun does against everything the player chose, with bars for one of them at a time. */
export function Compared({
  entry,
  sentences,
  bars,
  choose = true,
}: {
  entry: ArcEntry;
  sentences: 'full' | 'short' | null;
  bars: boolean;
  choose?: boolean;
}) {
  const arc = useContext(ArcLook);
  const [picked, setPicked] = useState<ArcCompareTo | null>(null);
  const all = compareAll(arcContent.entries, entry, arc);
  if (!all.length) return null;
  const shown = all.find((c) => c.key === picked) ?? all[0];
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      {sentences === 'full' &&
        all.map((c) => (
          <div key={c.key} style={{ fontSize: 13, lineHeight: 1.4 }}>
            {compareSentence(c.stats, c.than)}
          </div>
        ))}
      {sentences === 'short' && (
        <div className="arc-versus">
          {all.map((c) => {
            const { better, worse } = compareHighlights(c.stats);
            return (
              <div key={c.key}>
                <span className="muted">vs {VERSUS[c.key]}</span>
                <span>
                  {better.length > 0 && <span className="better">+ {better.join(', ')}</span>}
                  {worse.length > 0 && <span className="worse">− {worse.join(', ')}</span>}
                  {!better.length && !worse.length && 'about the same'}
                </span>
              </div>
            );
          })}
        </div>
      )}
      {bars && choose && all.length > 1 && (
        <div className="segmented" style={{ justifySelf: 'start' }}>
          {all.map((c) => (
            <button key={c.key} aria-pressed={c === shown} onClick={() => setPicked(c.key)}>
              {COMPARE_NAMES[c.key]}
            </button>
          ))}
        </div>
      )}
      {bars && <WeaponBars stats={shown.stats} versus={shown.key === 'mine' ? 'yours' : 'avg'} />}
    </div>
  );
}

/** Short answers: "Players: Great". Color backs up the words, and is never the only sign. */
export function Answers({ list }: { list: ArcAnswer[] }) {
  return (
    <dl className="arc-answers">
      {list.map((a) => (
        <div key={a.key}>
          <dt>{a.label}</dt>
          <dd className={a.tone}>{a.text}</dd>
        </div>
      ))}
    </dl>
  );
}

/** What makes up a gun's score. */
export function ScoreParts({ entry }: { entry: ArcEntry }) {
  const score = gunScore(arcContent.entries, entry, hitsToKnock);
  if (!score) return null;
  const n = (v: number | null) => (v === null ? 'no numbers' : `${round(v)}`);
  return (
    <p>
      <b>{score.total === null ? 'No score' : `Score: ${score.total} out of 10`}</b>
      <span className="muted" style={{ display: 'block', fontSize: 12 }}>
        Knocking players {n(score.players)} · armored robots {n(score.robots)} · range {n(score.range)}. Each
        is how many other guns it beats, from the guide’s own numbers at tier I, against a light shield with
        every shot landing. Players count double. Nobody’s opinion goes into it, and it can’t see price,
        recoil or how easy the gun is to use.
      </span>
    </p>
  );
}

/** The card for what you're looking at: small, with everything else one key away. */
export function LookCard({
  entry,
  tier,
  full,
  ceasefire = false,
  hint,
  choose = true,
  leaving = false,
  onLeft,
}: {
  entry: ArcEntry;
  tier?: string | null;
  full: boolean;
  ceasefire?: boolean;
  hint?: ReactNode;
  /** Buttons to switch the bars. Off in the game, where the card lets clicks through. */
  choose?: boolean;
  /** Glides out, then calls `onLeft`. */
  leaving?: boolean;
  onLeft?: () => void;
}) {
  const arc = useContext(ArcLook);
  const has = (part: ArcCardPart) => full && arc.parts.includes(part);
  const machine = entry.kind === 'enemy' ? machineAnswers(entry) : null;
  return (
    <div
      key={entry.id}
      className={`arc-look${arc.look === 'sunset' ? ' sunset' : ''}${leaving ? ' leaving' : ''}${arc.corner.endsWith('right') ? ' right' : ''}`}
      onAnimationEnd={(e) => leaving && e.target === e.currentTarget && onLeft?.()}
      style={{ '--rarity': rarityColor(entry) } as CSSProperties}
    >
      <div className="arc-look-name">
        <EntryName entry={entry} tier={tier} size={arc.look === 'sunset' ? 26 : 20} />
      </div>
      <div className="arc-look-body">
        {machine ? (
          <>
            {machine.shoot && (
              <div className="arc-shoot">
                <span className="muted">Shoot</span>
                <b>{machine.shoot}</b>
              </div>
            )}
            {full && machine.use && <div className="arc-line">{machine.use}</div>}
            {full && machine.run && <div className="arc-line">{machine.run}</div>}
          </>
        ) : (
          <Answers list={cardAnswers(arcContent.entries, entry, arc, hitsToKnock, ceasefire)} />
        )}
        {has('shop') && <ShopTag entry={entry} level={arc.level} />}
        <Compared
          entry={entry}
          sentences={has('sentence') ? 'short' : null}
          bars={has('bars')}
          choose={choose}
        />
        {!machine && (has('use') || (full && entry.kind !== 'weapon')) && (
          <div className="arc-line">{entry.plainUse?.[0] ?? entry.summary}</div>
        )}
        {hint && (
          <div className="muted" style={{ fontSize: 11 }}>
            {hint}
          </div>
        )}
      </div>
    </div>
  );
}

const SHOP_NOTE = 'Trader levels come from one site, so check the lock in the game.';

/** Whether a trader sells this at the player's level. You can still find or loot it at any level. */
export function ShopTag({ entry, level }: { entry: ArcEntry; level: number | null }) {
  const first = shopFor(arcShop, entry)[0];
  if (!first) return null;
  const locked = level !== null && first.level > level;
  return (
    <span
      className={`pill ${locked ? 'gold' : 'muted'}`}
      style={{ fontSize: 11, justifySelf: 'start' }}
      title={SHOP_NOTE}
    >
      {locked || (level === null && first.level > 0)
        ? `${first.trader} sells it from level ${first.level}`
        : `${first.trader} sells it`}
    </span>
  );
}

export function Card({ title, right, children }: { title?: string; right?: ReactNode; children: ReactNode }) {
  return (
    <section className="card enter" style={{ display: 'grid', gap: 10 }}>
      {(title || right) && (
        <div className="row">
          {title && <h2 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>{title}</h2>}
          {right}
        </div>
      )}
      {children}
    </section>
  );
}
