// Training plans. Each week lists its runs; strength and mobility come from the
// plan's defaults unless the week says otherwise. Days are set by LAYOUTS in
// src/lib/plan.ts. Never change a plan's id, or the number of its weeks: past
// sessions point at "<plan id>/<week>/<slot>".

import type { Activity, Coaching, PaceZone, WorkoutPart, WorkoutStep } from "../types";
import { LIBRARY } from "./library";

export type RunSlot = "quality" | "easy1" | "easy2" | "long";
/** Slots filled straight from the library. */
export type LibrarySlot = "strengthA" | "strengthB" | "neck" | "mobility";
export type Slot = RunSlot | LibrarySlot;

/** A plan run. `base` is the library activity it's a version of, for stats and coaching notes. */
export type PlanActivity = Omit<Activity, "id"> & { base?: string };

export interface PlanWeek {
  focus: string;
  note: string;
  light?: boolean;
  runs: Partial<Record<RunSlot, PlanActivity>>;
  library: Partial<Record<LibrarySlot, string>>;
}

export interface PlanDef {
  id: string;
  title: string;
  summary: string;
  raceKm: number;
  weeks: PlanWeek[];
}

const min = (m: number) => m * 60;
const coachingFrom = (id: string): Coaching | undefined => LIBRARY.find((a) => a.id === id)?.coaching;
const warm = (m: number): WorkoutStep => ({ kind: "warmup", sec: min(m), pace: "easy" });
const cool = (m: number): WorkoutStep => ({ kind: "cooldown", sec: min(m), pace: "easy" });
const jog = (sec: number): WorkoutStep => ({ kind: "recover", sec, effort: "Easy jog" });

function easy(km: number): PlanActivity {
  return {
    base: "easy-5k", category: "easy", title: `Easy run: ${km} km`, short: `Easy ${km} km`, duration: "", paces: ["easy"],
    description: "Steady and relaxed. Slow down on hills or in the wind and let the pace go.",
    workout: [{ kind: "run", km, pace: "easy" }],
    coaching: coachingFrom("easy-5k"),
  };
}

function strides(km: number): PlanActivity {
  return {
    base: "easy-strides", category: "easy", title: `Easy ${km} km + strides`, short: `${km} km + strides`, duration: "", paces: ["easy"],
    description: "An easy run with four short, quick bursts at the end.",
    workout: [
      { kind: "run", km, pace: "easy" },
      { kind: "recover", sec: 90, effort: "Walk and settle your breathing", walk: true },
      { repeat: 4, steps: [
        { kind: "run", sec: 20, effort: "Build smoothly to 80–90%, then ease off" },
        { kind: "recover", sec: 70, effort: "Walk until you’ve recovered", walk: true },
      ] },
    ],
    coaching: coachingFrom("easy-strides"),
  };
}

function long(km: number): PlanActivity {
  return {
    base: "spice-long", category: "easy", long: true, title: `Long run: ${km} km`, short: `Long ${km} km`, duration: "", paces: ["long"],
    description: "The week’s longest run. Stay relaxed. Walk breaks are fine and still count.",
    workout: [{ kind: "run", km, pace: "long" }],
    coaching: coachingFrom("spice-long"),
  };
}

function hard(base: string, title: string, short: string, paces: PaceZone[], description: string, workout: WorkoutPart[], coaching?: Coaching): PlanActivity {
  return { base, category: "spice", title, short, duration: "", paces, description, workout, coaching: coaching ?? coachingFrom(base) };
}

const goalReps = (reps: number, km: number, restSec: number, warmMin: number, coolMin: number): PlanActivity =>
  hard("spice-km", `10km pace: ${reps} × ${km} km`, `${reps} × ${km} km at 10km`, ["goal", "easy"],
    "Reps at the pace you’re aiming for on the day.",
    [warm(warmMin), { repeat: reps, steps: [{ kind: "run", km, pace: "goal" }, jog(restSec)] }, cool(coolMin)],
    {
      why: "These teach your legs and breathing what goal pace feels like, so it’s familiar on race day.",
      feel: "About 7 out of 10. The first rep should feel controlled, the last one hard but even. If you can’t hold the pace, slow down and finish the reps.",
    });

const tempo = (reps: number, minutes: number, warmMin: number, coolMin: number): PlanActivity =>
  hard("spice-tempo-5s", `Tempo: ${reps} × ${minutes} min`, `Tempo ${reps}×${minutes}`, ["tempo", "easy"],
    "Tempo running in blocks, with short jogs between.",
    [warm(warmMin), { repeat: reps, steps: [{ kind: "run", sec: min(minutes), pace: "tempo" }, jog(120)] }, cool(coolMin)]);

const BASICS: PlanWeek["library"] = { strengthA: "str-a", strengthB: "str-b", neck: "mob-ywt-neck", mobility: "mob-jr-10" };

