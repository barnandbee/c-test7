import type { AppData, Session } from "../types";
import { Lanes } from "../components/Lanes";
import type { Update } from "../app";
import { targetsForWeek } from "../lib/plan";
import { PlanCard } from "../components/PlanCard";
import { Diary } from "../components/Diary";

interface Props {
  data: AppData;
  monday: string;
  update: Update;
  onAddTo: (date: string) => void;
  onToggle: (s: Session) => void;
  onOpen: (s: Session) => void;
  onRemove: (s: Session) => void;
  onCalendar: (s: Session) => void;
}

export function WeekView({ data, monday, update, onAddTo, onToggle, onOpen, onRemove, onCalendar }: Props) {
  return (
    <>
      <PlanCard data={data} monday={monday} update={update} />
      <Lanes sessions={data.sessions} monday={monday} targets={targetsForWeek(data, monday)} />
      <h2>Diary</h2>
      <Diary sessions={data.sessions} monday={monday} onAddTo={onAddTo} onToggle={onToggle} onOpen={onOpen} onRemove={onRemove} onCalendar={onCalendar} />
      <p class="hint">
        Tap the circle to mark a session done, or tap it again to undo. Tap the name to see the workout, move it or swap it, or to edit the
        details of a finished one. The calendar button adds a planned session to your phone’s calendar.
      </p>
    </>
  );
}
