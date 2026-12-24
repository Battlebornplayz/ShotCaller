import { useEffect, useState } from 'react';
import { useArcLive, useSettings } from '../../src/hooks/useLive';
import { rankWords } from '../../shared/arcRaiders';
import { comparedToAverage, EntryName, ShopTag, WeaponBars } from './arcShared';
import { arcEntry } from './content';
import './arc.css';

/** Keep a card up this long after its name leaves the screen, so there's time to read it. */
const KEEP_MS = 8000;

/** The overlay card: what the thing you're looking at is, in plain words, and how a gun compares with the average. */
export function ArcLookPanel({ wide }: { wide: boolean }) {
  const live = useArcLive();
  const settings = useSettings();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  if (!live || !settings) return <div className="muted">Loading…</div>;
  if (live.mode === 'off')
    return (
      <div className="muted" style={{ fontSize: 12 }}>
        Want guns explained as you look at them? Turn on the screen reader in ShotCaller: ARC Raiders → Options.
      </div>
    );
  const seen = live.seen && now - live.seen.at < KEEP_MS ? live.seen : null;
  const entry = seen ? arcEntry(seen.id) : null;
  if (!seen || !entry)
    return (
      <div className="muted" style={{ fontSize: 12 }}>
        {live.mode === 'no-text' ? 'Windows’ text reader isn’t working on this PC.' : 'Look at a weapon or item.'}
      </div>
    );
  const compared = comparedToAverage(entry);
  const rank = rankWords(entry);
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      <EntryName entry={entry} tier={seen.tier} size={20} />
      <ShopTag entry={entry} level={settings.arc.level} />
      {rank && <div style={{ fontSize: 13, fontWeight: 700 }}>{rank}, says one tier list</div>}
      {compared && <div style={{ fontSize: 13, lineHeight: 1.4 }}>{compared}</div>}
      <div style={{ fontSize: 13, lineHeight: 1.4 }}>{entry.plainUse?.[0] ?? entry.summary}</div>
      {wide && <WeaponBars entry={entry} />}
    </div>
  );
}
