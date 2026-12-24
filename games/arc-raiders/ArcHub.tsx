import { useContext, useEffect, useMemo, useState, type CSSProperties } from 'react';
import {
  ARC_KINDS,
  ARC_TOPICS,
  DEFAULT_ARC_SETTINGS,
  rankWords,
  searchArc,
  unlockId,
  unlocksAt,
  type ArcEntry,
  type ArcGuide,
  type ArcHit,
  type ArcKind,
  type ArcLevel,
  type ArcLiveState,
  type ArcLoadout,
  type ArcQuestion,
  type ArcTip,
  type ArcTopic,
  type ArcUnlock,
} from '../../shared/arcRaiders';
import type { DisplayInfo } from '../../shared/types';
import { AiChatPanel } from '../../src/components/AiChat';
import { useArcLive, useSettings } from '../../src/hooks/useLive';
import {
  ArcLook,
  Card,
  CheckedTag,
  Compared,
  EntryName,
  EntryTag,
  FactTag,
  rarityColor,
  ScoreParts,
  ShopTag,
  Sources,
} from './arcShared';
import { ConditionsCard } from './conditions';
import { EscapesCard, LearnGunCard } from './learn';
import { AdviceFields, BuildCard } from './raid';
import { Terms } from './terms';
import { SetupFields } from './setup';
import { ARC_CREDIT_LINKS, arcContent, arcEntry, ARC_RULES_URL, factCheckedOn, shotsFor } from './content';
import './arc.css';

/** ARC Raiders section of the game page: guides to follow, a searchable encyclopedia, tips, and the screen reader. */

type Tab = 'start' | 'browse' | 'tips' | 'questions' | 'loadouts' | 'ask' | 'options';

const KINDS = (Object.keys(ARC_KINDS) as ArcKind[]).filter((k) =>
  arcContent.entries.some((e) => e.kind === k),
);
const TABS: [Tab, string][] = [
  ['start', 'Start here'],
  ...(KINDS.length ? [['browse', 'Look up'] as [Tab, string]] : []),
  ['tips', 'Tips'],
  ...(arcContent.faq.length ? [['questions', 'Questions'] as [Tab, string]] : []),
  ...(arcContent.loadouts.length ? [['loadouts', 'Loadouts'] as [Tab, string]] : []),
  ['ask', 'Ask AI'],
  ['options', 'Options'],
];

