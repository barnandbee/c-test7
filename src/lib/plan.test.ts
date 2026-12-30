import { describe, expect, it } from "vitest";
import { PLANS } from "../data/plans";
import type { AppData } from "../types";
import { findActivity } from "./activities";
import { addDays } from "./dates";
import { emptyData, migrate } from "./migrations";
import { computePaces } from "./paces";
import {
  activePlan, LAYOUTS, longDayOf, originalActivity, pacesOn, plannedKm, planWeekAt, setLongDay, startPlan, stopPlan, suggestGoal, targetsForWeek, weekSlots,
  type LongDay,
} from "./plan";
import { completeSession, moveSession, setDone, swapSession } from "./sessions";
import { hardNextToLongDates, legsBeforeSpiceDates } from "./spacing";
import { countByActivity, streaks, weekResults } from "./stats";
import { estimateWorkout, isCoaching, isWorkout } from "./workout";
import { s } from "./test-helpers";

const TENK = PLANS[0];
const START = "2027-03-01"; // a Monday
const begin = (longDay: LongDay = 6, data: AppData = emptyData()) =>
  startPlan(data, { planId: TENK.id, start: START, longDay, goalSec: 2910 }, "2027-02-24");
const inWeek = (d: AppData, week: number) => d.sessions.filter((x) => x.plan?.week === week);
const dateOf = (d: AppData, week: number, slot: string) => inWeek(d, week).find((x) => x.plan!.slot === slot)!.date;

describe("plan content", () => {
  const typical = [computePaces({ fiveK: 1365 }), computePaces({ fiveK: 1800 })];

  it("gives every run a valid workout and coaching notes", () => {
    for (const p of PLANS)
      p.weeks.forEach((w, i) =>
        Object.entries(w.runs).forEach(([slot, a]) => {
          expect(isWorkout(a.workout), `${i + 1}/${slot}`).toBe(true);
          expect(isCoaching(a.coaching), `${i + 1}/${slot}`).toBe(true);
        }),
      );
  });

  it("keeps weekday runs within an hour, even for a 30-minute 5km runner", () => {
    for (const w of TENK.weeks)
      for (const [slot, a] of Object.entries(w.runs))
        if (slot !== "long") for (const p of typical) expect(estimateWorkout(a.workout!, p)!.minutes, a.title).toBeLessThanOrEqual(60);
  });

  it("builds gradually: no full week is more than 20% up on the last full week", () => {
    let last = 0;
    TENK.weeks.forEach((w, i) => {
      if (w.light) return;
      const km = plannedKm(TENK, i + 1, typical[0]);
      if (last) expect(km, `week ${i + 1}`).toBeLessThanOrEqual(last * 1.2);
      last = km;
    });
  });

  it("makes lighter weeks lighter than the week before", () => {
    TENK.weeks.forEach((w, i) => {
      if (w.light && w.focus === "Lighter week") expect(plannedKm(TENK, i + 1, typical[0])).toBeLessThan(plannedKm(TENK, i, typical[0]) * 0.9);
    });
  });
});

describe("startPlan", () => {
  it("fills the diary from the chosen Monday, with every session resolvable", () => {
    const d = begin();
    expect(d.sessions.every((x) => findActivity(d, x.activityId))).toBe(true);
    expect(d.sessions[0].date >= START).toBe(true);
    expect(d.sessions.length).toBe(TENK.weeks.reduce((n, _, i) => n + weekSlots(TENK, i + 1).length, 0));
    expect(dateOf(d, 12, "long")).toBe(addDays(START, 12 * 7 - 1));
  });

  it("has no spacing warnings on either layout", () => {
    for (const day of [5, 6] as const) {
      const d = begin(day);
      expect(legsBeforeSpiceDates(d.sessions).size).toBe(0);
      expect(hardNextToLongDates(d.sessions).size).toBe(0);
    }
  });

  it("keeps sessions you already had", () => {
    const mine = s(START, "easy");
    expect(begin(6, { ...emptyData(), sessions: [mine] }).sessions).toContainEqual(mine);
  });

  it("replaces a plan that's already running", () => {
    const again = startPlan(begin(), { planId: TENK.id, start: "2027-03-08", longDay: 5, goalSec: 2900 }, "2027-02-25");
    expect(new Set(again.sessions.map((x) => x.plan!.run)).size).toBe(1);
    expect(activePlan(again, "2027-03-10")!.goalSec).toBe(2900);
  });
});

describe("weekly targets and streaks", () => {
  it("come from the plan during plan weeks and Settings otherwise", () => {
    const d = begin();
    expect(targetsForWeek(d, START)).toMatchObject({ easy: 3, spice: 0, strength: 2, mobility: 2 });
    expect(targetsForWeek(d, addDays(START, 14))).toMatchObject({ easy: 3, spice: 1 });
    expect(targetsForWeek(d, addDays(START, 77))).toMatchObject({ easy: 1, spice: 2, strength: 0 });
    expect(targetsForWeek(d, addDays(START, -7))).toBe(d.settings.targets);
    expect(targetsForWeek(d, addDays(START, 84))).toBe(d.settings.targets);
  });

  it("counts a finished plan week towards the streak, even with no spice run in it", () => {
    let d = begin();
    for (const x of inWeek(d, 1)) d = setDone(d, x.id, true);
    expect(streaks(weekResults(d, "2027-03-09")).current).toBe(1);
  });
});