export const PLANS: PlanDef[] = [
  {
    id: "10k-12",
    title: "10km in 12 weeks",
    summary: "Builds from three runs a week to four, then adds tempo, hills and 10km-pace work. Every fourth week or so is lighter, and it ends with a 10km race or time trial.",
    raceKm: 10,
    weeks: [
      { focus: "Settle in", note: "Three easy runs. The aim is to finish the week wanting more.", library: BASICS,
        runs: { quality: strides(3), easy1: easy(4), long: long(6) } },
      { focus: "Settle in", note: "The same shape, slightly further.", library: BASICS,
        runs: { quality: strides(3.5), easy1: easy(4), long: long(7) } },
      { focus: "Fourth run", note: "A fourth, short run joins in, along with your first faster session.", library: BASICS,
        runs: {
          quality: hard("spice-runrecover", "Short bursts: 6 × 1 min", "6 × 1 min", ["tempo", "easy"],
            "A gentle first taste of faster running.",
            [warm(8), { repeat: 6, steps: [{ kind: "run", sec: 60, pace: "tempo" }, jog(90)] }, cool(5)]),
          easy1: easy(3), easy2: easy(3), long: long(7),
        } },
      { focus: "Lighter week", note: "Less distance so your body catches up. Don’t add any.", light: true, library: BASICS,
        runs: { quality: strides(3), easy1: easy(3), easy2: easy(3), long: long(5) } },
      { focus: "Tempo", note: "Your first proper tempo session. Start it slower than you think you should.", library: BASICS,
        runs: { quality: tempo(3, 4, 8, 6), easy1: easy(3), easy2: easy(3), long: long(7.5) } },
      { focus: "Hills", note: "Hills build strength. Pick a slope you can run up with good form.", library: BASICS,
        runs: {
          quality: hard("spice-hills-30", "Hill repeats: 6 × 45 sec", "Hills 6×45s", ["easy"],
            "Short, strong climbs with a slow jog back down.",
            [warm(10), { repeat: 6, steps: [
              { kind: "run", sec: 45, effort: "Hard uphill, about 8 out of 10" },
              { kind: "recover", until: "Back at the bottom", effort: "Very slow jog down" },
            ] }, cool(8)]),
          easy1: easy(4), easy2: easy(3), long: long(8),
        } },
      { focus: "Tempo", note: "Longer tempo blocks and your longest run so far.", library: BASICS,
        runs: { quality: tempo(2, 8, 8, 7), easy1: easy(4), easy2: easy(3), long: long(9) } },
      { focus: "Lighter week", note: "An easier week before the hardest part of the plan.", light: true, library: BASICS,
        runs: { quality: strides(4), easy1: easy(3), easy2: easy(3), long: long(7) } },
      { focus: "10km pace", note: "The first session at your goal pace.", library: BASICS,
        runs: { quality: goalReps(4, 1, 90, 10, 7), easy1: easy(4), easy2: easy(3), long: long(10) } },
      { focus: "10km pace", note: "The biggest week. Get the sleep and food in, and cut an easy run short if you’re worn out.", library: BASICS,
        runs: { quality: goalReps(3, 2, 120, 8, 5), easy1: easy(3), easy2: easy(3), long: long(11) } },
      { focus: "Lighter week", note: "The hard work is done. Keep the legs moving and arrive fresh.", light: true, library: BASICS,
        runs: { quality: goalReps(3, 1, 90, 10, 7), easy1: easy(3), easy2: easy(3), long: long(7) } },
      { focus: "Race week", note: "Very little running and no strength work. Then your 10km.", light: true, library: { neck: "mob-ywt-neck", mobility: "mob-jr-10" },
        runs: {
          quality: hard("spice-runrecover", "Sharpener: 4 × 2 min", "4 × 2 min at 10km", ["goal", "easy"],
            "A short reminder of goal pace. You should finish feeling lively.",
            [warm(8), { repeat: 4, steps: [{ kind: "run", sec: 120, pace: "goal" }, jog(90)] }, cool(5)]),
          easy1: easy(3),
          long: {
            category: "spice", long: true, title: "10km race or time trial", short: "10km race", duration: "", paces: ["goal", "easy"],
            description: "Enter a local 10km, or pick a flat route you know. Log your time afterwards and update it on the Paces tab.",
            workout: [warm(10), { kind: "run", km: 10, pace: "goal" }, cool(5)],
            coaching: {
              why: "This is what the last eleven weeks were for. It also gives you an up-to-date time to set your next paces from.",
              feel: "Controlled for 3 km, working by 5 km, hard from 7 km. Run the first kilometre at goal pace or a touch slower, never faster.",
              fuel: "Eat what you normally eat before a long run, 2–3 hours ahead. Nothing new on the day. You don’t need gels for 10 km.",
            },
          },
        } },
    ],
  },
];