export function ArcHub() {
  const [tab, setTab] = useState<Tab>('start');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const live = useArcLive();
  const arc = useSettings()?.arc ?? DEFAULT_ARC_SETTINGS;
  const level = arc.level;
  const entry = open ? arcEntry(open) : null;

  return (
    <ArcLook value={arc}>
      <div className={`arc${arc.look === 'sunset' ? ' sunset' : ''}`}>
        <div className="arc-top">
          <div className="segmented">
            {TABS.map(([id, label]) => (
              <button
                key={id}
                aria-pressed={tab === id && !query}
                onClick={() => {
                  setTab(id);
                  setQuery('');
                  setOpen(null);
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(null);
            }}
            placeholder="Search guns, enemies, items, tips…"
            aria-label="Search the ARC Raiders guide"
          />
        </div>

        {entry ? (
          <EntryPage entry={entry} level={level} onBack={() => setOpen(null)} />
        ) : query.trim() ? (
          <Results query={query} level={level} onOpen={setOpen} />
        ) : tab === 'start' ? (
          <StartTab live={live} onOpen={setOpen} onOptions={() => setTab('options')} />
        ) : tab === 'browse' ? (
          <BrowseTab level={level} onOpen={setOpen} />
        ) : tab === 'tips' ? (
          <TipsTab />
        ) : tab === 'questions' ? (
          <div className="arc-grid">
            {arcContent.faq.map((q) => (
              <QuestionTile key={q.id} question={q} />
            ))}
          </div>
        ) : tab === 'loadouts' ? (
          <div className="arc-grid">
            {arcContent.loadouts.map((l) => (
              <LoadoutTile key={l.id} loadout={l} />
            ))}
          </div>
        ) : tab === 'ask' ? (
          <AiChatPanel page="ARC Raiders" />
        ) : (
          <OptionsTab live={live} />
        )}

        <div className="muted" style={{ fontSize: 12 }}>
          {arcContent.gameVersion
            ? `Written for ${arcContent.gameVersion}`
            : 'Written from the sources on each card'}
          {arcContent.checkedOn ? ` on ${arcContent.checkedOn}` : ''}
          {factCheckedOn ? `, fact-check last updated ${factCheckedOn}` : ''}. The game changes often, so
          trust the game over this page.
        </div>
      </div>
    </ArcLook>
  );
}

// ---------------------------------------------------------------------------------------------
// Start here

const DONE_KEY = 'sc.arc.steps';

function readDone(): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(DONE_KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function StartTab({
  live,
  onOpen,
  onOptions,
}: {
  live: ArcLiveState | null;
  onOpen: (id: string) => void;
  onOptions: () => void;
}) {
  const [done, setDone] = useState(readDone);
  const [advanced, setAdvanced] = useState(false);
  const toggle = (key: string) => {
    const next = done.includes(key) ? done.filter((k) => k !== key) : [...done, key];
    setDone(next);
    localStorage.setItem(DONE_KEY, JSON.stringify(next));
  };
  const arc = useContext(ArcLook);
  const loaded = useSettings() !== null;
  const seen = live?.seen ? arcEntry(live.seen.id) : null;
  const patch = arcContent.patches[0];
  const guides = arcContent.guides.filter((g) => (g.level === 'advanced') === advanced);
  const hasAdvanced = arcContent.guides.some((g) => g.level === 'advanced');

  return (
    <>
      {loaded && !arc.setupDone && (
        <Card title="Set it up your way">
          <SetupFields arc={arc} />
          <div>
            <button
              className="btn primary"
              onClick={() => void window.shotcaller.updateSettings({ arc: { setupDone: true } })}
            >
              Looks good
            </button>
          </div>
          <p className="muted">You can change all of this later in Options.</p>
        </Card>
      )}
      {live?.mode === 'off' && (
        <Card title="Have ShotCaller explain what you look at">
          <p>Look at a gun in game and the overlay says what type it is and how it compares.</p>
          <div>
            <button className="btn primary" onClick={onOptions}>
              Read the rules and turn it on
            </button>
          </div>
        </Card>
      )}
      {seen && live?.seen && (
        <Card title="Last thing you looked at">
          <button className="tile arc-tile" onClick={() => onOpen(seen.id)}>
            <EntryName entry={seen} tier={live.seen.tier} size={16} />
          </button>
        </Card>
      )}
      <ConditionsCard region={arc.region} />
      <EscapesCard />
      <LearnGunCard onOpen={onOpen} />
      <BuildCard />
      <LevelCard />
      {hasAdvanced && (
        <div className="segmented" style={{ justifySelf: 'start' }}>
          <button aria-pressed={!advanced} onClick={() => setAdvanced(false)}>
            New to the game
          </button>
          <button aria-pressed={advanced} onClick={() => setAdvanced(true)}>
            Getting better
          </button>
        </div>
      )}
      {guides.map((g) => (
        <GuideCard key={g.id} guide={g} done={done} onToggle={toggle} />
      ))}
      {patch && (
        <Card
          title={`What’s new: ${patch.title ?? patch.version}`}
          right={<span className="muted">{patch.date}</span>}
        >
          <ul className="arc-list">
            {patch.changes.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
          <Sources ids={patch.sources} />
        </Card>
      )}
    </>
  );
}

function LevelInput() {
  const level = useSettings()?.arc.level ?? null;
  return (
    <input
      key={level}
      inputMode="numeric"
      style={{ width: 80 }}
      defaultValue={level ?? ''}
      placeholder="Level"
      aria-label="Your level"
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      onBlur={(e) => {
        const n = Number(e.target.value);
        const next = e.target.value.trim() && Number.isInteger(n) && n > 0 ? n : null;
        if (next !== level) void window.shotcaller.updateSettings({ arc: { level: next } });
      }}
    />
  );
}

/** What opens next at the player's level, and what already has. */
function LevelCard() {
  const level = useSettings()?.arc.level ?? null;
  if (!arcContent.unlocks.length) return null;
  const { open, next } = unlocksAt(arcContent.unlocks, level ?? 0);
  const list = (unlocks: ArcUnlock[]) => (
    <ul className="arc-list">
      {unlocks.map((u) => (
        <li key={u.what}>
          {u.what} <CheckedTag id={unlockId(u)} />
        </li>
      ))}
    </ul>
  );
  return (
    <Card title="Your level" right={<LevelInput />}>
      {level === null && (
        <p className="muted">
          Type in your level to see what it opens. ShotCaller doesn’t read it from the game.
        </p>
      )}
      {next.length > 0 && (
        <>
          <b>Opens at level {next[0].level}</b>
          {list(next)}
        </>
      )}
      {open.length > 0 && (
        <details>
          <summary>Already open at your level</summary>
          {list(open)}
        </details>
      )}
      <p className="muted" style={{ fontSize: 12 }}>
        Trader levels come from one site, so check the lock in the game.
      </p>
      <Sources ids={[...new Set(next.flatMap((u) => u.sources))]} />
    </Card>
  );
}

function GuideCard({
  guide,
  done,
  onToggle,
}: {
  guide: ArcGuide;
  done?: string[];
  onToggle?: (key: string) => void;
}) {
  const key = (i: number) => `${guide.id}:${i}`;
  const count = done ? guide.steps.filter((_, i) => done.includes(key(i))).length : 0;
  return (
    <Card
      title={guide.title}
      right={
        done && (
          <span className="muted" style={{ fontSize: 12 }}>
            {count} of {guide.steps.length} done
          </span>
        )
      }
    >
      <p className="muted">{guide.summary}</p>
      {guide.steps.map((s, i) => {
        const isDone = !!done?.includes(key(i));
        return (
          <label key={s.title} className={`arc-step${isDone ? ' done' : ''}`}>
            {onToggle ? (
              <input type="checkbox" checked={isDone} onChange={() => onToggle(key(i))} />
            ) : (
              <b>{i + 1}</b>
            )}
            <span>
              <b>{s.title}</b>
              <span className="muted" style={{ display: 'block' }}>
                {s.text}
              </span>
            </span>
          </label>
        );
      })}
      <Terms text={guide.steps.map((s) => `${s.title} ${s.text}`).join(' ')} />
      <CheckedTag id={guide.id} />
      <Sources ids={guide.sources} />
    </Card>
  );
}

// ---------------------------------------------------------------------------------------------
// Look up

function EntryTile({
  entry,
  level,
  onOpen,
}: {
  entry: ArcEntry;
  level: number | null;
  onOpen: (id: string) => void;
}) {
  return (
    <button
      className={`tile arc-tile${rarityColor(entry) ? ' rarity' : ''}`}
      style={{ '--rarity': rarityColor(entry) } as CSSProperties}
      onClick={() => onOpen(entry.id)}
    >
      <EntryName entry={entry} />
      <ShopTag entry={entry} level={level} />
      <span className="muted" style={{ fontSize: 12.5, lineHeight: 1.4 }}>
        {entry.plainUse?.[0] ?? entry.summary}
      </span>
    </button>
  );
}

function BrowseTab({ level, onOpen }: { level: number | null; onOpen: (id: string) => void }) {
  const [kind, setKind] = useState<ArcKind>(KINDS[0]);
  const [group, setGroup] = useState('');
  const list = arcContent.entries.filter((e) => e.kind === kind);
  const groupOf = (e: ArcEntry) => (kind === 'weapon' ? e.plainType : e.group) ?? '';
  const groups = [...new Set(list.map(groupOf).filter(Boolean))].sort();
  return (
    <>
      <div className="arc-top">
        <div className="segmented" style={{ flexWrap: 'wrap' }}>
          {KINDS.map((k) => (
            <button
              key={k}
              aria-pressed={kind === k}
              onClick={() => {
                setKind(k);
                setGroup('');
              }}
            >
              {ARC_KINDS[k]}
            </button>
          ))}
        </div>
        {groups.length > 1 && (
          <select value={group} onChange={(e) => setGroup(e.target.value)} aria-label="Type">
            <option value="">All types</option>
            {groups.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
        )}
      </div>
      <div className="arc-grid">
        {list
          .filter((e) => !group || groupOf(e) === group)
          .map((e) => (
            <EntryTile key={e.id} entry={e} level={level} onOpen={onOpen} />
          ))}
      </div>
    </>
  );
}

function ShotsTable({ entry }: { entry: ArcEntry }) {
  const all = shotsFor(entry);
  if (!all.length) return null;
  return (
    <div style={{ display: 'grid', gap: 6 }}>
      {all.map((shots) => (
        <table key={shots.gun} className="arc-shots">
          <thead>
            <tr>
              <th scope="col">
                Hits to knock a player{shots.gun === entry.name ? '' : shots.gun.slice(entry.name.length)}
              </th>
              <th scope="col">Body</th>
              <th scope="col">Head</th>
            </tr>
          </thead>
          <tbody>
            {(
              [
                ['No shield', shots.noShield],
                ['Light shield', shots.light],
                ['Medium shield', shots.medium],
                ['Heavy shield', shots.heavy],
              ] as const
            ).map(([label, hits]) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                <td>{hits.body}</td>
                <td>{hits.head}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ))}
      <p className="muted" style={{ fontSize: 12 }}>
        Worked out from wiki numbers, not tested in game: tier I gun, not amplified unless it says so, full
        health and shield.
        {entry.group === 'Shotgun' ? ' Assumes every pellet hits.' : ''}
      </p>
    </div>
  );
}

function EntryPage({ entry, level, onBack }: { entry: ArcEntry; level: number | null; onBack: () => void }) {
  const arc = useContext(ArcLook);
  const isGun = entry.kind === 'weapon';
  // Sentences read better one under the other; short numbers sit in columns.
  const prose = !!entry.facts && entry.facts.filter((f) => f.value.length > 60).length > 1;
  return (
    <Card
      right={
        <button className="btn" onClick={onBack}>
          Back
        </button>
      }
    >
      <EntryName entry={entry} size={26} />
      <EntryTag entry={entry} />
      <ShopTag entry={entry} level={level} />
      {!!entry.plainUse?.length && (
        <ul className="arc-list">
          {entry.plainUse.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      )}
      {entry.summary && <p>{entry.summary}</p>}
      <Terms
        text={[entry.summary, ...(entry.plainUse ?? []), ...(entry.tips ?? [])].join(' ')}
        except={entry.name}
      />
      {isGun && (
        <>
          <ScoreParts entry={entry} />
          <Compared entry={entry} sentences="full" bars />
          <p className="muted" style={{ fontSize: 12 }}>
            The middle line is what it’s compared with. Right is better, left is worse. All guns at tier I.
            “Top-ranked” goes by one site’s tier list.
          </p>
          <div>
            <button
              className="btn"
              disabled={arc.myGun === entry.id}
              onClick={() => void window.shotcaller.updateSettings({ arc: { myGun: entry.id } })}
            >
              {arc.myGun === entry.id ? 'This is the gun you use' : 'I use this gun'}
            </button>
          </div>
        </>
      )}
      <ShotsTable entry={entry} />
      {entry.rank && (
        <div style={{ display: 'grid', gap: 4 }}>
          <span>
            <b>{rankWords(entry) ?? 'Ranked'}</b>: {entry.rank.tier} on one site’s tier list, which is its
            opinion
          </span>
          <Sources ids={entry.rank.sources} />
        </div>
      )}
      {!!entry.facts?.length && (
        <dl className="arc-facts">
          {entry.facts.map((f, i) => (
            <div key={i} className={prose ? 'wide' : undefined}>
              <dt>{f.label}</dt>
              <dd>
                {f.value} <FactTag entry={entry} field={f.label} />
              </dd>
            </div>
          ))}
        </dl>
      )}
      {!!entry.tips?.length && (
        <ul className="arc-list">
          {entry.tips.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      )}
      {entry.kind === 'enemy' && entry.facts?.some((f) => f.label === 'Danger') && (
        <p className="muted" style={{ fontSize: 12 }}>
          The danger rating is ShotCaller’s own judgment from the sources.
        </p>
      )}
      {entry.facts?.some((f) => f.label === 'Keep or recycle') && (
        <p className="muted" style={{ fontSize: 12 }}>
          Keep or recycle is ShotCaller’s own working, from recipes, upgrades and quests. Item numbers are
          mostly from November 2026.
        </p>
      )}
      <Sources ids={entry.sources} />
    </Card>
  );
}

// ---------------------------------------------------------------------------------------------
// Tips, loadouts, search results

function TipTile({ tip }: { tip: ArcTip }) {
  return (
    <div className="tile arc-tile">
      <b style={{ fontSize: 14 }}>{tip.title}</b>
      <span style={{ fontSize: 13, lineHeight: 1.45 }}>{tip.text}</span>
      <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
        <span className="muted" style={{ fontSize: 12 }}>
          {ARC_TOPICS[tip.topic]}
        </span>
        <CheckedTag id={tip.id} own={tip.checked} />
      </span>
      <Sources ids={tip.sources} times={tip.times} />
    </div>
  );
}

function QuestionTile({ question: q }: { question: ArcQuestion }) {
  return (
    <div className="tile arc-tile">
      <b style={{ fontSize: 14 }}>{q.question}</b>
      <span style={{ fontSize: 13, lineHeight: 1.45 }}>{q.answer}</span>
      <CheckedTag id={q.id} own={q.checked} />
      <Sources ids={q.sources} />
    </div>
  );
}

function LoadoutTile({ loadout }: { loadout: ArcLoadout }) {
  return (
    <div className="tile arc-tile">
      <b style={{ fontSize: 14 }}>{loadout.name}</b>
      <span className="muted" style={{ fontSize: 13 }}>
        {loadout.purpose}
      </span>
      <ul className="arc-list">
        {loadout.items.map((i) => (
          <li key={i}>{i}</li>
        ))}
      </ul>
      {loadout.notes && <span style={{ fontSize: 13 }}>{loadout.notes}</span>}
      <CheckedTag id={loadout.id} />
      <Sources ids={loadout.sources} />
    </div>
  );
}

function TipsTab() {
  const [topic, setTopic] = useState<ArcTopic | ''>('');
  const [level, setLevel] = useState<ArcLevel | ''>('');
  const topics = (Object.keys(ARC_TOPICS) as ArcTopic[]).filter((t) =>
    arcContent.tips.some((x) => x.topic === t),
  );
  const list = arcContent.tips.filter((t) => (!topic || t.topic === topic) && (!level || t.level === level));
  return (
    <>
      <div className="arc-top">
        <select value={topic} onChange={(e) => setTopic(e.target.value as ArcTopic | '')} aria-label="Topic">
          <option value="">All topics</option>
          {topics.map((t) => (
            <option key={t} value={t}>
              {ARC_TOPICS[t]}
            </option>
          ))}
        </select>
        {arcContent.tips.some((t) => t.level === 'advanced') && (
          <div className="segmented">
            {(
              [
                ['', 'All'],
                ['beginner', 'Beginner'],
                ['advanced', 'Advanced'],
              ] as [ArcLevel | '', string][]
            ).map(([id, label]) => (
              <button key={label} aria-pressed={level === id} onClick={() => setLevel(id)}>
                {label}
              </button>
            ))}
          </div>
        )}
        <span className="muted" style={{ fontSize: 12 }}>
          {list.length} tips
        </span>
      </div>
      {list.length ? (
        <div className="arc-grid">
          {list.map((t) => (
            <TipTile key={t.id} tip={t} />
          ))}
        </div>
      ) : (
        <div className="card muted">No tips for that yet.</div>
      )}
    </>
  );
}

function Results({
  query,
  level,
  onOpen,
}: {
  query: string;
  level: number | null;
  onOpen: (id: string) => void;
}) {
  const hits = useMemo(() => searchArc(arcContent, query), [query]);
  if (!hits.length) return <div className="card muted">Nothing in the guide matches “{query.trim()}”.</div>;
  const tile = (h: ArcHit) => {
    switch (h.type) {
      case 'entry':
        return <EntryTile key={h.item.id} entry={h.item} level={level} onOpen={onOpen} />;
      case 'tip':
        return <TipTile key={h.item.id} tip={h.item} />;
      case 'loadout':
        return <LoadoutTile key={h.item.id} loadout={h.item} />;
      case 'question':
        return <QuestionTile key={h.item.id} question={h.item} />;
      case 'guide':
        return <GuideCard key={h.item.id} guide={h.item} />;
      case 'term':
        return (
          <div key={h.item.term} className="tile arc-tile">
            <b>{h.item.term}</b>
            <span style={{ fontSize: 13 }}>{h.item.meaning}</span>
            <Sources ids={h.item.sources} />
          </div>
        );
    }
  };
  return <div className="arc-grid">{hits.map(tile)}</div>;
}

// ---------------------------------------------------------------------------------------------
// Options

const MODE_TEXT: Record<ArcLiveState['mode'], string> = {
  off: 'Off',
  'no-game': 'Waiting for ARC Raiders to start',
  'not-front': 'Waiting for ARC Raiders to be in front',
  watching: 'Reading the screen',
  'no-text': 'Can’t read the screen on this PC',
};

function OptionsTab({ live }: { live: ArcLiveState | null }) {
  const settings = useSettings();
  const [displays, setDisplays] = useState<DisplayInfo[]>([]);
  useEffect(() => void window.shotcaller.getDisplays().then(setDisplays), []);
  if (!settings) return <div className="card muted">Loading…</div>;
  const { arc, hotkeys } = settings;
  const set = (patch: Partial<typeof arc>) => void window.shotcaller.updateSettings({ arc: patch });
  return (
    <>
      <Card title="Explain what I’m looking at">
        <p>
          ShotCaller takes a screenshot about once a second while ARC Raiders is in front, reads the names on
          it on this PC, and shows the plain-words card in the overlay. It never touches the game’s memory,
          files or logs, and never presses anything.
        </p>
        <p>
          <b>What the rules say:</b> Embark allows overlays and game assistants “only if they do not interfere
          with gameplay or offer an unfair advantage”. It hasn’t approved ShotCaller, and it says to leave a
          program off if you’re not sure. Bans can cover every Embark game.
        </p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn" onClick={() => void window.shotcaller.openExternal(ARC_RULES_URL)}>
            Embark’s rules
          </button>
          <button
            className={`btn${arc.screenReader ? '' : ' primary'}`}
            onClick={() => set({ screenReader: !arc.screenReader })}
          >
            {arc.screenReader ? 'Turn off the screen reader' : 'I understand, turn it on'}
          </button>
        </div>
        <p className="muted">
          {live ? MODE_TEXT[live.mode] : ''}
          {live?.mode === 'watching' && live.readMs !== null ? ` · last read took ${live.readMs} ms` : ''}
        </p>
        <p className="muted">Needs Windows, and ARC Raiders set to borderless or windowed.</p>
      </Card>

      <Card title="How it looks">
        <SetupFields arc={arc} />
      </Card>

      <Card title="Advice">
        <AdviceFields />
      </Card>

      <Card title="Second screen">
        <p>
          A page with exits, loot, quests, robots and a quick look-up. It opens on your other screen when ARC
          Raiders starts.
        </p>
        <label style={{ display: 'flex', gap: 10, alignItems: 'center', fontSize: 13.5 }}>
          <input
            type="checkbox"
            checked={arc.monitor.on}
            onChange={(e) => set({ monitor: { ...arc.monitor, on: e.target.checked } })}
          />
          Open it with the game
        </label>
        {displays.length > 1 && (
          <select
            value={arc.monitor.displayId ?? ''}
            onChange={(e) =>
              set({ monitor: { ...arc.monitor, displayId: e.target.value ? Number(e.target.value) : null } })
            }
            style={{ justifySelf: 'start' }}
            aria-label="Which screen"
          >
            <option value="">The screen that isn’t the main one</option>
            {displays.map((d) => (
              <option key={d.id} value={d.id}>
                {d.label} ({d.width}×{d.height}){d.primary ? ', main' : ''}
              </option>
            ))}
          </select>
        )}
        <div>
          <button className="btn" onClick={() => void window.shotcaller.showArcMonitor()}>
            Open it now
          </button>
        </div>
      </Card>

      <Card title="Say it out loud">
        <label style={{ display: 'flex', gap: 10, alignItems: 'center', fontSize: 13.5 }}>
          <input type="checkbox" checked={arc.voice} onChange={(e) => set({ voice: e.target.checked })} />
          Read the card out loud when I press {hotkeys.arcSay || 'its key (none set)'}
        </label>
        <p className="muted">
          It never talks by itself. {hotkeys.arcCard || 'The other key (none set)'} opens the full card.
          Change the keys in Settings → Hotkeys.
        </p>
      </Card>

      <Card title="Your level" right={<LevelInput />}>
        <p className="muted">
          Shows what traders sell you and what opens next. Ask AI takes it into account too.
        </p>
      </Card>

      <Card title="Credits">
        <p>
          Item, weapon, recipe, map and quest data comes from the ARC Raiders Wiki, MetaForge, djuvinall’s
          arc-raiders-data (CC BY-SA 4.0), RaidTheory and arctracker.io (MIT), and Billypl’s ARC Crafting
          Atlas. Tier opinions are from ratwatch.gg. Every card links its own sources.
        </p>
        <div className="row" style={{ justifyContent: 'flex-start' }}>
          <button
            className="btn"
            onClick={() => void window.shotcaller.openExternal(ARC_CREDIT_LINKS.metaforge)}
          >
            MetaForge
          </button>
          <button className="btn" onClick={() => void window.shotcaller.openExternal(ARC_CREDIT_LINKS.wiki)}>
            ARC Raiders Wiki
          </button>
        </div>
      </Card>

      {arc.screenReader && (
        <Card title="Check the reader">
          <p className="muted">
            The words it read last. If a gun’s name is here but no card showed up, the name isn’t in the guide
            or was misread.
          </p>
          <p>{live?.lines.length ? live.lines.join(' · ') : 'Nothing read yet.'}</p>
          <label style={{ display: 'flex', gap: 10, alignItems: 'center', fontSize: 13.5 }}>
            <input
              type="checkbox"
              checked={arc.recorder}
              onChange={(e) => set({ recorder: e.target.checked })}
            />
            Save a picture every 10 seconds to help improve the reader (stays on this PC, 200 at most,{' '}
            {live?.shots ?? 0} saved)
          </label>
          <div>
            <button className="btn" onClick={() => void window.shotcaller.openArcShots()}>
              Open the pictures folder
            </button>
          </div>
        </Card>
      )}
    </>
  );
}
