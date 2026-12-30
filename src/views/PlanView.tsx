import { useState } from "preact/hooks";
import { PLANS, type PlanDef } from "../data/plans";
import { addDays, DAY_NAMES, formatShort, fromIso, mondayOf, today } from "../lib/dates";
import { computePaces, formatTime, parseTime, type Paces } from "../lib/paces";
import { activePlan, pacesOn, planDef, planEnd, plannedKm, setGoal, startPlan, stopPlan, suggestGoal, type LongDay } from "../lib/plan";
import type { AppData, PlanRun } from "../types";
import type { Update } from "../app";
import { ChartTable, ColumnChart } from "../components/Charts";

interface Props {
  data: AppData;
  update: Update;
  onOpenWeek: (monday: string) => void;
  toast: (msg: string) => void;
}

function Distances({ plan, paces }: { plan: PlanDef; paces: Paces | null }) {
  const columns = plan.weeks.map((w, i) => ({ label: `${i + 1}`, longLabel: `Week ${i + 1}: ${w.focus}`, value: plannedKm(plan, i + 1, paces) }));
  return (
    <>
      <p class="muted small">Planned running each week, in km. The dips are lighter weeks, so your body can catch up.</p>
      <ColumnChart data={columns} unit="km" title="Planned running km per week" />
      <ChartTable caption="Planned running per week" head={["Week", "Distance"]} rows={columns.map((c) => [c.longLabel, `${c.value} km`])} />
    </>
  );
}

function GoalField({ value, onInput, error }: { value: string; onInput: (v: string) => void; error: string }) {
  return (
    <label class="field">
      <span>10km goal (m:ss)</span>
      <input
        inputMode="decimal"
        value={value}
        onInput={(e) => onInput(e.currentTarget.value)}
        placeholder="50:00"
        aria-invalid={Boolean(error)}
        aria-describedby={error ? "goal-error" : undefined}
      />
      {error && (
        <span class="field-error" id="goal-error">
          {error}
        </span>
      )}
    </label>
  );
}

const GOAL_ERROR = "Enter a time like 48:30.";

function ChoosePlan({ data, update, onOpenWeek, toast }: Props) {
  const now = today();
  const plan = PLANS[0];
  const { fiveK, tenK } = data.settings.paces;
  const suggested = suggestGoal(fiveK, tenK);
  const thisMonday = mondayOf(now);
  const [start, setStart] = useState(now === thisMonday ? now : addDays(thisMonday, 7));
  const [longDay, setLongDay] = useState<LongDay>(6);
  const [goal, setGoalText] = useState(suggested ? formatTime(suggested) : "");
  const [error, setError] = useState("");
  const monday = start ? mondayOf(start) : "";
  const end = monday && addDays(monday, plan.weeks.length * 7 - 1);
  const clashes = data.sessions.filter((s) => !s.done && monday && s.date >= monday && s.date <= end).length;

  const submit = (e: Event) => {
    e.preventDefault();
    const goalSec = parseTime(goal);
    if (!goalSec) return setError(GOAL_ERROR);
    if (!monday) return;
    update((d) => startPlan(d, { planId: plan.id, start: monday, longDay, goalSec }, now));
    toast(`Plan added from ${formatShort(monday)}`);
    onOpenWeek(monday);
  };

  return (
    <>
      <section aria-labelledby="choose-title">
        <h2 id="choose-title">{plan.title}</h2>
        <p>{plan.summary}</p>
        <Distances plan={plan} paces={computePaces(data.settings.paces)} />
      </section>
      <section aria-labelledby="start-title">
        <h2 id="start-title">Start this plan</h2>
        <form class="form" onSubmit={submit} noValidate>
          {!fiveK && (
            <p class="alert">
              Add your 5km time on the <a href="#/paces">Paces</a> tab first, so the workouts show your paces.
            </p>
          )}
          <div class="field-row">
            <label class="field">
              <span>First week</span>
              <input type="date" value={start} min={thisMonday} required onInput={(e) => setStart(e.currentTarget.value)} />
            </label>
            <GoalField value={goal} onInput={setGoalText} error={error} />
          </div>
          {monday && (
            <p class="muted small">
              Week 1 starts on Monday {formatShort(monday)}. The 10km is on the weekend of {formatShort(addDays(end, -1))}–{formatShort(end)}.
            </p>
          )}
          {suggested && (
            <p class="muted small">
              {formatTime(suggested)} is a suggestion{fiveK && tenK ? ", between your 10km time and what your 5km predicts" : " from your race times"}. You can change it at any point.
            </p>
          )}
          <label class="field">
            <span>Usual long run day</span>
            <select value={String(longDay)} onChange={(e) => setLongDay(Number(e.currentTarget.value) as LongDay)}>
              <option value="6">Sunday</option>
              <option value="5">Saturday</option>
            </select>
          </label>
          <p class="muted small">You can switch it for any week on the Week tab.</p>
          {clashes > 0 && (
            <p class="muted small">
              You already have {clashes} {clashes === 1 ? "session" : "sessions"} planned in those weeks. {clashes === 1 ? "It’ll" : "They’ll"} stay, so check for doubles.
            </p>
          )}
          <div class="actions">
            <button type="submit" class="btn">
              Start plan
            </button>
          </div>
        </form>
      </section>
    </>
  );
}

