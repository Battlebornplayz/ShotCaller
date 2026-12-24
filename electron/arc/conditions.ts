import { app, net } from 'electron';
import { readConditions, type ArcConditions, type ArcRegion } from '../../shared/arcConditions';

/**
 * The hourly map conditions, from MetaForge's free schedule. Nothing is asked until the player has picked a region.
 * Their rules: name the app, keep a copy instead of asking often, and show where it's from.
 */

const URL_BASE = 'https://metaforge.app/api/arc-raiders/events-schedule';
/** The schedule runs about a day ahead, so a copy stays good for hours. */
const KEEP_MS = 3 * 3_600_000;
const RETRY_MS = 5 * 60_000;

let kept: ArcConditions | null = null;
let failed: { region: ArcRegion; at: number } | null = null;
let asking: { region: ArcRegion; answer: Promise<ArcConditions | null> } | null = null;

async function ask(region: ArcRegion): Promise<ArcConditions | null> {
  try {
    const res = await net.fetch(`${URL_BASE}?region=${region}`, {
      headers: { 'User-Agent': `ShotCaller/${app.getVersion()}` },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`MetaForge returned ${res.status}`);
    const next = readConditions(await res.json(), region, Date.now());
    if (!next) throw new Error('the schedule was not for this region, or not readable');
    kept = next;
    failed = null;
  } catch (err) {
    console.warn('[arc] map conditions:', err);
    failed = { region, at: Date.now() };
  }
  return kept?.region === region ? kept : null;
}

/** Null when there's no region yet, or the schedule can't be reached and there's no copy. */
export async function getArcConditions(region: ArcRegion | null): Promise<ArcConditions | null> {
  if (!region) return null;
  const copy = kept?.region === region ? kept : null;
  if (copy && Date.now() - copy.fetchedAt < KEEP_MS) return copy;
  if (failed?.region === region && Date.now() - failed.at < RETRY_MS) return copy;
  if (asking?.region === region) return asking.answer;
  const answer = ask(region).finally(() => {
    if (asking?.answer === answer) asking = null;
  });
  asking = { region, answer };
  return answer;
}
