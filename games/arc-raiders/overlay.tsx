import { useEffect, useState } from 'react';
import { useArcLive, useSettings } from '../../src/hooks/useLive';
import { ArcLook, LookCard } from './arcShared';
import { CeasefireLine } from './conditions';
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
  const { arc } = settings;
  const seen = live.mode !== 'off' && live.seen && now - live.seen.at < KEEP_MS ? live.seen : null;
  const entry = seen ? arcEntry(seen.id) : null;
  return (
    <ArcLook value={arc}>
      <div style={{ display: 'grid', gap: 8 }}>
        {seen && entry ? (
          <LookCard entry={entry} tier={seen.tier} bars={wide} />
        ) : (
          <>
            <CeasefireLine region={arc.region} />
            <div className="muted" style={{ fontSize: 12 }}>
              {live.mode === 'off'
                ? 'Want guns explained as you look at them? Turn on the screen reader in ShotCaller: ARC Raiders → Options.'
                : live.mode === 'no-text'
                  ? 'Windows’ text reader isn’t working on this PC.'
                  : 'Look at a weapon or item.'}
            </div>
          </>
        )}
      </div>
    </ArcLook>
  );
}
