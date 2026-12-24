import { useContext, useEffect, useState } from 'react';
import {
  approaches,
  ARC_BENCHES,
  ARC_LEAVE,
  nextBuilds,
  raidMinutes,
  raidNow,
  type ArcBench,
  type ArcRisk,
} from '../../shared/arcRaid';
import type { ArcSettings } from '../../shared/arcRaiders';
import { ArcLook, Card } from './arcShared';
import { arcContent, arcEntry } from './content';
import { forgetWords, Terms } from './terms';

/** The raid you're in: three ways to play it, its timer and bag, and what to build up in between. */

const set = (patch: Partial<ArcSettings>) => void window.shotcaller.updateSettings({ arc: patch });

function useRaidNow(arc: ArcSettings) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!arc.raid) return;
    const tick = () => setNow(Date.now());
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [arc.raid]);
  return raidNow(arc.raid, arc, now);
}

/** On the card in the game: the time left, and a line that glides in when it's time to go. */
export function RaidLine({ arc }: { arc: ArcSettings }) {
  const raid = useRaidNow(arc);
  if (!raid) return null;
  return (
    <div className="arc-raid-line arc-rise">
      <span>
        <b>{raid.left}</b> left
      </span>
      {raid.leave && <b className="arc-leave">{raid.leave}</b>}
    </div>
  );
}

export function RaidCard({ conditions }: { conditions: string[] }) {
  const arc = useContext(ArcLook);
  const now = useRaidNow(arc);
  const minutes = raidMinutes(conditions);
  const raid = now && arc.raid;
  const move = (by: number) => raid && set({ raid: { ...raid, endsAt: raid.endsAt + by * 60_000 } });
  if (!raid)
    return (
      <Card title="Raid timer">
        <p>
          Press this when you land and it tells you when to leave. Joined late? Set it to the game’s clock
          after.
        </p>
        <div>
          <button
            className="btn primary"
            onClick={() => set({ raid: { endsAt: Date.now() + minutes * 60_000, bag: 0 } })}
          >
            Raid started ({minutes} minutes)
          </button>
        </div>
      </Card>
    );
  return (
    <Card title={`${now.left} left`}>
      {now.leave && <p className="arc-leave arc-rise">{now.leave}</p>}
      <div className="arc-buttons">
        <button className="btn" onClick={() => move(-1)}>
          1 minute less
        </button>
        <button className="btn" onClick={() => move(1)}>
          1 minute more
        </button>
      </div>
      <p>
        Bag: <b>{raid.bag.toLocaleString('en-US')} Coins</b>
        {arc.bagWorth > 0 && ` of ${arc.bagWorth.toLocaleString('en-US')}`}
        <span className="muted" style={{ display: 'block', fontSize: 12 }}>
          Look something up and press “Put in my bag” to count it.
        </span>
      </p>
      <div className="arc-buttons">
        <button className="btn primary" onClick={() => set({ raid: null, escapes: arc.escapes + 1 })}>
          I got out
        </button>
        <button className="btn" onClick={() => set({ raid: null })}>
          I died
        </button>
      </div>
    </Card>
  );
}

export function ApproachCard({ ceasefire, freeBanned }: { ceasefire: boolean; freeBanned: boolean }) {
  const arc = useContext(ArcLook);
  const all = approaches({ ceasefire, freeBanned, squad: arc.squad });
  const mine = all.find((a) => a.set.risk === arc.risk)!;
  const shown = arc.approaches === 'all' ? all : [mine];
  return (
    <Card title={shown.length > 1 ? 'Three ways to play this raid' : `Play it ${mine.name.toLowerCase()}`}>
      <div className="arc-ways">
        {shown.map((a) => (
          <div key={a.id} className={a === mine ? 'picked' : undefined}>
            <b>{a.name}</b>
            <p>{a.bring}</p>
            <p>{a.fights}</p>
            <p>{a.leave}</p>
            {shown.length > 1 && (
              <button className="btn" aria-pressed={a === mine} onClick={() => set(a.set)}>
                {a === mine ? 'Your pick' : 'Pick this'}
              </button>
            )}
          </div>
        ))}
      </div>
      <p className="muted" style={{ fontSize: 12 }}>
        ShotCaller’s own suggestions. The pick also sets when it reminds you to leave.
      </p>
      <Terms text={shown.map((a) => `${a.bring} ${a.fights} ${a.leave}`).join(' ')} />
    </Card>
  );
}

