import type { ReactNode } from 'react';
import { compareSentence, compareWeapon, OUR_ADVICE, shopFor, type ArcChecked, type ArcEntry, type ArcStatus } from '../../shared/arcRaiders';
import { arcContent, arcShop, arcSources, entryStatus, factStatus, statusOf, verdictNote } from './content';

/** Pieces shared by the ARC Raiders hub and overlay. */

const STATUS: Record<ArcStatus, [label: string, tone: string, title: string]> = {
  confirmed: ['Confirmed', 'green', 'Checked against an official source, or two sources that don’t copy each other.'],
  'single-source': ['Lightly sourced', 'muted', 'Rests on one source, or only on the community wiki and players. Take it as a hint.'],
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
export const CheckedTag = ({ id, own }: { id: string; own?: ArcChecked }) => <StatusPill status={statusOf(id, own)} note={verdictNote(id)} />;

export const EntryTag = ({ entry }: { entry: ArcEntry }) => <StatusPill status={entryStatus(entry)} note={verdictNote(entry.id)} />;

/** One fact on an entry: a quiet tick when it's confirmed, words when it isn't. Nothing while the entry is unchecked. */
export function FactTag({ entry, field }: { entry: ArcEntry; field: string }) {
  if (entryStatus(entry) === 'unchecked' || OUR_ADVICE.includes(field)) return null;
  const status = factStatus(entry, field);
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
            <button onClick={() => void window.shotcaller.openExternal(atTime(s.url, times?.[s.id]))}>{s.title}</button>
            <span className="muted">
              {[times?.[s.id] !== undefined && `at ${clock(times[s.id])}`, s.author, s.date].filter(Boolean).map((x) => ` · ${x}`)}
              {s.kind === 'official' ? ' · official' : ''}
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}

/** Everyday words first, the game's own name second: "Assault rifle", then "Kettle II". */
export function EntryName({ entry, tier, size = 14 }: { entry: ArcEntry; tier?: string | null; size?: number }) {
  const name = `${entry.name}${tier ? ` ${tier}` : ''}`;
  return (
    <span style={{ minWidth: 0 }}>
      <span style={{ display: 'block', fontWeight: 800, fontSize: size, lineHeight: 1.25 }}>{entry.plainType ?? name}</span>
      <span className="muted" style={{ display: 'block', fontSize: Math.max(11, size - 3) }}>
        {[entry.plainType ? name : entry.group, entry.rarity].filter(Boolean).join(' · ')}
      </span>
    </span>
  );
}

const round = (n: number) => Math.round(n * 10) / 10;

/** Each number as a bar around the average: longer to the right is better, whatever the number means. */
export function WeaponBars({ entry }: { entry: ArcEntry }) {
  const stats = compareWeapon(arcContent.entries, entry);
  if (!stats.length) return null;
  return (
    <div className="arc-bars">
      {stats.map((s) => {
        // Twice the average (or nothing at all) fills its half.
        const half = Math.min(1, Math.abs(s.gain)) * 50;
        return (
          <div key={s.label} className="arc-bar">
            <span>{s.label[0].toUpperCase() + s.label.slice(1)}</span>
            <span className="arc-bar-track">
              <span className={`arc-bar-fill ${s.verdict}`} style={{ width: `${half}%`, left: `${s.gain < 0 ? 50 - half : 50}%` }} />
              <span className="arc-bar-average" />
            </span>
            <span>
              <b>{round(s.value)}</b> <span className="muted">avg {round(s.average)}</span>
            </span>
          </div>
        );
      })}
    </div>
  );
}

export const comparedToAverage = (entry: ArcEntry) => compareSentence(compareWeapon(arcContent.entries, entry));

const SHOP_NOTE = 'Trader levels come from one site, so check the lock in the game.';

/** Whether a trader sells this at the player's level. You can still find or loot it at any level. */
export function ShopTag({ entry, level }: { entry: ArcEntry; level: number | null }) {
  const first = shopFor(arcShop, entry)[0];
  if (!first) return null;
  const locked = level !== null && first.level > level;
  return (
    <span className={`pill ${locked ? 'gold' : 'muted'}`} style={{ fontSize: 11, justifySelf: 'start' }} title={SHOP_NOTE}>
      {locked || (level === null && first.level > 0) ? `${first.trader} sells it from level ${first.level}` : `${first.trader} sells it`}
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