function CurrentPlan({ data, run, update, onOpenWeek, toast }: Props & { run: PlanRun }) {
  const now = today();
  const plan = planDef(run.planId)!;
  const paces = pacesOn(data, run.start);
  const [goal, setGoalText] = useState(formatTime(run.goalSec));
  const [error, setError] = useState("");
  const thisMonday = mondayOf(now);

  return (
    <>
      <section aria-labelledby="plan-title">
        <h2 id="plan-title">{plan.title}</h2>
        <p>
          {now < run.start ? `Starts on Monday ${formatShort(run.start)}. ` : ""}
          The 10km is on the weekend of {formatShort(addDays(planEnd(run), -1))}–{formatShort(planEnd(run))}.
        </p>
        <Distances plan={plan} paces={paces} />
      </section>

      <section aria-labelledby="weeks-title">
        <h2 id="weeks-title">Week by week</h2>
        <ol class="plan-weeks">
          {plan.weeks.map((w, i) => {
            const monday = addDays(run.start, i * 7);
            const sessions = data.sessions
              .filter((s) => s.plan?.run === run.id && s.plan.week === i + 1)
              .sort((a, b) => a.date.localeCompare(b.date));
            const current = monday === thisMonday;
            return (
              <li key={i} class={current ? "current" : ""}>
                <details open={current}>
                  <summary>
                    <span class="pw-main">
                      <b>
                        Week {i + 1}: {w.focus}
                      </b>
                      <span class="muted small">
                        {formatShort(monday)} · {plannedKm(plan, i + 1, paces)} km · {sessions.filter((s) => s.done).length} of {sessions.length} done
                        {current ? " · this week" : ""}
                      </span>
                    </span>
                  </summary>
                  <p>{w.note}</p>
                  <ul class="pw-sessions">
                    {sessions.map((s) => (
                      <li key={s.id} style={{ "--c": `var(--${s.snapshot.category})` }}>
                        <span class="muted">{DAY_NAMES[(fromIso(s.date).getDay() + 6) % 7]}</span> {s.snapshot.title}
                        {s.done && <span class="muted"> ✓ done</span>}
                      </li>
                    ))}
                  </ul>
                  <button type="button" class="btn-plain" onClick={() => onOpenWeek(monday)}>
                    Open week {i + 1}
                  </button>
                </details>
              </li>
            );
          })}
        </ol>
      </section>

      <section aria-labelledby="change-title">
        <h2 id="change-title">Change the plan</h2>
        <form
          class="form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            const sec = parseTime(goal);
            setError(sec ? "" : GOAL_ERROR);
            if (!sec) return;
            setGoalText(formatTime(sec));
            update((d) => setGoal(d, run.id, sec));
            toast("Goal saved");
          }}
        >
          <GoalField value={goal} onInput={setGoalText} error={error} />
          <p class="muted small">
            Sets your goal pace: {formatTime(run.goalSec / plan.raceKm)} /km. Your other paces come from your 5km time on the{" "}
            <a href="#/paces">Paces</a> tab.
          </p>
          <div class="actions">
            <button type="submit" class="btn">
              Save goal
            </button>
            <button
              type="button"
              class="btn-plain danger"
              onClick={() => {
                if (!confirm("Stop this plan and go back to the pick list? Finished sessions stay. Unfinished ones from today on are removed.")) return;
                update((d) => stopPlan(d, run.id, now));
                toast("Plan stopped");
              }}
            >
              Stop plan
            </button>
          </div>
        </form>
      </section>
    </>
  );
}

export function PlanView(props: Props) {
  const run = activePlan(props.data, today());
  return run ? <CurrentPlan key={run.id} {...props} run={run} /> : <ChoosePlan {...props} />;
}