export function BuildCard() {
  const arc = useContext(ArcLook);
  const [next, ...later] = nextBuilds(arcContent.entries, arc.buildFirst, arc.built);
  if (!next) return null;
  const does = next.bench.facts?.find((f) => f.label === 'What it does')?.value;
  const done = Object.keys(arc.built).length > 0;
  return (
    <Card title={`Build next: ${next.bench.name}, level ${next.level}`}>
      {does && <p>{does}.</p>}
      <p>
        Bring home <b>{next.needs}</b>.
      </p>
      <div className="arc-buttons">
        <button className="btn" onClick={() => set({ built: { ...arc.built, [next.bench.id]: next.level } })}>
          I built it
        </button>
        {done && (
          <button className="btn" onClick={() => set({ built: {} })}>
            Start over
          </button>
        )}
      </div>
      {later.length > 0 && (
        <p className="muted" style={{ fontSize: 12 }}>
          Then {later.map((b) => `${b.bench.name} level ${b.level}`).join(', then ')}. The order is
          ShotCaller’s own pick; you can change it in Options.
        </p>
      )}
    </Card>
  );
}

const RISKS: [ArcRisk, string][] = [
  ['free', 'Almost nothing'],
  ['cheap', 'A cheap kit'],
  ['good', 'My better gear'],
];

/** Everything above, as settings. */
export function AdviceFields() {
  const arc = useContext(ArcLook);
  const pick = <T extends string | number>(
    label: string,
    value: T,
    options: readonly (readonly [T, string])[],
    onPick: (v: T) => void,
  ) => (
    <div className="arc-choice">
      <b>{label}</b>
      <div className="segmented" style={{ justifySelf: 'start', flexWrap: 'wrap' }}>
        {options.map(([v, name]) => (
          <button key={v} aria-pressed={v === value} onClick={() => onPick(v)}>
            {name}
          </button>
        ))}
      </div>
    </div>
  );
  return (
    <>
      {pick(
        'Ways to play a raid',
        arc.approaches,
        [
          ['all', 'Careful, balanced and bold'],
          ['mine', 'Only the one that fits me'],
        ] as const,
        (v) => set({ approaches: v }),
      )}
      {pick('What I’m ready to lose in a raid', arc.risk, RISKS, (risk) => set({ risk }))}
      {pick(
        'Remind me to leave',
        arc.leaveAt,
        ARC_LEAVE.map((m) => [m as number, m ? `${m} minutes left` : 'Never'] as const),
        (leaveAt) => set({ leaveAt }),
      )}
      <label className="arc-choice">
        <b>My bag is worth it at (Coins, 0 for never)</b>
        <input
          key={arc.bagWorth}
          inputMode="numeric"
          style={{ width: 120 }}
          defaultValue={arc.bagWorth}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          onBlur={(e) => {
            const n = Number(e.target.value.replace(/[,\s]/g, ''));
            if (e.target.value.trim() && Number.isFinite(n) && n >= 0) set({ bagWorth: n });
            else e.target.value = String(arc.bagWorth);
          }}
        />
      </label>
      {pick(
        'Build up first',
        arc.buildFirst,
        ARC_BENCHES.map((b): [ArcBench, string] => [
          b,
          {
            'workshop-gear-bench': 'Shields and backpacks',
            'workshop-medical-lab': 'Healing',
            'workshop-gunsmith': 'Guns',
          }[b],
        ]).filter(([b]) => arcEntry(b)),
        (buildFirst) => set({ buildFirst }),
      )}
      <div className="arc-choice">
        <label>
          <input
            type="checkbox"
            checked={arc.explainTerms}
            onChange={(e) => set({ explainTerms: e.target.checked })}
          />
          Explain game words the first time they come up
        </label>
        <button className="btn" style={{ justifySelf: 'start' }} onClick={forgetWords}>
          Explain them all again
        </button>
      </div>
    </>
  );
}
