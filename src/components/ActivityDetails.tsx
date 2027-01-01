import { exerciseVideoUrl, youtubeId } from "../lib/activities";
import { paceLines, type Paces } from "../lib/paces";
import type { Activity } from "../types";
import { VideoEmbed } from "./VideoEmbed";
import { WorkoutView } from "./WorkoutView";

/** Everything about an activity: what to do, why, and how. Used in the library and on planned sessions. */
export function ActivityDetails({ activity: a, paces }: { activity: Activity; paces: Paces | null }) {
  const lines = !a.workout && paces && a.paces?.length ? paceLines(paces, a.paces, a.category === "spice") : [];
  const steps = a.steps && a.steps.length > 0 && (
    <ol>
      {a.steps.map((s, i) => (
        <li key={i}>{s}</li>
      ))}
    </ol>
  );
  const links = (a.links ?? []).map((l) => ({ ...l, video: youtubeId(l.url) }));
  const pages = links.filter((l) => !l.video);
  return (
    <>
      {a.description && <p>{a.description}</p>}
      {a.workout && <WorkoutView parts={a.workout} paces={paces} />}
      {lines.length > 0 && (
        <dl class="pace-lines">
          {lines.map((l) => (
            <div key={l.zone}>
              <dt>{l.label}</dt>
              <dd>{l.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {!paces && (a.paces?.length ?? 0) > 0 && (
        <p class="muted small">
          Add your 5km time on the <a href="#/paces">Paces</a> tab to see your paces for this run.
        </p>
      )}
      {a.coaching && (
        <dl class="coaching">
          <dt>Why</dt>
          <dd>{a.coaching.why}</dd>
          <dt>How it should feel</dt>
          <dd>{a.coaching.feel}</dd>
          {a.coaching.fuel && (
            <>
              <dt>Food and drink</dt>
              <dd>{a.coaching.fuel}</dd>
            </>
          )}
        </dl>
      )}
      {a.workout && steps ? (
        <details class="more-steps">
          <summary>Tips and ways to progress</summary>
          {steps}
        </details>
      ) : (
        steps
      )}
      {a.exercises?.map((e, i) => (
        <div class="ex" key={i}>
          <b>{e.name}</b>
          {e.dose && <span class="dose">{e.dose}</span>}
          {e.howTo && <p>{e.howTo}</p>}
          <a href={exerciseVideoUrl(e.name)} target="_blank" rel="noopener">
            Watch how to do a {e.name.toLowerCase()}
          </a>
        </div>
      ))}
      {links.map((l) => l.video && <VideoEmbed key={l.video} id={l.video} label={l.label} url={l.url} />)}
      {pages.length > 0 && (
        <div class="links">
          {pages.map((l, i) => (
            <a key={i} href={l.url} target="_blank" rel="noopener">
              {l.label}
            </a>
          ))}
        </div>
      )}
    </>
  );
}
