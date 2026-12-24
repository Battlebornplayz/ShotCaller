import {
  applyVerdicts,
  arcStatus,
  entryFields,
  fieldStatus,
  mergeArcContent,
  type ArcChecked,
  type ArcContent,
  type ArcEntry,
  type ArcShopItem,
  type ArcVerdict,
} from '../../shared/arcRaiders';
import beginner from './content/beginner.json';
import data from './content/data.json';
import enemies from './content/enemies.json';
import faq from './content/faq.json';
import levels from './content/levels.json';
import mapsQuests from './content/maps-quests.json';
import pro from './content/pro.json';
import progression from './content/progression.json';
import pvp from './content/pvp.json';
import shots from './content/shots.json';
import verdicts from './content/verdicts.json';

/**
 * Everything the ARC Raiders guide knows, checked by `npm run test:arc`. No React here: the main process uses it too.
 * The focused files come before the general game data, so their version of an enemy, map or quest wins, and player-fight tips come before the general pro ones.
 */
const everything: ArcContent = mergeArcContent([
  enemies,
  mapsQuests,
  data,
  beginner,
  pvp,
  pro,
  progression,
  faq,
] as unknown as Partial<ArcContent>[]);

const allVerdicts = verdicts.verdicts as unknown as ArcVerdict[];
const verdictsById = new Map<string, ArcVerdict[]>();
for (const v of allVerdicts) verdictsById.set(v.id, [...(verdictsById.get(v.id) ?? []), v]);
export const factCheckedOn = verdicts.checkedOn as string | null;

/** "None listed" and the like say nothing, so they aren't shown. */
const SAYS_NOTHING = /^(none|none listed|none marked|not listed|no change listed|not rated)$/i;

/** What the hub, overlay and Ask AI show: everything the fact-check didn't find wrong or out of date. */
const checked = applyVerdicts(everything, allVerdicts);
export const arcContent: ArcContent = {
  ...checked,
  entries: checked.entries.map((e) => ({ ...e, facts: e.facts?.filter((f) => !SAYS_NOTHING.test(f.value)) })),
};

/** From one site only, so always shown as something to check in the game. */
export const arcShop: ArcShopItem[] = levels.traderItems;

const about = (id: string) => verdictsById.get(id) ?? [];
export const statusOf = (id: string, own?: ArcChecked) => arcStatus(about(id), own);
export const entryStatus = (e: ArcEntry) => arcStatus(about(e.id), undefined, entryFields(e));
export const factStatus = (e: ArcEntry, field: string) => fieldStatus(about(e.id), field);
export const verdictNote = (id: string, field: string | null = null) =>
  about(id).find((v) => v.field === field)?.note ?? null;

/** Hits to knock a full-health player, by shield. Worked out from wiki numbers for tier I guns. */
export const arcShots = shots.rows;
/** One row, or more when an amplification changes it ("Il Toro with Slug Rounds"). */
export const shotsFor = (e: ArcEntry) =>
  e.kind === 'weapon' ? arcShots.filter((r) => r.gun === e.name || r.gun.startsWith(`${e.name} with `)) : [];

/** Body hits to knock someone with a light shield. */
export const hitsToKnock = (e: ArcEntry): number | null =>
  arcShots.find((r) => r.gun === e.name)?.light.body ?? null;

/** Embark's own answer on overlays and game assistants. */
export const ARC_RULES_URL =
  'https://id.embark.games/arc-raiders/support/faq/167-common-anti-cheat-questions';

export const ARC_CREDIT_LINKS = {
  metaforge: 'https://metaforge.app/arc-raiders',
  wiki: 'https://arcraiders.wiki/',
};

export const arcEntry = (id: string) => arcContent.entries.find((e) => e.id === id) ?? null;
export const arcSources = (ids: string[]) =>
  ids.flatMap((id) => arcContent.sources.find((s) => s.id === id) ?? []);
