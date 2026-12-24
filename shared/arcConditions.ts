/** Which condition is on which ARC Raiders map right now, from MetaForge's schedule. It runs separately per server region. */

export const ARC_REGIONS = {
  europe: 'Europe',
  'north-america': 'North America',
  'south-america': 'South America',
  asia: 'Asia',
  oceania: 'Oceania',
} as const;
export type ArcRegion = keyof typeof ARC_REGIONS;

export interface ArcConditionSlot {
  /** "Ceasefire" */
  name: string;
  /** "Dam" */
  map: string;
  start: number;
  end: number;
}

export interface ArcConditions {
  region: ArcRegion;
  slots: ArcConditionSlot[];
  fetchedAt: number;
}

const DAY = 86_400_000;

/** Checks the schedule as it arrives. Null when it isn't one, or is for another region: a wrong map is worse than none. */
export function readConditions(raw: unknown, region: ArcRegion, now: number): ArcConditions | null {
  const r = raw as { data?: unknown; region?: unknown } | null;
  if (!r || typeof r !== 'object' || r.region !== region || !Array.isArray(r.data)) return null;
  const slots = r.data.slice(0, 2000).flatMap((x: unknown): ArcConditionSlot[] => {
    const e = x as { name?: unknown; map?: unknown; startTime?: unknown; endTime?: unknown } | null;
    if (!e || typeof e.name !== 'string' || typeof e.map !== 'string') return [];
    if (typeof e.startTime !== 'number' || typeof e.endTime !== 'number') return [];
    if (!(e.endTime > e.startTime) || Math.abs(e.startTime - now) > 7 * DAY) return [];
    return [{ name: e.name.slice(0, 60), map: e.map.slice(0, 60), start: e.startTime, end: e.endTime }];
  });
  return slots.length
    ? { region, slots: slots.sort((a, b) => a.start - b.start || a.map.localeCompare(b.map)), fetchedAt: now }
    : null;
}

export const conditionsNow = (c: ArcConditions, now: number) =>
  c.slots.filter((s) => s.start <= now && now < s.end);

/** The maps with Ceasefire now, or else the next one. */
export function ceasefire(
  c: ArcConditions,
  now: number,
): { now: ArcConditionSlot[]; next: ArcConditionSlot | null } {
  const all = c.slots.filter((s) => s.name === 'Ceasefire');
  return {
    now: all.filter((s) => s.start <= now && now < s.end),
    next: all.find((s) => s.start > now) ?? null,
  };
}

/** "Free loadout" as the guide has it: "Not allowed", or "No limit listed", which is not the same as Embark saying it's fine. */
export function kitAdvice(name: string, freeLoadout: string | undefined): { free: boolean; text: string } {
  if (freeLoadout === 'Not allowed')
    return {
      free: false,
      text: 'Your own gear only: free kits aren’t allowed. Skip it until you have gear you can afford to lose.',
    };
  if (name === 'Ceasefire')
    return {
      free: true,
      text: 'No ban on free kits is listed. Free kit or your own gear: players can’t hurt each other here, but the robots are tougher.',
    };
  return {
    free: true,
    text: 'Take a free kit: if you die, you lose nothing of your own. No ban is listed, but check the map screen.',
  };
}
