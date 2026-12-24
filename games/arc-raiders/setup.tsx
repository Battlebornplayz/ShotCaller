import {
  ARC_CARD_PARTS,
  ARC_COMPARE,
  ARC_CORNERS,
  ARC_GUN_TYPES,
  ARC_PRESETS,
  ARC_TOP_LINES,
  type ArcCardPart,
  type ArcCompareTo,
  type ArcCorner,
  type ArcSettings,
  type ArcTopLine,
} from '../../shared/arcRaiders';
import { useState } from 'react';
import { ArcLook, GUN_COLORS, LookCard } from './arcShared';
import { RegionPicker } from './conditions';
import { arcContent, arcEntry } from './content';
import { Smooth } from './Smooth';

/** The choices for the gun card, with the card itself next to them. Shown on the first visit and in Options. */

const PARTS: Record<ArcCardPart, string> = {
  sentence: 'What it’s good and bad at',
  bars: 'Number bars',
  use: 'How to use it',
  shop: 'Who sells it, and from which level',
};
const TOP: Record<ArcTopLine, string> = {
  score: 'One score from its real numbers',
  players: 'Good against players',
  robots: 'Good against robots',
  range: 'How close to get',
  sells: 'What it sells for',
  take: 'Take it or leave it',
};
const CORNERS: Record<ArcCorner, string> = {
  'top-left': 'Top left',
  'top-right': 'Top right',
  'bottom-left': 'Bottom left',
  'bottom-right': 'Bottom right',
};
const COMPARE: Record<ArcCompareTo, string> = {
  average: 'The average gun',
  type: 'Guns of the same type',
  top: 'The top-ranked guns',
  mine: 'The gun I use',
};
const GUNS = arcContent.entries
  .filter((e) => e.kind === 'weapon')
  .sort((a, b) => a.name.localeCompare(b.name));
const SAMPLE = arcEntry('weapon-stitcher') ?? GUNS[0];

function Choice<T extends string>({
  label,
  value,
  options,
  onPick,
}: {
  label: string;
  value: T;
  options: [T, string][];
  onPick: (v: T) => void;
}) {
  return (
    <div className="arc-choice">
      <b>{label}</b>
      <div className="segmented" style={{ justifySelf: 'start' }}>
        {options.map(([id, name]) => (
          <button key={id} aria-pressed={value === id} onClick={() => onPick(id)}>
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}

function Checks<T extends string>({
  label,
  all,
  names,
  on,
  onChange,
}: {
  label: string;
  all: readonly T[];
  names: Record<T, string>;
  on: T[];
  onChange: (v: T[]) => void;
}) {
  return (
    <fieldset className="arc-choice">
      <legend>{label}</legend>
      {all.map((id) => (
        <label key={id}>
          <input
            type="checkbox"
            checked={on.includes(id)}
            onChange={(e) => onChange(e.target.checked ? [...on, id] : on.filter((x) => x !== id))}
          />
          {names[id]}
        </label>
      ))}
    </fieldset>
  );
}

export function SetupFields({ arc }: { arc: ArcSettings }) {
  const set = (patch: Partial<ArcSettings>) => void window.shotcaller.updateSettings({ arc: patch });
  const [full, setFull] = useState(false);
  const sample = (arc.myGun && arcEntry(arc.myGun)) || SAMPLE;
  return (
    <div className="arc-setup">
      <div style={{ display: 'grid', gap: 12, alignContent: 'start' }}>
        <div className="arc-choice">
          <b>Start from a ready-made setup</b>
          <div className="arc-presets">
            {ARC_PRESETS.map((p) => (
              <button key={p.id} className="tile arc-tile" onClick={() => set(p.set)}>
                <b>{p.name}</b>
                <span className="muted" style={{ fontSize: 12 }}>
                  {p.about}
                </span>
              </button>
            ))}
          </div>
        </div>
        <Choice
          label="Look"
          value={arc.look}
          options={[
            ['sunset', 'Sunset'],
            ['plain', 'Plain'],
          ]}
          onPick={(look) => set({ look })}
        />
        <Choice
          label="Biggest on the card"
          value={arc.big}
          options={[
            ['name', 'The gun’s name'],
            ['type', 'What type it is'],
          ]}
          onPick={(big) => set({ big })}
        />
        <Choice
          label="Card size"
          value={arc.cardSize}
          options={[
            ['small', 'Small, a key opens the rest'],
            ['full', 'Everything right away'],
          ]}
          onPick={(cardSize) => set({ cardSize })}
        />
        <Choice
          label="Where the card sits"
          value={arc.corner}
          options={ARC_CORNERS.map((c) => [c, CORNERS[c]])}
          onPick={(corner) => set({ corner })}
        />
        <Checks
          label="On the small card"
          all={ARC_TOP_LINES}
          names={TOP}
          on={arc.top}
          onChange={(top) => set({ top })}
        />
        <Checks
          label="When you open it"
          all={ARC_CARD_PARTS}
          names={PARTS}
          on={arc.parts}
          onChange={(parts) => set({ parts })}
        />
        <Checks
          label="Compare with"
          all={ARC_COMPARE}
          names={COMPARE}
          on={arc.compare}
          onChange={(compare) => set({ compare })}
        />
        <label className="arc-choice">
          <b>The gun I use</b>
          <select
            value={arc.myGun ?? ''}
            onChange={(e) => set({ myGun: e.target.value || null })}
            style={{ justifySelf: 'start' }}
          >
            <option value="">None yet</option>
            {GUNS.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name} ({g.plainType})
              </option>
            ))}
          </select>
        </label>
        {arc.look === 'sunset' && (
          <details>
            <summary>Colors for each gun type</summary>
            <div className="arc-choice arc-colors" style={{ marginTop: 8 }}>
              {ARC_GUN_TYPES.map((t) => (
                <label key={t}>
                  <input
                    type="color"
                    value={arc.typeColors[t] ?? GUN_COLORS[t]}
                    onChange={(e) => set({ typeColors: { ...arc.typeColors, [t]: e.target.value } })}
                  />
                  {t}
                </label>
              ))}
            </div>
            <button className="btn" style={{ marginTop: 8 }} onClick={() => set({ typeColors: {} })}>
              Back to ShotCaller’s colors
            </button>
            <p className="muted" style={{ fontSize: 12 }}>
              The words get the type’s color. The border shows the rarity.
            </p>
          </details>
        )}
        <div className="arc-choice">
          <b>Live map conditions, for the server region</b>
          <span style={{ justifySelf: 'start' }}>
            <RegionPicker region={arc.region} />
          </span>
          <span className="muted" style={{ fontSize: 12 }}>
            Shows which map has Ceasefire. Looks the schedule up on MetaForge every few hours while ARC
            Raiders pages are open.
          </span>
        </div>
      </div>
      <div style={{ display: 'grid', gap: 6, alignContent: 'start' }}>
        <span className="muted" style={{ fontSize: 12 }}>
          Preview
        </span>
        <ArcLook value={arc}>
          <Smooth>
            <LookCard entry={sample} full={full || arc.cardSize === 'full'} />
          </Smooth>
        </ArcLook>
        {arc.cardSize === 'small' && (
          <button className="btn" style={{ justifySelf: 'start' }} onClick={() => setFull(!full)}>
            {full ? 'Make it small again' : 'Open it, like the key does'}
          </button>
        )}
      </div>
    </div>
  );
}
