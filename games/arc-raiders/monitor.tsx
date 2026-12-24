import { useState } from 'react';
import {
  cardAnswers,
  cardSpeech,
  machinesOn,
  questsDoneBy,
  questsOpen,
  shortMap,
} from '../../shared/arcCard';
import { searchArc, type ArcEntry, type ArcSettings } from '../../shared/arcRaiders';
import { conditionsNow, kitAdvice } from '../../shared/arcConditions';
import { Logo } from '../../src/components/Logo';
import { TitleBar } from '../../src/components/TitleBar';
import { useArcLive, useSettings } from '../../src/hooks/useLive';
import { ArcLook, Card, EntryName, LookCard } from './arcShared';
import { freeLoadout, useCeasefireOnMap, useConditions } from './conditions';
import { arcContent, arcEntry, hitsToKnock } from './content';
import { Terms } from './terms';
import { EscapesCard } from './learn';
import { Smooth } from './Smooth';
import { ApproachCard, BuildCard, RaidCard } from './raid';
import { speak } from './speak';
import './arc.css';

/** The page for a second screen: the map you're going to, what to do there, and a quick look-up. */

const MAPS = arcContent.entries.filter((e) => e.kind === 'map' && e.name !== 'Practice Range');
const QUESTS = arcContent.entries.filter((e) => e.kind === 'quest');
const fact = (e: ArcEntry, label: string) => e.facts?.find((f) => f.label === label)?.value;

const sellValue = (e: ArcEntry) => Number(fact(e, 'Sell value') ?? 0) || 0;
const SAFE_TO_SELL = arcContent.entries
  .filter((e) => /^no known use/.test(fact(e, 'Why') ?? '') && fact(e, 'Keep or recycle') === 'Sell')
  .filter((e, i, all) => all.findIndex((x) => x.name === e.name) === i)
  .sort((a, b) => sellValue(b) - sellValue(a))
  .slice(0, 8);

