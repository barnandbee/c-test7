import { CATEGORIES } from "../data/categories";
import { activitiesForPicker } from "../lib/activities";
import { DAY_NAMES, formatShort, fromIso } from "../lib/dates";
import type { Activity, AppData, Session } from "../types";
import { Sheet } from "./Sheet";

interface Props {
  data: AppData;
  date: string;
  /** Swapping this out: offer activities of the same kind. */
  swapping?: Session;
  onPick: (a: Activity) => void;
  onClose: () => void;
}

function PickList({ items, onPick }: { items: Activity[]; onPick: (a: Activity) => void }) {
  return (
    <ul class="pick">
      {items.map((a) => (
        <li key={a.id}>
          <button type="button" style={{ "--c": `var(--${a.category})` }} onClick={() => onPick(a)}>
            <span class="t">{a.title}</span>
            <span class="meta">
              {CATEGORIES[a.category].one}
              {a.duration && ` · ${a.duration}`}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

export function AddSessionSheet({ data, date, swapping, onPick, onClose }: Props) {
  const kind = (c: string) => (c === "spice" ? "easy" : c);
  const suits = (a: Activity) => !swapping || (kind(a.category) === kind(swapping.snapshot.category) && a.id !== swapping.activityId);
  const picker = activitiesForPicker(data);
  const favourites = picker.favourites.filter(suits);
  const others = picker.others.filter(suits);
  const day = DAY_NAMES[(fromIso(date).getDay() + 6) % 7];
  return (
    <Sheet title={swapping ? `Swap ${swapping.snapshot.short}` : `Add to ${day} ${formatShort(date)}`} onClose={onClose}>
      {favourites.length > 0 && (
        <>
          <h3 class="pick-title">★ Favourites</h3>
          <PickList items={favourites} onPick={onPick} />
        </>
      )}
      <h3 class="pick-title">{favourites.length > 0 ? "Everything else" : "All activities"}</h3>
      <PickList items={others} onPick={onPick} />
    </Sheet>
  );
}
