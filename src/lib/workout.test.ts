import { describe, expect, it } from "vitest";
import { LIBRARY } from "../data/library";
import type { WorkoutPart } from "../types";
import { blankActivity } from "./activities";
import { emptyData, migrate } from "./migrations";
import { computePaces } from "./paces";
import { estimateWorkout, expandSteps, isCoaching, isWorkout, lengthText, targetText, workoutProfile, workoutText } from "./workout";

const paces = computePaces({ fiveK: 1500 })!; // 25:00, so 5:00 /km
const REPEATS: WorkoutPart[] = [
  { kind: "warmup", sec: 600, pace: "easy" },
  { repeat: 3, steps: [{ kind: "run", km: 1, pace: "race" }, { kind: "recover", sec: 120, effort: "Walk", walk: true }] },
];
const runs = LIBRARY.filter((a) => a.category === "easy" || a.category === "spice");

describe("library workouts", () => {
  it("gives every run a valid workout and coaching notes", () => {
    for (const a of runs) {
      expect(isWorkout(a.workout), a.id).toBe(true);
      expect(isCoaching(a.coaching), a.id).toBe(true);
    }
  });

  it("keeps every run except the long run within an hour, even for a 30-minute 5km runner", () => {
    const slower = computePaces({ fiveK: 1800 });
    for (const a of runs.filter((r) => r.id !== "spice-long")) {
      expect(estimateWorkout(a.workout!, slower)!.minutes, a.id).toBeLessThanOrEqual(60);
    }
  });

  it("only uses paces the card also lists", () => {
    for (const a of runs) {
      for (const s of expandSteps(a.workout!)) if (s.pace) expect(a.paces, a.id).toContain(s.pace);
    }
  });
});

describe("workout text", () => {
  it("writes lengths", () => {
    expect(lengthText({ kind: "run", sec: 600 })).toBe("10 min");
    expect(lengthText({ kind: "run", sec: 75 })).toBe("1 min 15 sec");
    expect(lengthText({ kind: "run", sec: 25 })).toBe("25 sec");
    expect(lengthText({ kind: "run", km: 3.5 })).toBe("3.5 km");
    expect(lengthText({ kind: "recover", until: "Back at the bottom" })).toBe("Back at the bottom");
  });

  it("shows your pace, or words until a 5km time is set", () => {
    expect(targetText({ kind: "run", km: 1, pace: "race" }, paces)).toBe("5:00 /km");
    expect(targetText({ kind: "run", km: 1, pace: "race" }, null)).toBe("5km race pace");
    expect(targetText({ kind: "run", sec: 30, effort: "Hard" }, paces)).toBe("Hard");
  });

  it("writes repeats as an indented list", () => {
    expect(workoutText(REPEATS, paces)).toBe(
      "Warm-up: 10 min, 6:15–6:36 /km\n3 times:\n  - Run: 1 km, 5:00 /km\n  - Recover: 2 min, Walk",
    );
  });
});

describe("estimates", () => {
  it("adds up time and distance across repeats", () => {
    // 10 min warm-up (1.56 km) + 3 × (5 min, 1 km) + 3 × (2 min walk, 0.2 km)
    expect(estimateWorkout(REPEATS, paces)).toEqual({ minutes: 31, km: 5 });
  });

  it("needs a 5km time", () => {
    expect(estimateWorkout(REPEATS, null)).toBeNull();
  });

  it("draws one block per step, recoveries lowest", () => {
    expect(workoutProfile(REPEATS).map((b) => b.level)).toEqual([2, 4, 1, 4, 1, 4, 1]);
  });
});

describe("stored workouts", () => {
  const custom = (workout: unknown) => ({
    ...emptyData(),
    version: 3,
    customActivities: [{ ...blankActivity(), title: "Mine", workout }],
  });

  it("keeps a valid workout on a custom activity", () => {
    expect(migrate(custom(REPEATS)).customActivities[0].workout).toEqual(REPEATS);
  });

  it("drops a broken one but keeps the activity", () => {
    for (const bad of ["x", [], [{ kind: "run" }], [{ kind: "run", sec: 10, km: 1, effort: "x" }], [{ kind: "run", sec: 60, pace: "warp" }], [{ repeat: 0, steps: [] }], [null]]) {
      const [a] = migrate(custom(bad)).customActivities;
      expect(a.title).toBe("Mine");
      expect(a.workout).toBeUndefined();
    }
  });
});