const QUESTS_KEY = 'sc.arc.quests';
function readQuests(): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(QUESTS_KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function ArcMonitorApp() {
  const settings = useSettings();
  if (!settings) return null;
  const { arc } = settings;
  return (
    <ArcLook value={arc}>
      <div className={`arc-monitor${arc.look === 'sunset' ? ' sunset' : ''}`}>
        <TitleBar
          title={
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Logo size={18} /> ARC Raiders
            </span>
          }
        />
        <MonitorPage arc={arc} />
      </div>
    </ArcLook>
  );
}

function MonitorPage({ arc }: { arc: ArcSettings }) {
  const set = (patch: Partial<ArcSettings>) => void window.shotcaller.updateSettings({ arc: patch });
  const map = (arc.map && MAPS.find((m) => m.id === arc.map)) || MAPS[0];
  const { conditions, now } = useConditions(arc.region);
  const ceasefire = useCeasefireOnMap(arc.region, map.id);
  const here = conditions
    ? conditionsNow(conditions, now).filter((s) => shortMap(s.map) === shortMap(map.name))
    : [];
  return (
    <>
      <div className="arc-monitor-top">
        <div className="segmented" style={{ flexWrap: 'wrap' }} aria-label="Map">
          {MAPS.map((m) => (
            <button key={m.id} aria-pressed={m === map} onClick={() => set({ map: m.id })}>
              {shortMap(m.name)}
            </button>
          ))}
        </div>
        <div className="segmented" aria-label="Who with">
          <button aria-pressed={!arc.squad} onClick={() => set({ squad: false })}>
            Solo
          </button>
          <button aria-pressed={arc.squad} onClick={() => set({ squad: true })}>
            Squad
          </button>
        </div>
        <div className="segmented" aria-label="What for">
          <button aria-pressed={arc.trip === 'loot'} onClick={() => set({ trip: 'loot' })}>
            Looting
          </button>
          <button aria-pressed={arc.trip === 'fight'} onClick={() => set({ trip: 'fight' })}>
            Fighting
          </button>
        </div>
      </div>
      <div className="arc-monitor-scroll">
        <div className="arc-monitor-columns">
          <LookUp arc={arc} ceasefire={ceasefire} />
          <RaidCard conditions={here.map((s) => s.name)} />
          <ApproachCard
            ceasefire={ceasefire}
            freeBanned={here.some((s) => freeLoadout(s.name) === 'Not allowed')}
          />
          {here.map((s) => (
            <Card key={s.name} title={`${s.name} now`}>
              <p>{kitAdvice(s.name, freeLoadout(s.name)).text}</p>
            </Card>
          ))}
          <MapCard map={map} />
          <QuestsCard map={shortMap(map.name)} />
          <MachinesCard map={map.name} />
          <TipsCard squad={arc.squad} fight={arc.trip === 'fight' && !ceasefire} />
          <SellCard />
          <BuildCard />
          <EscapesCard />
        </div>
      </div>
    </>
  );
}

/** A few letters are enough. Without typing, it follows the screen reader. */
function LookUp({ arc, ceasefire }: { arc: ArcSettings; ceasefire: boolean }) {
  const live = useArcLive();
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<{ id: string; at: number } | null>(null);
  const hits = query.trim()
    ? searchArc(arcContent, query, 60)
        .flatMap((h) => (h.type === 'entry' ? [h.item] : []))
        .slice(0, 6)
    : [];
  const seen = live?.mode !== 'off' ? live?.seen : null;
  const newest = seen && (!picked || seen.at > picked.at) ? seen : picked;
  const entry = newest ? arcEntry(newest.id) : null;
  const pick = (e: ArcEntry) => {
    setPicked({ id: e.id, at: Date.now() });
    setQuery('');
  };
  return (
    <Card title="Look something up">
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && hits[0] && pick(hits[0])}
        placeholder="Two or three letters, then Enter"
        aria-label="Look something up"
      />
      <Smooth>
        <div style={{ display: 'grid', gap: 10 }}>
          {hits.map((e) => (
            <button key={e.id} className="tile arc-tile" onClick={() => pick(e)}>
              <EntryName entry={e} />
            </button>
          ))}
          {!hits.length && query.trim() && <p className="muted">Nothing matches that.</p>}
          {!query.trim() && entry && (
            <>
              <LookCard entry={entry} tier={newest === seen ? seen?.tier : null} full ceasefire={ceasefire} />
              <div style={{ display: 'flex', gap: 8 }}>
                {entry.kind === 'weapon' && arc.myGun !== entry.id && (
                  <button
                    className="btn"
                    onClick={() => void window.shotcaller.updateSettings({ arc: { myGun: entry.id } })}
                  >
                    I use this gun
                  </button>
                )}
                {arc.raid && sellValue(entry) > 0 && (
                  <button
                    className="btn"
                    onClick={() =>
                      void window.shotcaller.updateSettings({
                        arc: { raid: { ...arc.raid!, bag: arc.raid!.bag + sellValue(entry) } },
                      })
                    }
                  >
                    Put in my bag
                  </button>
                )}
                {arc.voice && (
                  <button
                    className="btn"
                    onClick={() =>
                      speak(
                        cardSpeech(
                          entry,
                          cardAnswers(arcContent.entries, entry, arc, hitsToKnock, ceasefire),
                        ),
                      )
                    }
                  >
                    Say it
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </Smooth>
    </Card>
  );
}

function MapCard({ map }: { map: ArcEntry }) {
  return (
    <Card title={map.name}>
      {['Where exits are', 'Where hatches are', 'High loot', 'Medium loot', 'Keys'].map((label) => {
        const value = fact(map, label);
        if (!value) return null;
        return (
          <div key={label} style={{ display: 'grid', gap: 4 }}>
            <b>{label.replace(/^Where (.)(.*) are$/, (_, a: string, b: string) => a.toUpperCase() + b)}</b>
            <ul className="arc-list">
              {value.split(label === 'Keys' ? ', ' : '; ').map((v) => (
                <li key={v}>{v}</li>
              ))}
            </ul>
          </div>
        );
      })}
    </Card>
  );
}

function QuestsCard({ map }: { map: string }) {
  const [done, setDone] = useState(readQuests);
  const save = (next: string[]) => {
    setDone(next);
    localStorage.setItem(QUESTS_KEY, JSON.stringify(next));
  };
  const open = questsOpen(QUESTS, done, map);
  const [query, setQuery] = useState('');
  const found = query.trim()
    ? QUESTS.filter((q) => q.name.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 6)
    : [];
  return (
    <Card title={`Quests for ${map}`}>
      {open.map((q) => (
        <label key={q.id} className="arc-step">
          <input type="checkbox" checked={false} onChange={() => save(questsDoneBy(QUESTS, q.name, done))} />
          <span>
            <b>{q.name}</b> <span className="muted">{q.group}</span>
            <span className="muted" style={{ display: 'block' }}>
              {fact(q, 'Steps')}
            </span>
          </span>
        </label>
      ))}
      {!open.length && <p className="muted">None that you could have now.</p>}
      <details>
        <summary>Already further along?</summary>
        <div style={{ display: 'grid', gap: 8, marginTop: 8 }}>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="The last quest you finished"
            aria-label="The last quest you finished"
          />
          {found.map((q) => (
            <button
              key={q.id}
              className="btn"
              onClick={() => {
                save(questsDoneBy(QUESTS, q.name, done));
                setQuery('');
              }}
            >
              Done with {q.name} and all before it
            </button>
          ))}
          {done.length > 0 && (
            <button className="btn" onClick={() => save([])}>
              Start over ({done.length} ticked)
            </button>
          )}
        </div>
      </details>
    </Card>
  );
}

function MachinesCard({ map }: { map: string }) {
  const here = machinesOn(arcContent.entries, map).filter(
    ({ machine }) => !/^(not a fight|cannot be fought)/i.test(fact(machine, 'Weak spot') ?? ''),
  );
  const usual = here.filter((h) => !h.sometimes);
  const sometimes = here.filter((h) => h.sometimes);
  const line = ({ machine, sometimes: when }: (typeof here)[number]) => (
    <div key={machine.id} style={{ fontSize: 13, lineHeight: 1.4 }}>
      <b>{machine.name}</b> <span className="muted">{machine.plainType}</span>
      <div>{fact(machine, 'Weak spot')}</div>
      {when && <div className="muted">{when}</div>}
    </div>
  );
  return (
    <Card title="Robots here, and where to shoot">
      <div className="arc-lights">
        <span>
          <i style={{ background: '#4aa8ff' }} />
          Blue: hasn’t seen you
        </span>
        <span>
          <i style={{ background: '#ffd84a' }} />
          Yellow: looking for you
        </span>
        <span>
          <i style={{ background: '#ff4d4d' }} />
          Red: attacking
        </span>
      </div>
      {usual.map(line)}
      {sometimes.length > 0 && (
        <details>
          <summary>Only sometimes ({sometimes.length})</summary>
          <div style={{ display: 'grid', gap: 8, marginTop: 8 }}>{sometimes.map(line)}</div>
        </details>
      )}
    </Card>
  );
}

function TipsCard({ squad, fight }: { squad: boolean; fight: boolean }) {
  const pick = (topic: string, n: number) => arcContent.tips.filter((t) => t.topic === topic).slice(0, n);
  const tips = [...pick(squad ? 'squad' : 'solo', 3), ...pick(fight ? 'pvp' : 'looting', 3)];
  return (
    <Card title={`${squad ? 'Squad' : 'Solo'}, ${fight ? 'fighting' : 'looting'}`}>
      <ul className="arc-list">
        {tips.map((t) => (
          <li key={t.id}>
            <b>{t.title}.</b> {t.text}
          </li>
        ))}
      </ul>
      <Terms text={tips.map((t) => t.text).join(' ')} />
    </Card>
  );
}

function SellCard() {
  return (
    <Card title="Safe to sell, best first">
      <ul className="arc-list">
        {SAFE_TO_SELL.map((e) => (
          <li key={e.id}>
            {e.name}: {sellValue(e).toLocaleString('en-US')} Coins
          </li>
        ))}
      </ul>
      <p className="muted" style={{ fontSize: 12 }}>
        No recipe, upgrade or quest in the guide needs these. Look anything else up at the top to see whether
        to keep it.
      </p>
    </Card>
  );
}
