import { useState } from "preact/hooks";
import { checkLink, loadLink, saveLink } from "../lib/intervals-client";

/** Settings section: connect to Intervals.icu, which passes runs on to a Garmin watch. */
export function WatchSettings({ toast }: { toast: (msg: string) => void }) {
  const [link, setLink] = useState(() => loadLink());
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [problems, setProblems] = useState<string[] | null>(null);

  const check = async (apiKey: string) => {
    setBusy(true);
    setError("");
    setProblems(null);
    try {
      const found = await checkLink(apiKey);
      if (!link) {
        const next = { apiKey, sent: {} };
        if (!saveLink(next)) throw new Error("Couldn’t save the key in this browser.");
        setLink(next);
        setKey("");
      }
      setProblems(found);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="watch-title">
      <h2 id="watch-title">Garmin watch</h2>
      {link ? (
        <>
          <p>Connected to Intervals.icu. Open a planned run on the Week tab and choose Send to watch.</p>
          <div class="actions">
            <button type="button" class="btn" disabled={busy} onClick={() => check(link.apiKey)}>
              {busy ? "Checking…" : "Check connection"}
            </button>
            <button
              type="button"
              class="btn-plain danger"
              onClick={() => {
                if (!confirm("Disconnect Intervals.icu? The key is removed from this device. Runs already sent stay on your Intervals.icu calendar.")) return;
                saveLink(null);
                setLink(null);
                setProblems(null);
                setError("");
                toast("Disconnected");
              }}
            >
              Disconnect
            </button>
          </div>
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (key.trim()) check(key.trim());
          }}
        >
          <p>
            Runs go to your watch through{" "}
            <a href="https://intervals.icu/settings" target="_blank" rel="noopener">
              Intervals.icu
            </a>
            . Link Garmin Connect there, tick “Upload planned workouts”, then make an API key under Developer Settings and paste it here.
          </p>
          <label class="field">
            <span>API key</span>
            <input type="password" autocomplete="off" autocapitalize="off" spellcheck={false} value={key} onInput={(e) => setKey(e.currentTarget.value)} />
          </label>
          <div class="actions">
            <button type="submit" class="btn" disabled={busy || !key.trim()}>
              {busy ? "Checking…" : "Connect"}
            </button>
          </div>
        </form>
      )}
      {error && (
        <p class="field-error" role="alert">
          {error}
        </p>
      )}
      {problems && (
        <div role="status">
          {problems.length ? (
            <>
              <p>The key works, but check this:</p>
              <ul>
                {problems.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            </>
          ) : (
            <p>The key works, and your Intervals.icu settings look right.</p>
          )}
        </div>
      )}
      <p class="muted small">The key stays in this browser and is left out of backups. It’s only sent to Intervals.icu.</p>
    </section>
  );
}
