import type { AppData, Session } from "../types";
import { Lanes } from "../components/Lanes";
import { Diary } from "../components/Diary";

interface Props {
  data: AppData;
  monday: string;
  onAddTo: (date: string) => void;
  onToggle: (s: Session) => void;
  onOpen: (s: Session) => void;
  onRemove: (s: Session) => void;
  onCalendar: (s: Session) => void;
}

export function WeekView({ data, monday, onAddTo, onToggle, onOpen, onRemove, onCalendar }: Props) {
  return (
    <>
      <Lanes sessions={data.sessions} monday={monday} targets={data.settings.targets} />
      <h2>Diary</h2>
      <Diary sessions={data.sessions} monday={monday} onAddTo={onAddTo} onToggle={onToggle} onOpen={onOpen} onRemove={onRemove} onCalendar={onCalendar} />
      <p class="hint">
        Tap the circle to mark a session done, or tap it again to undo. Tap the name to see the workout, or to edit the
        details of a finished one. The calendar button adds a planned session to your phone’s calendar.
      </p>
    </>
  );
}
