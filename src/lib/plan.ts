import { PLANS, type PlanDef, type PlanWeek, type RunSlot, type Slot } from "../data/plans";
import { LIBRARY } from "../data/library";
import type { Activity, AppData, Category, PlanRun, Session } from "../types";
import { addDays, mondayOf } from "./dates";
import { computePaces, riegel, type Paces } from "./paces";
import { newId, snapshotOf } from "./sessions";
import { estimateWorkout } from "./workout";

/** Long run on Saturday (5) or Sunday (6). Days count from Monday (0). */
export type LongDay = 5 | 6;

/**
 * Which day each slot falls on. Leg strength (A) is never the day before the
 * hard run or the long run, and the hard and long runs are never back to back.
 */
export const LAYOUTS: Record<LongDay, Record<Slot, number>> = {
  6: { neck: 0, quality: 1, strengthA: 2, easy1: 3, mobility: 3, strengthB: 4, easy2: 5, long: 6 },
  5: { easy1: 0, strengthB: 1, quality: 2, strengthA: 3, mobility: 3, easy2: 4, long: 5, neck: 6 },
};

export function planDef(id: string): PlanDef | undefined {
  return PLANS.find((p) => p.id === id);
}

const RUN_SLOTS: RunSlot[] = ["quality", "easy1", "easy2", "long"];

/** Everything in a plan week, with the activity id each slot uses. Weeks count from 1. */
export function weekSlots(plan: PlanDef, week: number): { slot: Slot; activityId: string }[] {
  const w = plan.weeks[week - 1];
  if (!w) return [];
  return [
    ...RUN_SLOTS.filter((s) => w.runs[s]).map((slot) => ({ slot, activityId: `${plan.id}/${week}/${slot}` })),
    ...Object.entries(w.library).map(([slot, activityId]) => ({ slot: slot as Slot, activityId })),
  ];
}

function planRunActivity(id: string) {
  const [planId, week, slot] = id.split("/");
  return slot ? planDef(planId)?.weeks[Number(week) - 1]?.runs[slot as RunSlot] : undefined;
}

/** The activity behind a plan session's id, or undefined if it isn't one. */
export function planActivity(id: string): Activity | undefined {
  const found = planRunActivity(id);
  if (!found) return undefined;
  const { base: _base, ...activity } = found;
  return { ...activity, id };
}

/** The library activity a plan session is a version of, so stats group "Long run: 7 km" with other long runs. */
export function baseActivityId(id: string): string {
  return planRunActivity(id)?.base ?? id;
}

const slotActivity = (id: string): Activity | undefined => planActivity(id) ?? LIBRARY.find((a) => a.id === id);

export function planEnd(run: PlanRun): string {
  return addDays(run.start, (planDef(run.planId)?.weeks.length ?? 0) * 7 - 1);
}

/** The plan being followed now, or waiting to start. */
export function activePlan(data: AppData, today: string): PlanRun | undefined {
  return data.plans.find((r) => !r.ended && planDef(r.planId) && today <= planEnd(r));
}

/** Which plan week a Monday falls in, if a plan covered it. */
export function planWeekAt(data: AppData, monday: string): { run: PlanRun; plan: PlanDef; week: number; def: PlanWeek } | undefined {
  for (const run of data.plans) {
    const plan = planDef(run.planId);
    if (!plan || monday < run.start || monday > planEnd(run)) continue;
    if (run.ended && monday >= mondayOf(run.ended)) continue;
    let week = 1;
    while (addDays(run.start, week * 7) <= monday) week++;
    return { run, plan, week, def: plan.weeks[week - 1] };
  }
  return undefined;
}

/** Weekly targets: the plan's own during a plan week, otherwise the ones from Settings. */
export function targetsForWeek(data: AppData, monday: string): Record<Category, number> {
  const at = planWeekAt(data, monday);
  if (!at) return data.settings.targets;
  const targets: Record<Category, number> = { easy: 0, spice: 0, strength: 0, mobility: 0, bonus: data.settings.targets.bonus };
  for (const { activityId } of weekSlots(at.plan, at.week)) {
    const a = slotActivity(activityId);
    if (a) targets[a.category]++;
  }
  return targets;
}

/** Your paces, with the goal pace of the plan covering `date` if there is one. */
export function pacesOn(data: AppData, date: string): Paces | null {
  const at = planWeekAt(data, mondayOf(date));
  return computePaces(data.settings.paces, at && { sec: at.run.goalSec, km: at.plan.raceKm });
}

const NOMINAL = computePaces({ fiveK: 1500 })!;

