import type { Coaching, WorkoutPart, WorkoutRepeat, WorkoutStep } from "../types";
import { ZONE_ORDER, zoneValue, type Paces } from "./paces";

export function isRepeat(part: WorkoutPart): part is WorkoutRepeat {
  return "repeat" in part;
}

/** Every step in running order, with repeats written out. */
export function expandSteps(parts: WorkoutPart[]): WorkoutStep[] {
  return parts.flatMap((p) => (isRepeat(p) ? Array.from({ length: p.repeat }, () => p.steps).flat() : [p]));
}

export const KIND_LABELS: Record<WorkoutStep["kind"], string> = {
  warmup: "Warm-up",
  run: "Run",
  recover: "Recover",
  cooldown: "Cool-down",
};

/** "10 min", "1 min 15 sec", "25 sec", "1 km", or where an open step ends. */
export function lengthText(step: WorkoutStep): string {
  if (step.km !== undefined) return `${step.km} km`;
  if (step.sec === undefined) return step.until ?? "";
  const m = Math.floor(step.sec / 60);
  const s = step.sec % 60;
  return [m ? `${m} min` : "", s ? `${s} sec` : ""].filter(Boolean).join(" ");
}

/** What to aim for in a step: your pace if it's known, otherwise how it should feel. */
export function targetText(step: WorkoutStep, paces: Paces | null): string {
  if (step.pace) return paces ? zoneValue(paces, step.pace) : ZONE_WORDS[step.pace];
  return step.effort ?? "";
}

/** Shown in place of a pace until a 5km time is set. */
const ZONE_WORDS = {
  race: "5km race pace",
  goal: "Goal pace",
  tempo: "Comfortably hard",
  long: "Relaxed, able to chat",
  easy: "Easy, able to talk",
  recovery: "Very easy",
};

// Rough figures for steps with no set pace or length, used only for estimates.
const WALK_SEC_PER_KM = 600;
const JOG_SEC_PER_KM = 420;
const OPEN_STEP_SEC = 60;

function estimatedPace(step: WorkoutStep, paces: Paces): number {
  if (step.pace === "race" || step.pace === "goal") return paces[step.pace];
  if (step.pace) return (paces[step.pace][0] + paces[step.pace][1]) / 2;
  if (step.walk) return WALK_SEC_PER_KM;
  return step.kind === "run" ? paces.tempo[1] : JOG_SEC_PER_KM;
}

export interface Estimate {
  minutes: number;
  /** To the nearest half km. */
  km: number;
}

/** Roughly how long and how far a workout is. Null until a 5km time is set. */
export function estimateWorkout(parts: WorkoutPart[], paces: Paces | null): Estimate | null {
  if (!paces) return null;
  let sec = 0;
  let km = 0;
  for (const step of expandSteps(parts)) {
    const pace = estimatedPace(step, paces);
    const stepSec = step.km !== undefined ? step.km * pace : (step.sec ?? OPEN_STEP_SEC);
    sec += stepSec;
    km += step.km ?? stepSec / pace;
  }
  return { minutes: Math.round(sec / 60), km: Math.round(km * 2) / 2 };
}

export interface ProfileBlock {
  /** Share of the workout's time, for the block's width. */
  sec: number;
  /** 1 (walk or slow jog) to 4 (hard), for the block's height. */
  level: 1 | 2 | 3 | 4;
}

/** The shape of a workout: how hard it is over time. Lengths by distance use a nominal 5:30 /km. */
export function workoutProfile(parts: WorkoutPart[]): ProfileBlock[] {
  return expandSteps(parts).map((step) => ({
    sec: step.sec ?? (step.km !== undefined ? step.km * 330 : OPEN_STEP_SEC),
    level: step.kind === "recover" ? 1 : step.pace === "tempo" ? 3 : step.pace && step.pace !== "race" && step.pace !== "goal" ? 2 : 4,
  }));
}

/** The workout as plain text, e.g. for calendar notes. */
export function workoutText(parts: WorkoutPart[], paces: Paces | null): string {
  const line = (s: WorkoutStep) => `${KIND_LABELS[s.kind]}: ${lengthText(s)}, ${targetText(s, paces)}`;
  return parts
    .map((p) => (isRepeat(p) ? [`${p.repeat} times:`, ...p.steps.map((s) => `  - ${line(s)}`)].join("\n") : line(p)))
    .join("\n");
}

const isPositive = (n: unknown) => typeof n === "number" && Number.isFinite(n) && n > 0;

function isStep(s: any): boolean {
  if (!s || typeof s !== "object" || !(s.kind in KIND_LABELS)) return false;
  const lengths = [s.sec, s.km, s.until].filter((l) => l !== undefined);
  if (lengths.length !== 1) return false;
  if (!(typeof s.until === "string" || isPositive(lengths[0]))) return false;
  return s.pace !== undefined ? ZONE_ORDER.includes(s.pace) : typeof s.effort === "string";
}

/** Whether stored or imported data is a usable workout. */
export function isWorkout(w: unknown): w is WorkoutPart[] {
  return (
    Array.isArray(w) &&
    w.length > 0 &&
    w.every((p) =>
      p && typeof p === "object" && "repeat" in p
        ? Number.isInteger(p.repeat) && p.repeat > 0 && p.repeat <= 100 && Array.isArray(p.steps) && p.steps.length > 0 && p.steps.every(isStep)
        : isStep(p),
    )
  );
}

export function isCoaching(c: any): c is Coaching {
  return Boolean(c) && typeof c.why === "string" && typeof c.feel === "string" && (c.fuel === undefined || typeof c.fuel === "string");
}
