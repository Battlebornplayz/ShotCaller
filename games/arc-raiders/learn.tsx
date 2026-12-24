import { useContext } from 'react';
import { useSettings } from '../../src/hooks/useLive';
import { ArcLook, Card, EntryName } from './arcShared';
import { arcContent, arcEntry } from './content';

/** For the first weeks: when to leave Ceasefire, and which gun to learn on. */

/** After this many escapes the hub suggests a normal raid. Our own number. */
const READY = 3;

export function EscapesCard() {
  const settings = useSettings();
  if (!settings) return null;
  const { escapes } = settings.arc;
  const set = (n: number) => void window.shotcaller.updateSettings({ arc: { escapes: Math.max(0, n) } });
  return (
    <Card
      title={`Got out alive: ${escapes}`}
      right={
        <span style={{ display: 'flex', gap: 6 }}>
          <button className="btn" disabled={!escapes} onClick={() => set(escapes - 1)}>
            Undo
          </button>
          <button className="btn primary" onClick={() => set(escapes + 1)}>
            I got out
          </button>
        </span>
      }
    >
      <p>
        {escapes >= READY
          ? 'You know how to get out now. Try a normal raid with gear you don’t mind losing.'
          : `Learn in Ceasefire raids first. After ${READY - escapes} more ${READY - escapes === 1 ? 'escape' : 'escapes'}, try a normal raid.`}
      </p>
    </Card>
  );
}

const FIRST = arcEntry('weapon-il-toro');
const FIRST_TIPS = arcContent.tips.filter((t) => ['pvp-shotgun-body', 'pvp-range-fit'].includes(t.id));

/** Shotguns first: one hit does a lot, so aiming matters less. */
export function LearnGunCard({ onOpen }: { onOpen: (id: string) => void }) {
  const arc = useContext(ArcLook);
  if (!FIRST || arc.escapes >= 10) return null;
  return (
    <Card title="Learn this gun first">
      <button className="tile arc-tile" onClick={() => onOpen(FIRST.id)}>
        <EntryName entry={FIRST} size={18} />
        <span className="muted" style={{ fontSize: 12.5 }}>
          {FIRST.plainUse?.[0] ?? FIRST.summary}
        </span>
      </button>
      {FIRST_TIPS.map((t) => (
        <p key={t.id}>{t.text}</p>
      ))}
    </Card>
  );
}
