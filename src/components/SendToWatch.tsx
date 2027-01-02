import { useState } from "preact/hooks";
import { hrefFor } from "../route";
import { intervalsEvent } from "../lib/intervals";
import { loadLink, saveLink, sendEvent } from "../lib/intervals-client";
import type { Paces } from "../lib/paces";
import type { Activity, Session } from "../types";

interface Props {
  session: Session;
  activity: Activity;
  paces: Paces | null;
  onClose: () => void;
}

/** Sends one planned run to Intervals.icu, which passes it on to Garmin Connect. */
export function SendToWatch({ session, activity, paces, onClose }: Props) {
  const [link, setLink] = useState(() => loadLink());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [justSent, setJustSent] = useState(false);
  const event = intervalsEvent(session, activity, paces);
  if (!event) return null;
  if (!link) {
    return (
      <p class="muted small">
        To send runs to a Garmin watch, connect it in{" "}
        <a href={hrefFor("settings")} onClick={onClose}>
          Settings
        </a>
        .
      </p>
    );
  }
  const before = link.sent[session.id];

  const send = async () => {
    setBusy(true);
    setError("");
    setJustSent(false);
    try {
      const id = await sendEvent(link.apiKey, event, before);
      const next = { ...link, sent: { ...link.sent, [session.id]: id } };
      setLink(next);
      setJustSent(true);
      if (!saveLink(next)) setError("Sent, but this browser couldn’t remember it. Sending again would make a second copy.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div class="send-watch">
      <button type="button" class="btn-plain" disabled={busy} onClick={send}>
        {busy ? "Sending…" : before === undefined ? "Send to watch" : "Send again"}
      </button>
      <p class="muted small" role="status">
        {justSent
          ? "Sent to Intervals.icu. It reaches Garmin Connect when the run is within about a week, then your watch at its next sync. Garmin Connect lists the steps as notes, and the watch runs them as steps."
          : before !== undefined
            ? "Already sent. Send it again if you’ve changed it."
            : paces
              ? ""
              : "Set your 5km time on the Paces tab first if you want paces on the watch."}
      </p>
      {error && (
        <p class="field-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
