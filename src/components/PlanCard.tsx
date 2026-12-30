import type { AppData } from "../types";
import type { Update } from "../app";
import { addDays, formatShort, today } from "../lib/dates";
import { activePlan, longDayOf, pacesOn, plannedKm, planWeekAt, setLongDay, type LongDay } from "../lib/plan";

const DAYS: [LongDay, string][] = [
  [5, "Sat"],
  [6, "Sun"],
];

/** Top of the Week tab: where you are in your plan, or a way to start one. */
export function PlanCard({ data, monday, update }: { data: AppData; monday: string; update: Update }) {
  const now = today();
  const at = planWeekAt(data, monday);
  if (!at) {
    const active = activePlan(data, now);
    return (
      <p class="plan-card">
        {active ? `Your plan starts on ${formatShort(active.start)}. ` : "Want your weeks planned for you? "}
        <a href="#/plan">{active ? "See the plan" : "Follow a training plan"}</a>
      </p>
    );
  }
  const { run, plan, week, def } = at;
  const longDay = addDays(monday, 6) >= now && !run.ended ? longDayOf(data, run.id, week, monday) : undefined;
  return (
    <section class="plan-card" aria-label="Your plan this week">
      <div class="plan-card-head">
        <h2>
          Week {week} of {plan.weeks.length}: {def.focus}
        </h2>
        <a href="#/plan">Whole plan</a>
      </div>
      <p>{def.note}</p>
      <p class="muted small">
        About {plannedKm(plan, week, pacesOn(data, monday))} km of running{def.light && def.focus !== "Lighter week" ? ", kept light" : ""}.
      </p>
      {longDay && (
        <div class="long-day">
          <span id="long-day">{week === plan.weeks.length ? "10km day" : "Long run this week"}</span>
          <div class="segmented" role="group" aria-labelledby="long-day">
            {DAYS.map(([d, label]) => (
              <button
                type="button"
                key={d}
                aria-pressed={longDay === d}
                onClick={() => d !== longDay && update((x) => setLongDay(x, run.id, week, monday, d, now))}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
