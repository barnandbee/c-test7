import type { WorkoutPart, WorkoutStep } from "../types";
import type { Paces } from "../lib/paces";
import { estimateWorkout, isRepeat, KIND_LABELS, lengthText, targetText, workoutProfile } from "../lib/workout";

function Step({ step, paces }: { step: WorkoutStep; paces: Paces | null }) {
  return (
    <li class={`wo-step ${step.kind}`}>
      <span class="wo-main">
        <b>{lengthText(step)}</b> <span class="muted">{KIND_LABELS[step.kind]}</span>
      </span>
      <span class="wo-target">{targetText(step, paces)}</span>
    </li>
  );
}

/** A run laid out step by step, with a picture of how hard it is over time. */
export function WorkoutView({ parts, paces }: { parts: WorkoutPart[]; paces: Paces | null }) {
  const estimate = estimateWorkout(parts, paces);
  return (
    <div class="workout">
      {estimate && (
        <p class="wo-total">
          About {estimate.minutes} min · {estimate.km} km
        </p>
      )}
      <div class="wo-profile" aria-hidden="true">
        {workoutProfile(parts).map((b, i) => (
          <span key={i} class={`l${b.level}`} style={{ flexGrow: b.sec }} />
        ))}
      </div>
      <ol class="wo-steps">
        {parts.map((p, i) =>
          isRepeat(p) ? (
            <li class="wo-repeat" key={i}>
              <span class="wo-times">Repeat {p.repeat} times</span>
              <ol class="wo-steps">
                {p.steps.map((s, j) => (
                  <Step key={j} step={s} paces={paces} />
                ))}
              </ol>
            </li>
          ) : (
            <Step key={i} step={p} paces={paces} />
          ),
        )}
      </ol>
    </div>
  );
}
