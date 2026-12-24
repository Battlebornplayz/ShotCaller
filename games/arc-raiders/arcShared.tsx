import type { ReactNode } from 'react';
import { compareSentence, compareWeapon, type ArcChecked, type ArcEntry, type ArcStatus } from '../../shared/arcRaiders';
import { arcContent, arcSources, statusOf, verdictFor } from './content';

/** Pieces shared by the ARC Raiders hub and overlay. */

const STATUS: Record<ArcStatus, [label: string, tone: string, title: string]> = {
  confirmed: ['Confirmed', 'green', 'Checked against an official source, or two sources that don’t copy each other.'],
  'single-source': ['One source', 'muted', 'Only one source says this, so take it as a hint.'],
  disputed: ['Sources disagree', 'gold', 'Good sources say different things about this.'],
  unverified: ['Couldn’t confirm', 'gold', 'The fact-check couldn’t find enough to back this up.'],
  unchecked: ['Not fact-checked yet', 'muted', 'It has a source, but nobody has double-checked it.'],
};

/** How sure the guide is of a tip, entry or (with `field`) one fact on it. */
export function CheckedTag({ id, own, field = null }: { id: string; own?: ArcChecked; field?: string | null }) {
  const v = verdictFor(id, field);
  const status = field === null ? statusOf(id, own) : v && v.verdict !== 'wrong' && v.verdict !== 'outdated' ? v.verdict : null;
  if (!status) return null;
  const [label, tone, title] = STATUS[status];
  return (
    <span className={`pill ${tone}`} style={{ fontSize: 11, justifySelf: 'start' }} title={v?.note || title}>
      {label}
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

export function TooHigh({ entry, level }: { entry: ArcEntry; level: number | null }) {
  if (!entry.level || level === null || entry.level <= level) return null;
  return (
    <span className="pill gold" style={{ fontSize: 11 }}>
      Needs level {entry.level}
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
