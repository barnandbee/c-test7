import type { Activity, Session, WorkoutPart, WorkoutStep } from "../types";
import { formatTime, type Paces } from "./paces";
import { isRepeat, KIND_LABELS } from "./workout";

// Turns planned runs into Intervals.icu calendar events. Intervals.icu reads a
// workout's steps from the event's description, one "- " line per step, and
// sends them on to Garmin Connect.

const INTENSITY: Record<WorkoutStep["kind"], string> = {
  warmup: "warmup",
  run: "active",
  recover: "recovery",
  cooldown: "cooldown",
};

/** Race and goal pace are single figures, but a watch needs a range: this many seconds either side. */
const PACE_MARGIN = 5;

function paceRange(step: WorkoutStep, paces: Paces): [number, number] | null {
  if (!step.pace) return null;
  if (step.pace === "race" || step.pace === "goal") return [paces[step.pace] - PACE_MARGIN, paces[step.pace] + PACE_MARGIN];
  return paces[step.pace];
}

/** The step's name on the watch. Kept free of digits, which would be read as a length or target. */
function cue(step: WorkoutStep): string {
  const words = step.effort?.split(/[,:]/)[0].trim();
  return words && !/\d/.test(words) ? words : KIND_LABELS[step.kind];
}

function length(step: WorkoutStep): string {
  if (step.km !== undefined) return `${step.km}km`;
  const sec = step.sec ?? 60;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m ? `${m}m` : ""}${s ? `${s}s` : ""}`;
}

function stepLine(step: WorkoutStep, paces: Paces | null): string {
  const range = paces && paceRange(step, paces);
  return [
    "-",
    // Open-ended steps finish when you press lap. The length is only a placeholder.
    ...(step.until ? ["Press lap"] : []),
    cue(step),
    length(step),
    ...(range ? [`${formatTime(range[0])}-${formatTime(range[1])}/km Pace`] : []),
    `intensity=${INTENSITY[step.kind]}`,
  ].join(" ");
}

/** A workout in Intervals.icu's text format. Blank lines mark where repeats start and end. */
export function intervalsText(parts: WorkoutPart[], paces: Paces | null): string {
  return parts
    .map((p) => (isRepeat(p) ? `\n${p.repeat}x\n${p.steps.map((s) => stepLine(s, paces)).join("\n")}\n` : stepLine(p, paces)))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export interface IntervalsEvent {
  category: "WORKOUT";
  type: "Run";
  start_date_local: string;
  name: string;
  description: string;
  external_id: string;
}

/** The calendar event for a planned run, or null if it has no workout to send. */
export function intervalsEvent(session: Session, activity: Activity | undefined, paces: Paces | null): IntervalsEvent | null {
  if (!activity?.workout) return null;
  return {
    category: "WORKOUT",
    type: "Run",
    start_date_local: `${session.date}T00:00:00`,
    name: session.snapshot.title,
    description: intervalsText(activity.workout, paces),
    external_id: `training-week-${session.id}`,
  };
}
