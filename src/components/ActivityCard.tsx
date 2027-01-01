import { useState } from "preact/hooks";
import { DAY_NAMES } from "../lib/dates";
import { paceLines, type Paces } from "../lib/paces";
import type { Activity } from "../types";
import { ActivityDetails } from "./ActivityDetails";

interface Props {
  activity: Activity;
  favourite: boolean;
  paces: Paces | null;
  onToggleFavourite: () => void;
  onAdd: (a: Activity, dayIndex: number) => void;
  onDuplicate: () => void;
  /** Only for your own activities. */
  onEdit?: () => void;
}

export function ActivityCard({ activity: a, favourite, paces, onToggleFavourite, onAdd, onDuplicate, onEdit }: Props) {
  const [open, setOpen] = useState(false);
  const bodyId = `b-${a.id}`;
  const lines = paces && a.paces?.length ? paceLines(paces, a.paces, a.category === "spice") : [];
  return (
    <article class="item" style={{ "--c": `var(--${a.category})` }}>
      <div class="item-top">
        <button type="button" class="head" aria-expanded={open} aria-controls={bodyId} onClick={() => setOpen(!open)}>
          <span class="t">
            {a.title}
            {onEdit && <span class="badge">Mine</span>}
            {lines[0] && (
              <span class="head-pace">
                {lines[0].label}: {lines[0].value}
              </span>
            )}
          </span>
          <span class="time">{a.duration}</span>
        </button>
        <button
          type="button"
          class={`star${favourite ? " on" : ""}`}
          aria-pressed={favourite}
          aria-label={`Favourite: ${a.title}`}
          onClick={onToggleFavourite}
        >
          {favourite ? "★" : "☆"}
        </button>
      </div>
      <div class="body item-body" id={bodyId} hidden={!open}>
        {/* Only while open, so closing a card stops its video. */}
        {open && <ActivityDetails activity={a} paces={paces} />}
        <div class="addrow">
          <span>Add to</span>
          {DAY_NAMES.map((d, i) => (
            <button type="button" key={d} aria-label={`Add ${a.short} to ${d}`} onClick={() => onAdd(a, i)}>
              {d}
            </button>
          ))}
        </div>
        <div class="card-actions">
          {onEdit && (
            <button type="button" class="btn-plain" onClick={onEdit}>
              Edit
            </button>
          )}
          <button type="button" class="btn-plain" onClick={onDuplicate}>
            Duplicate
          </button>
        </div>
      </div>
    </article>
  );
}
