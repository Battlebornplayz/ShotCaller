import {
  ARC_CARD_PARTS,
  ARC_COMPARE,
  type ArcCardPart,
  type ArcCompareTo,
  type ArcSettings,
} from '../../shared/arcRaiders';
import { ArcLook, LookCard } from './arcShared';
import { RegionPicker } from './conditions';
import { arcContent, arcEntry } from './content';

/** The choices for the gun card, with the card itself next to them. Shown on the first visit and in Options. */

const PARTS: Record<ArcCardPart, string> = {
  rank: 'Tier list opinion',
  sentence: 'What it’s good and bad at',
  bars: 'Number bars',
  use: 'How to use it',
  shop: 'Who sells it, and from which level',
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
  return (
    <div className="arc-setup">
      <div style={{ display: 'grid', gap: 12, alignContent: 'start' }}>
        <Choice
          label="Look"
          value={arc.look}
          options={[
            ['neon', 'Neon'],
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
        <Checks
          label="Show on the card"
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
          <LookCard entry={SAMPLE} bars />
        </ArcLook>
      </div>
    </div>
  );
}
