import { applyVerdicts, arcStatus, mergeArcContent, type ArcChecked, type ArcContent, type ArcVerdict } from '../../shared/arcRaiders';
import beginner from './content/beginner.json';
import data from './content/data.json';
import enemies from './content/enemies.json';
import faq from './content/faq.json';
import mapsQuests from './content/maps-quests.json';
import pro from './content/pro.json';
import progression from './content/progression.json';
import pvp from './content/pvp.json';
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

export const arcVerdicts = verdicts.verdicts as unknown as ArcVerdict[];
export const factCheckedOn = verdicts.checkedOn as string | null;

/** What the hub, overlay and Ask AI show: everything the fact-check didn't find wrong or out of date. */
export const arcContent: ArcContent = applyVerdicts(everything, arcVerdicts);

export const statusOf = (id: string, own?: ArcChecked) => arcStatus(arcVerdicts, id, own);
export const verdictFor = (id: string, field: string | null = null) => arcVerdicts.find((v) => v.id === id && v.field === field) ?? null;

/** Embark's own answer on overlays and game assistants. */
export const ARC_RULES_URL = 'https://id.embark.games/arc-raiders/support/faq/167-common-anti-cheat-questions';

export const arcEntry = (id: string) => arcContent.entries.find((e) => e.id === id) ?? null;
export const arcSources = (ids: string[]) => ids.flatMap((id) => arcContent.sources.find((s) => s.id === id) ?? []);
