import { z } from 'zod';
import {
  arcContent,
  arcEntry,
  arcShop,
  arcSources,
  entryStatus,
  factStatus,
  shotsFor,
  statusOf,
} from '../../games/arc-raiders/content';
import { ceasefire, conditionsNow } from '../../shared/arcConditions';
import {
  ARC_COMPARE,
  ARC_KINDS,
  ARC_TOPICS,
  compareAll,
  compareSentence,
  compareWeapon,
  entryFields,
  searchArc,
  shopFor,
  unlockId,
  unlocksAt,
  type ArcEntry,
  type ArcKind,
  type ArcTopic,
} from '../../shared/arcRaiders';
import { getArcConditions } from '../arc/conditions';
import { getArcLive } from '../arc/screenReader';
import { getSettings } from '../settings';
import { fail, json, type ToolSet } from './tools';

/** ARC Raiders tools: the same guide the hub shows, plus what the player is looking at. Read only. */

const INSTRUCTIONS = `ARC Raiders (tools start with arc_): a guide built from sourced research, and what the player is looking at in game.
- The player is new to the game. Say what a thing is in everyday words first ("submachine gun"), then its in-game name.
- Look things up rather than trusting memory: the game is patched often. If the guide doesn't have it, say so.
- "soldBy" says which trader sells a thing and the player level that opens it (0: from the start). It comes from one site, so tell them to check the lock in the game. Anything can still be looted at any level.
- Each result has "status". Only "confirmed" is settled; "partly" means the facts named in "notConfirmed" (arc_get) aren't; for the others, say in a few words that it isn't confirmed.`;

const KINDS = Object.keys(ARC_KINDS) as [ArcKind, ...ArcKind[]];
const TOPICS = Object.keys(ARC_TOPICS) as [ArcTopic, ...ArcTopic[]];
const cite = (ids: string[]) =>
  arcSources(ids).map((s) => ({ title: s.title, url: s.url, date: s.date ?? null }));

function card(e: ArcEntry) {
  const compared = compareWeapon(arcContent.entries, e);
  return {
    ...e,
    status: entryStatus(e),
    notConfirmed: entryFields(e).filter((f) => factStatus(e, f) !== 'confirmed'),
    sources: cite(e.sources),
    rank: e.rank
      ? { tier: e.rank.tier, note: 'One site’s opinion; tier lists disagree.', sources: cite(e.rank.sources) }
      : null,
    against: compareAll(arcContent.entries, e, { ...getSettings().arc, compare: [...ARC_COMPARE] }).map((c) =>
      compareSentence(c.stats, c.than),
    ),
    comparedNumbers: compared,
    hitsToKnockAPlayer: shotsFor(e) && {
      ...shotsFor(e),
      note: 'Worked out from wiki numbers for a tier I gun, not amplified. Not tested in game.',
    },
    soldBy: shopFor(arcShop, e),
  };
}

export const arcTools: ToolSet = {
  id: 'arc',
  instructions: INSTRUCTIONS,
  available: () => true,
  register(mcp) {
    const read = { readOnlyHint: true };

    mcp.registerTool(
      'arc_search',
      {
        description:
          'Searches the whole ARC Raiders guide: weapons, enemies, maps, items, quests, guides, tips, loadouts and game words.',
        inputSchema: { query: z.string().min(1), limit: z.number().int().min(1).max(40).optional() },
        annotations: read,
      },
      async ({ query, limit }) =>
        json(
          searchArc(arcContent, query, limit ?? 15).map((h) => ({
            type: h.type,
            ...h.item,
            ...(h.type === 'entry'
              ? { status: entryStatus(h.item) }
              : 'id' in h.item
                ? { status: statusOf(h.item.id, 'checked' in h.item ? h.item.checked : undefined) }
                : {}),
            sources: cite(h.item.sources),
          })),
        ),
    );

    mcp.registerTool(
      'arc_get',
      {
        description:
          'One weapon, enemy, map, item or quest by name, with its numbers, how a weapon compares with the average, and sources.',
        inputSchema: { name: z.string().min(1) },
        annotations: read,
      },
      async ({ name }) => {
        const hit = searchArc(arcContent, name).find((h) => h.type === 'entry');
        return hit?.type === 'entry'
          ? json(card(hit.item))
          : fail(`Nothing called "${name}" in the guide. Try arc_search.`);
      },
    );

    mcp.registerTool(
      'arc_list',
      {
        description: 'Lists every entry of one kind: name, everyday type and group.',
        inputSchema: { kind: z.enum(KINDS) },
        annotations: read,
      },
      async ({ kind }) =>
        json(
          arcContent.entries
            .filter((e) => e.kind === kind)
            .map((e) => ({
              name: e.name,
              plainType: e.plainType ?? null,
              group: e.group ?? null,
              rarity: e.rarity ?? null,
            })),
        ),
    );

    mcp.registerTool(
      'arc_tips',
      {
        description:
          'Tips by topic, for beginners or advanced players, with sources and how well each is confirmed.',
        inputSchema: { topic: z.enum(TOPICS).optional(), level: z.enum(['beginner', 'advanced']).optional() },
        annotations: read,
      },
      async ({ topic, level }) =>
        json(
          arcContent.tips
            .filter((t) => (!topic || t.topic === topic) && (!level || t.level === level))
            .map((t) => ({ ...t, status: statusOf(t.id, t.checked), sources: cite(t.sources) })),
        ),
    );

    mcp.registerTool(
      'arc_now',
      {
        description:
          "The player's level (as they typed it in), what opens at the next level, the gun they use, which condition is on which map now (and Ceasefire), what they're looking at or last looked at in game, and which patch the guide was checked against.",
        annotations: read,
      },
      async () => {
        const live = getArcLive();
        const e = live.seen ? arcEntry(live.seen.id) : null;
        const { level, myGun, region } = getSettings().arc;
        const conditions = await getArcConditions(region);
        const at = Date.now();
        return json({
          level,
          gunTheyUse: myGun ? (arcEntry(myGun)?.name ?? null) : null,
          mapConditions: conditions
            ? {
                region,
                now: conditionsNow(conditions, at).map((s) => ({
                  ...s,
                  start: new Date(s.start).toISOString(),
                  end: new Date(s.end).toISOString(),
                })),
                nextCeasefire: ceasefire(conditions, at).next,
                source: 'MetaForge',
              }
            : 'Not available: no server region picked in Options, or the schedule could not be reached.',
          opensNext: unlocksAt(arcContent.unlocks, level ?? 0).next.map((u) => ({
            ...u,
            status: statusOf(unlockId(u)),
            sources: cite(u.sources),
          })),
          screenReader: live.mode,
          lookingAt:
            e && live.seen
              ? {
                  ...card(e),
                  tier: live.seen.tier,
                  seenSecondsAgo: Math.round((Date.now() - live.seen.at) / 1000),
                }
              : null,
          guideCheckedAgainst: arcContent.gameVersion,
          guideCheckedOn: arcContent.checkedOn,
        });
      },
    );
  },
};
