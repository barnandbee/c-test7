import { describe, expect, it } from "vitest";
import type { IntervalsEvent } from "./intervals";
import { checkLink, INTERVALS_KEY, loadLink, saveLink, sendEvent } from "./intervals-client";

const event: IntervalsEvent = {
  category: "WORKOUT",
  type: "Run",
  start_date_local: "2027-01-05T00:00:00",
  name: "Easy run",
  description: "- Run 4km intensity=active",
  external_id: "training-week-a",
};

/** Answers each request in turn and records what was asked. */
function fakeFetch(...replies: [number, unknown][]) {
  const calls: { url: string; method: string; auth: string; body: any }[] = [];
  const doFetch = (async (url: string, init: any) => {
    calls.push({ url, method: init.method, auth: init.headers.Authorization, body: init.body && JSON.parse(init.body) });
    const [status, body] = replies[calls.length - 1];
    return new Response(JSON.stringify(body), { status });
  }) as unknown as typeof fetch;
  return { calls, doFetch };
}

function fakeStorage(): Storage {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } as Storage;
}

describe("link storage", () => {
  it("saves, loads and removes the link", () => {
    const st = fakeStorage();
    expect(loadLink(st)).toBeNull();
    saveLink({ apiKey: "k", sent: { a: 7 } }, st);
    expect(loadLink(st)).toEqual({ apiKey: "k", sent: { a: 7 } });
    saveLink(null, st);
    expect(loadLink(st)).toBeNull();
  });

  it("ignores damaged data", () => {
    const st = fakeStorage();
    st.setItem(INTERVALS_KEY, "{oops");
    expect(loadLink(st)).toBeNull();
    st.setItem(INTERVALS_KEY, JSON.stringify({ apiKey: "k", sent: { a: "x", b: 2 } }));
    expect(loadLink(st)).toEqual({ apiKey: "k", sent: { b: 2 } });
  });
});

describe("checkLink", () => {
  it("signs in with the key and finds nothing wrong", async () => {
    const f = fakeFetch([200, { icu_garmin_upload_workouts: true, sportSettings: [{ types: ["Run"], threshold_pace: 3.5 }] }]);
    expect(await checkLink("k", f.doFetch)).toEqual([]);
    expect(f.calls[0].auth).toBe(`Basic ${btoa("API_KEY:k")}`);
  });

  it("points out settings that would stop a run reaching the watch", async () => {
    const f = fakeFetch([200, { icu_garmin_upload_workouts: false, sportSettings: [{ types: ["Run"], threshold_pace: null }] }]);
    expect(await checkLink("k", f.doFetch)).toHaveLength(2);
  });

  it("explains a refused key and a lost connection", async () => {
    await expect(checkLink("k", fakeFetch([401, {}]).doFetch)).rejects.toThrow("didn’t accept the API key");
    const offline = (async () => { throw new TypeError("Failed to fetch"); }) as unknown as typeof fetch;
    await expect(checkLink("k", offline)).rejects.toThrow("Couldn’t reach");
  });
});

describe("sendEvent", () => {
  it("creates a new event", async () => {
    const f = fakeFetch([200, { id: 5 }]);
    expect(await sendEvent("k", event, undefined, f.doFetch)).toBe(5);
    expect(f.calls[0]).toMatchObject({ method: "POST", body: event });
  });

  it("replaces one sent before", async () => {
    const f = fakeFetch([200, {}], [200, { id: 9 }]);
    expect(await sendEvent("k", event, 5, f.doFetch)).toBe(9);
    expect(f.calls.map((c) => c.method)).toEqual(["DELETE", "POST"]);
    expect(f.calls[0].url).toMatch(/\/events\/5$/);
  });

  it("sends it as new if it was deleted there", async () => {
    const f = fakeFetch([404, {}], [200, { id: 9 }]);
    expect(await sendEvent("k", event, 5, f.doFetch)).toBe(9);
  });

  it("doesn’t make a copy when the old one can’t be deleted", async () => {
    const f = fakeFetch([500, {}]);
    await expect(sendEvent("k", event, 5, f.doFetch)).rejects.toThrow("error 500");
    expect(f.calls).toHaveLength(1);
  });
});
