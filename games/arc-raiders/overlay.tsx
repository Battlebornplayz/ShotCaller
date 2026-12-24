import { useEffect, useState } from 'react';
import type { Settings } from '../../shared/types';
import { cardAnswers, cardSpeech } from '../../shared/arcCard';
import { useArcLive, useSettings } from '../../src/hooks/useLive';
import { useOverlayActions } from '../overlayActions';
import { ArcLook, LookCard } from './arcShared';
import { CeasefireLine, useCeasefireOnMap } from './conditions';
import { arcContent, arcEntry, hitsToKnock } from './content';
import { speak } from './speak';
import './arc.css';

/** Keep a card up this long after its name leaves the screen, so there's time to read it. */
const KEEP_MS = 8000;

/** The overlay card: what the thing you're looking at is, in plain words, small until you press the key. */
export function ArcLookPanel({ wide, hotkeys }: { wide: boolean; hotkeys: Settings['hotkeys'] | null }) {
  const live = useArcLive();
  const settings = useSettings();
  const [now, setNow] = useState(() => Date.now());
  /** The key flips whichever size the player starts with. */
  const [flipped, setFlipped] = useState(false);
  const ceasefire = useCeasefireOnMap(settings?.arc.region ?? null, settings?.arc.map ?? null);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const arc = settings?.arc;
  const seen = live && live.mode !== 'off' && live.seen && now - live.seen.at < KEEP_MS ? live.seen : null;
  const entry = seen ? arcEntry(seen.id) : null;
  useOverlayActions((action) => {
    if (action === 'arcCard') setFlipped((f) => !f);
    if (action === 'arcSay' && arc?.voice)
      speak(
        entry
          ? cardSpeech(entry, cardAnswers(arcContent.entries, entry, arc, hitsToKnock, ceasefire))
          : 'I don’t see anything I know right now.',
      );
  });
  if (!live || !arc) return <div className="muted">Loading…</div>;
  const full = wide || (arc.cardSize === 'full') !== flipped;
  const key = hotkeys?.arcCard;
  return (
    <ArcLook value={arc}>
      <div style={{ display: 'grid', gap: 8 }}>
        {seen && entry ? (
          <LookCard
            entry={entry}
            tier={seen.tier}
            full={full}
            ceasefire={ceasefire}
            hint={!wide && key ? `${key} for ${full ? 'less' : 'everything'}` : null}
          />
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
