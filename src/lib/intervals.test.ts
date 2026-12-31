import { describe, expect, it } from "vitest";
import { LIBRARY } from "../data/library";
import { PLANS } from "../data/plans";
import type { Session } from "../types";
import { intervalsEvent, intervalsText } from "./intervals";
import { computePaces } from "./paces";
import { snapshotOf } from "./sessions";

const paces = computePaces({ fiveK: 1500 })!; // 25:00, so 5:00 /km

describe("intervalsText", () => {
  it("writes steps, repeats and pace ranges", () => {
    const text = intervalsText(
      [
        { kind: "warmup", sec: 600, pace: "easy" },
        { repeat: 3, steps: [{ kind: "run", km: 1, pace: "race" }, { kind: "recover", sec: 75, effort: "Walk", walk: true }] },
        { kind: "cooldown", sec: 300, pace: "easy" },
      ],
      paces,
    );
    expect(text).toBe(
      [
        "- Warm-up 10m 6:15-6:36/km Pace intensity=warmup",
        "",
        "3x",
        "- Run 1km 4:55-5:05/km Pace intensity=active",
        "- Walk 1m15s intensity=recovery",
        "",
        "- Cool-down 5m 6:15-6:36/km Pace intensity=cooldown",
      ].join("\n"),
    );
  });

  it("ends open steps with the lap button", () => {
    expect(intervalsText([{ kind: "recover", until: "Back at the bottom", effort: "Walk down" }], paces)).toBe(
      "- Press lap Walk down 1m intensity=recovery",
    );
  });

  it("leaves paces out until a 5km time is set", () => {
    expect(intervalsText([{ kind: "run", km: 5, pace: "easy" }], null)).toBe("- Run 5km intensity=active");
  });

  it("never lets a number from the effort wording into a step", () => {
    const workouts = [...LIBRARY, ...PLANS.flatMap((p) => p.weeks.flatMap((w) => Object.values(w.runs)))].flatMap((a) => (a.workout ? [a.workout] : []));
    expect(workouts.length).toBeGreaterThan(40);
    const step = /^- (Press lap )?[^\d]+ (\d+(\.\d+)?km|\d+m(\d+s)?|\d+s)( \d+:\d\d-\d+:\d\d\/km Pace)? intensity=\w+$/;
    for (const w of workouts) {
      for (const line of intervalsText(w, paces).split("\n")) if (line && !/^\d+x$/.test(line)) expect(line).toMatch(step);
    }
  });
});

describe("intervalsEvent", () => {
  const session = (id: string): Session => {
    const a = LIBRARY.find((x) => x.id === id)!;
    return { id: "abc", activityId: id, date: "2027-01-05", done: false, snapshot: snapshotOf(a) };
  };

  it("makes a run into a dated event with a lasting id", () => {
    const run = LIBRARY.find((a) => a.id === "easy-5k")!;
    expect(intervalsEvent(session("easy-5k"), run, paces)).toMatchObject({
      category: "WORKOUT",
      type: "Run",
      start_date_local: "2027-01-05T00:00:00",
      name: run.title,
      external_id: "training-week-abc",
    });
  });

  it("skips activities with no workout", () => {
    expect(intervalsEvent(session("str-a"), LIBRARY.find((a) => a.id === "str-a"), paces)).toBeNull();
  });
});