/** Planned running distance for a week, estimated from your paces (or typical ones until you've set a 5km time). */
export function plannedKm(plan: PlanDef, week: number, paces: Paces | null): number {
  const runs = Object.values(plan.weeks[week - 1]?.runs ?? {});
  return runs.reduce((km, a) => km + (a.workout ? estimateWorkout(a.workout, paces ?? NOMINAL)!.km : 0), 0);
}

/**
 * A realistic first 10km goal: halfway between your 10km time and what your 5km
 * predicts, or a little slower than the prediction without a 10km time.
 */
export function suggestGoal(fiveK: number | undefined, tenK: number | undefined): number | undefined {
  if (!fiveK) return tenK;
  const predicted = riegel(fiveK, 5, 10);
  const goal = tenK ? Math.min(tenK, (tenK + predicted) / 2) : predicted * 1.02;
  return Math.floor(goal / 30) * 30;
}

export interface PlanChoices {
  planId: string;
  /** Any date in the first week. */
  start: string;
  longDay: LongDay;
  goalSec: number;
}

/** Begin a plan: every session for the whole block goes into the diary. Any plan already running is stopped. */
export function startPlan(data: AppData, choices: PlanChoices, today: string): AppData {
  const plan = planDef(choices.planId);
  if (!plan) return data;
  const current = activePlan(data, today);
  const base = current ? stopPlan(data, current.id, today) : data;
  const run: PlanRun = { id: newId(), planId: plan.id, start: mondayOf(choices.start), goalSec: choices.goalSec };
  const sessions: Session[] = plan.weeks.flatMap((_, i) =>
    weekSlots(plan, i + 1).flatMap(({ slot, activityId }) => {
      const activity = slotActivity(activityId);
      if (!activity) return [];
      const date = addDays(run.start, i * 7 + LAYOUTS[choices.longDay][slot]);
      return [{ id: newId(), activityId, date, done: false, snapshot: snapshotOf(activity), plan: { run: run.id, week: i + 1, slot } }];
    }),
  );
  return { ...base, plans: [...base.plans, run], sessions: [...base.sessions, ...sessions] };
}

/** End a plan early. Finished and past sessions stay; unfinished ones from today on are removed. */
export function stopPlan(data: AppData, runId: string, today: string): AppData {
  return {
    ...data,
    plans: data.plans.map((r) => (r.id === runId ? { ...r, ended: today } : r)),
    sessions: data.sessions.filter((s) => s.plan?.run !== runId || s.done || s.date < today),
  };
}

export function setGoal(data: AppData, runId: string, goalSec: number): AppData {
  return { ...data, plans: data.plans.map((r) => (r.id === runId ? { ...r, goalSec } : r)) };
}

const planSessions = (data: AppData, runId: string, week: number) =>
  data.sessions.filter((s) => s.plan?.run === runId && s.plan.week === week);

/** The day of a week's long run, if it's still to do and on a weekend. */
export function longDayOf(data: AppData, runId: string, week: number, monday: string): LongDay | undefined {
  const long = planSessions(data, runId, week).find((s) => s.plan!.slot === "long" && !s.done);
  return long?.date === addDays(monday, 5) ? 5 : long?.date === addDays(monday, 6) ? 6 : undefined;
}

/**
 * Switch one week's long run between Saturday and Sunday. Before the week starts
 * the other days are rearranged to suit; once it's under way only the weekend swaps.
 */
export function setLongDay(data: AppData, runId: string, week: number, monday: string, day: LongDay, today: string): AppData {
  const [sat, sun] = [addDays(monday, 5), addDays(monday, 6)];
  const ids = new Set(planSessions(data, runId, week).filter((s) => !s.done).map((s) => s.id));
  const move = (s: Session): string => {
    if (today <= monday) return addDays(monday, LAYOUTS[day][s.plan!.slot as Slot]);
    return s.date === sat ? sun : s.date === sun ? sat : s.date;
  };
  return { ...data, sessions: data.sessions.map((s) => (ids.has(s.id) ? { ...s, date: move(s) } : s)) };
}

/** The activity a plan session started out as, if it has since been swapped for something else. */
export function originalActivity(data: AppData, s: Session): Activity | undefined {
  const plan = s.plan && planDef(data.plans.find((r) => r.id === s.plan!.run)?.planId ?? "");
  const id = plan && weekSlots(plan, s.plan!.week).find((w) => w.slot === s.plan!.slot)?.activityId;
  return id && id !== s.activityId ? slotActivity(id) : undefined;
}
