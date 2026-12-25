import type { Note, Settings } from "./model";
import { reminderLabel } from "./reminders";
type Alarm = NonNullable<Note["alarm"]>;
function localTime(at: number) {
  const d = new Date(at);
  return new Date(at - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}
export function ReminderControls({
  note,
  settings,
  change,
}: {
  note: Note;
  settings: Settings;
  change: (alarm: Note["alarm"]) => void;
}) {
  const a = note.alarm,
    snooze = settings.snooze ?? 10;
  function schedule(kind: Alarm["kind"], minutes = settings.lead ?? 60) {
    change({
      kind,
      at: kind === "visit" ? 0 : Date.now() + minutes * 60000,
      done: false,
    });
  }
  return (
    <div className="reminderFields">
      <label>
        Reminder
        <select
          aria-label="Reminder"
          value={a?.kind ?? ""}
          onChange={(e) => {
            const kind = e.target.value;
            if (kind === "time" || kind === "startup" || kind === "visit")
              schedule(kind);
            else change(null);
          }}
        >
          <option value="">No reminder</option>
          <option value="time">At time</option>
          <option value="visit" disabled={!/^https?:/.test(note.url)}>
            Next website visit
          </option>
          <option value="startup">Browser opens after</option>
        </select>
      </label>
      {a && (
        <>
          {a.kind !== "visit" && (
            <label>
              When
              <input
                key={a.at}
                type="datetime-local"
                aria-label="When"
                defaultValue={localTime(a.at)}
                onBlur={(e) => {
                  const input = e.currentTarget;
                  if (
                    !input.value ||
                    !Number.isFinite(Date.parse(input.value))
                  ) {
                    input.value = localTime(a.at);
                    return;
                  }
                  if (input.value !== localTime(a.at))
                    change({
                      kind: a.kind,
                      at: Date.parse(input.value),
                      done: false,
                    });
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.currentTarget.blur();
                }}
              />
            </label>
          )}
          <small>
            {reminderLabel(a)}
            {!settings.notify && !a.done ? " · Alerts paused" : ""}
          </small>
          <div className="row">
            <button
              onClick={() =>
                a.done ? schedule(a.kind) : change({ ...a, done: true })
              }
            >
              {a.done ? "Reopen" : "Complete"}
            </button>
            <button onClick={() => schedule("time", snooze)}>
              Snooze {snooze} min
            </button>
            <button onClick={() => change(null)}>Cancel reminder</button>
          </div>
        </>
      )}
    </div>
  );
}