describe("the weekend switch", () => {
  it("rearranges the whole week before it starts", () => {
    const d = begin(6);
    const run = d.plans[0].id;
    const sat = setLongDay(d, run, 3, addDays(START, 14), 5, START);
    for (const x of inWeek(sat, 3)) expect(x.date).toBe(addDays(START, 14 + LAYOUTS[5][x.plan!.slot as keyof (typeof LAYOUTS)[5]]));
    expect(longDayOf(sat, run, 3, addDays(START, 14))).toBe(5);
    expect(inWeek(sat, 4)).toEqual(inWeek(d, 4));
  });

  it("only swaps Saturday and Sunday once the week is under way", () => {
    const d = begin(6);
    const thursday = addDays(START, 17);
    const sat = setLongDay(d, d.plans[0].id, 3, addDays(START, 14), 5, thursday);
    expect(dateOf(sat, 3, "long")).toBe(addDays(START, 19));
    expect(dateOf(sat, 3, "easy2")).toBe(addDays(START, 20));
    expect(dateOf(sat, 3, "quality")).toBe(dateOf(d, 3, "quality"));
  });

  it("leaves finished sessions where they were", () => {
    let d = begin(6);
    const q = inWeek(d, 1).find((x) => x.plan!.slot === "quality")!;
    d = setDone(d, q.id, true);
    expect(dateOf(setLongDay(d, d.plans[0].id, 1, START, 5, START), 1, "quality")).toBe(q.date);
  });
});

describe("changing sessions", () => {
  it("moves a session and warns when a hard run lands next to the long run", () => {
    const d = begin(6);
    const q = inWeek(d, 3).find((x) => x.plan!.slot === "quality")!;
    const moved = moveSession(d, q.id, addDays(START, 19));
    expect([...hardNextToLongDates(moved.sessions)]).toEqual([addDays(START, 19)]);
  });

  it("swaps a session and remembers what was planned", () => {
    const d = begin();
    const q = inWeek(d, 5).find((x) => x.plan!.slot === "quality")!;
    expect(originalActivity(d, q)).toBeUndefined();
    const swapped = swapSession(d, q.id, findActivity(d, "spice-fartlek")!);
    const now = swapped.sessions.find((x) => x.id === q.id)!;
    expect(now).toMatchObject({ activityId: "spice-fartlek", date: q.date, plan: q.plan });
    expect(originalActivity(swapped, now)!.id).toBe(q.activityId);
  });

  it("groups plan runs with their library versions in stats", () => {
    let d = begin();
    for (const w of [1, 2]) d = completeSession(d, inWeek(d, w).find((x) => x.plan!.slot === "long")!.id, {});
    expect(countByActivity(d)).toMatchObject([{ activityId: "spice-long", title: "Long run: 10–12km", count: 2 }]);
  });
});

describe("stopping and finishing", () => {
  it("keeps finished and past sessions and clears the rest", () => {
    let d = begin();
    const future = inWeek(d, 3)[0];
    d = stopPlan(setDone(d, future.id, true), d.plans[0].id, addDays(START, 7));
    expect(inWeek(d, 1).length).toBeGreaterThan(0);
    expect(inWeek(d, 2)).toHaveLength(0);
    expect(inWeek(d, 3).map((x) => x.id)).toEqual([future.id]);
    expect(activePlan(d, addDays(START, 7))).toBeUndefined();
    expect(planWeekAt(d, START)?.week).toBe(1);
    expect(planWeekAt(d, addDays(START, 7))).toBeUndefined();
  });

  it("is over after its last Sunday", () => {
    const d = begin();
    expect(activePlan(d, addDays(START, 83))).toBeDefined();
    expect(activePlan(d, addDays(START, 84))).toBeUndefined();
  });
});

describe("goal", () => {
  it("suggests halfway between your 10km time and your 5km's prediction, rounded down to 30 seconds", () => {
    expect(suggestGoal(1500, 3300)).toBe(3210); // predicts 52:07, so halfway is 53:33
    expect(suggestGoal(undefined, 3300)).toBe(3300);
    expect(suggestGoal(undefined, undefined)).toBeUndefined();
  });

  it("sets goal pace during the plan, and falls back to 10km pace outside it", () => {
    const d = begin();
    d.settings.paces = { fiveK: 1500, tenK: 3300 };
    expect(pacesOn(d, START)!.goal).toBe(291);
    expect(pacesOn(d, "2027-02-01")!.goal).toBe(330);
  });
});

describe("storage", () => {
  it("round-trips a plan and drops broken ones", () => {
    const d = begin();
    expect(migrate(JSON.parse(JSON.stringify(d)))).toEqual(d);
    expect(migrate({ ...d, plans: [{ id: "x" }, null, d.plans[0]] }).plans).toEqual(d.plans);
  });

  it("adds an empty plan list to version 4 data", () => {
    const { plans: _p, ...v4 } = { ...emptyData(), version: 4 };
    expect(migrate(v4).plans).toEqual([]);
  });
});
