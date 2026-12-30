import { DAY_NAMES, formatShort, fromIso } from "../lib/dates";
import { computePaces } from "../lib/paces";
import type { Activity, AppData, Session } from "../types";
import { ActivityDetails } from "./ActivityDetails";
import { Sheet } from "./Sheet";

interface Props {
  data: AppData;
  session: Session;
  activity: Activity | undefined;
  onDone: () => void;
  onCalendar: () => void;
  onClose: () => void;
}

/** A planned session: what to do, before you do it. */
export function PlannedSheet({ data, session, activity, onDone, onCalendar, onClose }: Props) {
  const day = DAY_NAMES[(fromIso(session.date).getDay() + 6) % 7];
  return (
    <Sheet title={session.snapshot.title} onClose={onClose}>
      <div class="planned item-body" style={{ "--c": `var(--${session.snapshot.category})` }}>
        <p class="muted">
          {day} {formatShort(session.date)}
        </p>
        {activity ? (
          <ActivityDetails activity={activity} paces={computePaces(data.settings.paces)} />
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
      </div>
    </Sheet>
  );
}
