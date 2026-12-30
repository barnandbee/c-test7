export type Category = "easy" | "spice" | "strength" | "mobility" | "bonus";

/** Which of your training paces a run activity uses. */
export type PaceZone = "easy" | "recovery" | "long" | "tempo" | "goal" | "race";

/**
 * One step of a structured workout. Its length is exactly one of `sec`, `km`
 * or `until` (open-ended: press lap when you get there).
 */
export interface WorkoutStep {
  kind: "warmup" | "run" | "recover" | "cooldown";
  sec?: number;
  km?: number;
  until?: string;
  /** Run at one of your paces, worked out from your 5km time… */
  pace?: PaceZone;
  /** …or by feel, e.g. "Hard, about 9 out of 10". */
  effort?: string;
  walk?: boolean;
}

export interface WorkoutRepeat {
  repeat: number;
  steps: WorkoutStep[];
}

export type WorkoutPart = WorkoutStep | WorkoutRepeat;

/** Coaching notes for a session. */
export interface Coaching {
  why: string;
  feel: string;
  fuel?: string;
}

export interface Link {
  label: string;
  url: string;
}

export interface Exercise {
  name: string;
  /** Sets, reps and weight as free text, e.g. "10 reps · 5kg". */
  dose: string;
  howTo: string;
}

export interface Activity {
  id: string;
  category: Category;
  title: string;
  /** Short name used on diary chips. */
  short: string;
  /** Free text, e.g. "30–35 min". */
  duration: string;
  description: string;
  steps?: string[];
  links?: Link[];
  exercises?: Exercise[];
  /** Leg-heavy session: triggers the "day before a spice run" warning. */
  legs?: boolean;
  /** The week's long run: warns if a hard run is the day before or after. */
  long?: boolean;
  /** Counts as the weekly neck and shoulders mobility session. */
  neck?: boolean;
  /** Which of your paces to show on the card, e.g. ["tempo", "easy"]. */
  paces?: PaceZone[];
  /** Structured steps for a run, in order. */
  workout?: WorkoutPart[];
  coaching?: Coaching;
}

/** An activity you created. Deleted ones are kept (hidden) so past sessions still resolve. */
export interface CustomActivity extends Activity {
  custom: true;
  deleted?: boolean;
}

/** What a session remembers about its activity, so history survives library edits. */
export interface ActivitySnapshot {
  title: string;
  short: string;
  category: Category;
  legs?: boolean;
  long?: boolean;
  neck?: boolean;
}

export interface ExerciseLog {
  name: string;
  sets?: number;
  reps?: number;
  weightKg?: number;
}

export interface SessionLog {
  distanceKm?: number;
  durationMin?: number;
  /** 1–10 */
  effort?: number;
  weightKg?: number;
  note?: string;
  exercises?: ExerciseLog[];
}

export interface Session {
  id: string;
  activityId: string;
  /** Local date, YYYY-MM-DD. */
  date: string;
  done: boolean;
  snapshot: ActivitySnapshot;
  log?: SessionLog;
  /** Where it came from, if a plan put it here. Kept if it's moved or swapped. */
  plan?: { run: string; week: number; slot: string };
}

/** A plan you started. */
export interface PlanRun {
  id: string;
  planId: string;
  /** Monday of week 1. */
  start: string;
  /** Goal time for the plan's race, in seconds. */
  goalSec: number;
  /** Date it was stopped early. */
  ended?: string;
}

/** Times in seconds. Ranges are seconds per km, [faster, slower]. */
export interface PaceSettings {
  fiveK?: number;
  tenK?: number;
  easyOverride?: [number, number];
  tempoOverride?: [number, number];
  /** Local date the race times were last changed. */
  updated?: string;
}

export interface Settings {
  targets: Record<Category, number>;
  favourites: string[];
  paces: PaceSettings;
}

export interface AppData {
  version: number;
  sessions: Session[];
  customActivities: CustomActivity[];
  plans: PlanRun[];
  settings: Settings;
}
