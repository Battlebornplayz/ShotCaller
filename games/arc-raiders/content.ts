import { mergeArcContent, type ArcContent } from '../../shared/arcRaiders';
import beginner from './content/beginner.json';
import data from './content/data.json';
import enemies from './content/enemies.json';
import mapsQuests from './content/maps-quests.json';
import pro from './content/pro.json';
import pvp from './content/pvp.json';

/**
 * Everything the ARC Raiders guide knows, checked by `npm run test:arc`. No React here: the main process uses it too.
 * The focused files come before the general game data, so their version of an enemy, map or quest wins, and player-fight tips come before the general pro ones.
 */
export const arcContent: ArcContent = mergeArcContent([enemies, mapsQuests, data, beginner, pvp, pro] as unknown as Partial<ArcContent>[]);

/** Embark's own answer on overlays and game assistants. */
export const ARC_RULES_URL = 'https://id.embark.games/arc-raiders/support/faq/167-common-anti-cheat-questions';

export const arcEntry = (id: string) => arcContent.entries.find((e) => e.id === id) ?? null;
export const arcSources = (ids: string[]) => ids.flatMap((id) => arcContent.sources.find((s) => s.id === id) ?? []);
