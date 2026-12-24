import { useEffect, useState } from 'react';
import {
  ARC_REGIONS,
  ceasefire,
  conditionsNow,
  kitAdvice,
  type ArcConditions,
  type ArcRegion,
} from '../../shared/arcConditions';
import { Card } from './arcShared';
import { shortMap } from '../../shared/arcCard';
import { ARC_CREDIT_LINKS, arcContent, arcEntry } from './content';

/** Live map conditions, for the hub and the overlay. */

const ASK_MS = 5 * 60_000;

/** The schedule for the chosen region, and the time, kept up to date. */
export function useConditions(region: ArcRegion | null): {
  conditions: ArcConditions | null;
  asked: boolean;
  now: number;
} {
  const [got, setGot] = useState<{ region: ArcRegion; conditions: ArcConditions | null } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!region) return;
    let active = true;
    const ask = () =>
      void window.shotcaller
        .getArcConditions()
        .then((conditions) => active && setGot({ region, conditions }));
    ask();
    const again = setInterval(ask, ASK_MS);
    const tick = setInterval(() => setNow(Date.now()), 15_000);
    return () => {
      active = false;
      clearInterval(again);
      clearInterval(tick);
    };
  }, [region]);
  const current = got && got.region === region ? got : null;
  // The main process may still have answered for the region before.
  return {
    conditions: current?.conditions?.region === region ? current.conditions : null,
    asked: !!current,
    now,
  };
}

/** Whether the map you're going to has Ceasefire now. False when no map or region is picked. */
export function useCeasefireOnMap(region: ArcRegion | null, map: string | null): boolean {
  const { conditions, now } = useConditions(region);
  const name = map && arcEntry(map)?.name;
  return (
    !!conditions && !!name && ceasefire(conditions, now).now.some((s) => shortMap(s.map) === shortMap(name))
  );
}

const NONE: string[] = [];
/** What's running now on the map you're going to. */
export function useNamesOnMap(region: ArcRegion | null, map: string | null): string[] {
  const { conditions, now } = useConditions(region);
  const name = map && arcEntry(map)?.name;
  if (!conditions || !name) return NONE;
  return conditionsNow(conditions, now)
    .filter((s) => shortMap(s.map) === shortMap(name))
    .map((s) => s.name);
}

const at = (t: number) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

/** One line for the overlay: where Ceasefire is on now. */
export function CeasefireLine({ region }: { region: ArcRegion | null }) {
  const { conditions, now } = useConditions(region);
  if (!conditions) return null;
  const c = ceasefire(conditions, now);
  if (!c.now.length && !c.next) return null;
  return (
    <div style={{ fontSize: 13 }}>
      <b>Ceasefire</b>{' '}
      {c.now.length
        ? `now on ${c.now.map((s) => s.map).join(' and ')}, until ${at(Math.max(...c.now.map((s) => s.end)))}`
        : `next on ${c.next!.map} at ${at(c.next!.start)}`}
    </div>
  );
}

export function RegionPicker({ region }: { region: ArcRegion | null }) {
  return (
    <select
      value={region ?? ''}
      onChange={(e) =>
        void window.shotcaller.updateSettings({
          arc: { region: (e.target.value || null) as ArcRegion | null },
        })
      }
      aria-label="Server region"
    >
      <option value="">Off</option>
      {Object.entries(ARC_REGIONS).map(([id, name]) => (
        <option key={id} value={id}>
          {name}
        </option>
      ))}
    </select>
  );
}

export const freeLoadout = (name: string) =>
  arcContent.entries
    .find((e) => e.kind === 'event' && e.name === name)
    ?.facts?.find((f) => f.label === 'Free loadout')?.value;

/** Every map's condition now, and which gear to take. */
export function ConditionsCard({ region }: { region: ArcRegion | null }) {
  const { conditions, asked, now } = useConditions(region);
  const slots = conditions
    ? conditionsNow(conditions, now).sort(
        (a, b) => Number(b.name === 'Ceasefire') - Number(a.name === 'Ceasefire'),
      )
    : [];
  const cease = conditions && ceasefire(conditions, now);
  return (
    <Card title="On the maps now" right={<RegionPicker region={region} />}>
      {!region && (
        <p className="muted">
          Pick your server region to see which map has Ceasefire, looked up on MetaForge.
        </p>
      )}
      {region && !conditions && (
        <p className="muted">
          {asked ? 'Couldn’t get the schedule from MetaForge. It tries again every few minutes.' : 'Loading…'}
        </p>
      )}
      {conditions && !slots.length && <p className="muted">The schedule lists nothing for this hour.</p>}
      {cease && !cease.now.length && cease.next && (
        <p>
          Ceasefire is next on <b>{cease.next.map}</b> at {at(cease.next.start)}.
        </p>
      )}
      {slots.map((s) => (
        <div key={`${s.map}:${s.name}`} style={{ fontSize: 13.5, lineHeight: 1.45 }}>
          <b>{s.map}</b>: {s.name}, until {at(s.end)}
          <span className="muted" style={{ display: 'block' }}>
            {kitAdvice(s.name, freeLoadout(s.name)).text}
          </span>
        </div>
      ))}
      {conditions && (
        <p className="muted" style={{ fontSize: 12 }}>
          Schedule from{' '}
          <button
            style={{ color: 'var(--accent)', padding: 0 }}
            onClick={() => void window.shotcaller.openExternal(ARC_CREDIT_LINKS.metaforge)}
          >
            MetaForge
          </button>
          , so check the map screen before you go in. What to take is ShotCaller’s own suggestion. A map with
          nothing listed runs as normal.
        </p>
      )}
    </Card>
  );
}
