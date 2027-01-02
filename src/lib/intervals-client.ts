import type { IntervalsEvent } from "./intervals";

// Talks to Intervals.icu straight from the browser. `fetch` and `Storage` are
// arguments so tests can pass fakes.

/** Kept apart from the app's data, so the key never ends up in an exported backup. */
export const INTERVALS_KEY = "training-week:intervals";
const BASE = "https://intervals.icu/api/v1/athlete/0";

export interface IntervalsLink {
  apiKey: string;
  /** Calendar event id for each session sent, so sending again replaces it. */
  sent: Record<string, number>;
}

export function loadLink(storage: Storage = localStorage): IntervalsLink | null {
  try {
    const raw = JSON.parse(storage.getItem(INTERVALS_KEY) ?? "null");
    if (!raw || typeof raw.apiKey !== "string" || !raw.apiKey) return null;
    const sent = Object.entries(raw.sent ?? {}).filter(([, id]) => typeof id === "number");
    return { apiKey: raw.apiKey, sent: Object.fromEntries(sent) as Record<string, number> };
  } catch {
    return null;
  }
}

/** Save the link, or remove it with null. False if the browser refused. */
export function saveLink(link: IntervalsLink | null, storage: Storage = localStorage): boolean {
  try {
    if (link) storage.setItem(INTERVALS_KEY, JSON.stringify(link));
    else storage.removeItem(INTERVALS_KEY);
    return true;
  } catch {
    return false;
  }
}

export class IntervalsError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
  }
}

type Fetch = typeof fetch;

async function call(apiKey: string, method: string, path: string, body: unknown, doFetch: Fetch): Promise<any> {
  let res: Response;
  try {
    res = await doFetch(BASE + path, {
      method,
      headers: { Authorization: `Basic ${btoa(`API_KEY:${apiKey}`)}`, ...(body ? { "Content-Type": "application/json" } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  } catch {
    throw new IntervalsError("Couldn’t reach Intervals.icu. Check your connection and try again.");
  }
  if (res.status === 401 || res.status === 403) {
    throw new IntervalsError("Intervals.icu didn’t accept the API key. Copy it again from Developer Settings there.", res.status);
  }
  if (!res.ok) throw new IntervalsError(`Intervals.icu couldn’t do that (error ${res.status}). Try again later.`, res.status);
  if (method === "DELETE") return null;
  try {
    return await res.json();
  } catch {
    throw new IntervalsError("Intervals.icu sent a reply the app couldn’t read.");
  }
}

/** Check the key works, and list any settings that would stop runs or paces reaching the watch. */
export async function checkLink(apiKey: string, doFetch: Fetch = (...a) => fetch(...a)): Promise<string[]> {
  const athlete = await call(apiKey, "GET", "", undefined, doFetch);
  const problems: string[] = [];
  if (athlete.icu_garmin_upload_workouts === false) {
    problems.push("“Upload planned workouts” is off in the Garmin Connect section of your Intervals.icu settings.");
  }
  const run = (athlete.sportSettings ?? []).find((s: any) => s?.types?.includes("Run"));
  if (!run?.threshold_pace) {
    problems.push("No threshold pace is set for running in Intervals.icu. Without it, your watch won’t show paces. Set one, then send the run again.");
  }
  return problems;
}

/**
 * Put a run on the calendar and return its event id. One sent before is deleted
 * and made again, because Garmin doesn't always pick up a change to an existing
 * entry. If this fails halfway, sending again with the same id finishes the job.
 */
export async function sendEvent(apiKey: string, event: IntervalsEvent, eventId?: number, doFetch: Fetch = (...a) => fetch(...a)): Promise<number> {
  if (eventId !== undefined) {
    try {
      await call(apiKey, "DELETE", `/events/${eventId}`, undefined, doFetch);
    } catch (e) {
      // Already gone is fine.
      if (!(e instanceof IntervalsError && e.status === 404)) throw e;
    }
  }
  const created = await call(apiKey, "POST", "/events", event, doFetch);
  if (typeof created?.id !== "number") throw new IntervalsError("Intervals.icu sent a reply the app couldn’t read.");
  return created.id;
}
