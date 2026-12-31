import { addDays, DAY_NAMES, formatShort, fromIso, mondayOf } from "../lib/dates";
import { originalActivity, pacesOn } from "../lib/plan";
import type { Activity, AppData, Session } from "../types";
import { ActivityDetails } from "./ActivityDetails";
import { SendToWatch } from "./SendToWatch";
import { Sheet } from "./Sheet";

interface Props {
  data: AppData;
  session: Session;
  activity: Activity | undefined;
  onDone: () => void;
  onCalendar: () => void;
  onMove: (date: string) => void;
  onSwap: () => void;
  onRestore: (original: Activity) => void;
  onRemove: () => void;
  onClose: () => void;
}

/** A planned session: what to do before you do it, and ways to change it. */
export function PlannedSheet({ data, session, activity, onDone, onCalendar, onMove, onSwap, onRestore, onRemove, onClose }: Props) {
  const dayIndex = (fromIso(session.date).getDay() + 6) % 7;
  const monday = mondayOf(session.date);
  const original = originalActivity(data, session);
  return (
    <Sheet title={session.snapshot.title} onClose={onClose}>
      <div class="item-body" style={{ "--c": `var(--${session.snapshot.category})` }}>
        <p class="muted">
          {DAY_NAMES[dayIndex]} {formatShort(session.date)}
        </p>
        {activity ? (
          <ActivityDetails activity={activity} paces={pacesOn(data, session.date)} />
        ) : (
          <p>This activity is no longer in the library, so there are no details to show.</p>
        )}
        <div class="actions">
          <button type="button" class="btn" onClick={onDone}>
            Mark as done
          </button>
          <button type="button" class="btn-plain" onClick={onCalendar}>
            Add to calendar
          </button>
        </div>
        {activity?.workout && <SendToWatch session={session} activity={activity} paces={pacesOn(data, session.date)} onClose={onClose} />}
        <details class="more-steps change">
          <summary>Move, swap or skip</summary>
          <div class="addrow">
            <span>Move to</span>
            {DAY_NAMES.map((d, i) => (
              <button type="button" key={d} disabled={i === dayIndex} aria-label={`Move to ${d}`} onClick={() => onMove(addDays(monday, i))}>
                {d}
              </button>
            ))}
          </div>
          <label class="field move-date">
            <span>Or another date</span>
            <input type="date" value={session.date} onChange={(e) => e.currentTarget.value && onMove(e.currentTarget.value)} />
          </label>
          <div class="actions">
            <button type="button" class="btn-plain" onClick={onSwap}>
              Swap for something else
            </button>
            {original && (
              <button type="button" class="btn-plain" onClick={() => onRestore(original)}>
                Put back {original.short}
              </button>
            )}
            <button type="button" class="btn-plain danger" onClick={onRemove}>
              {session.plan ? "Skip" : "Remove"}
            </button>
          </div>
        </details>
      </div>
    </Sheet>
  );
}
