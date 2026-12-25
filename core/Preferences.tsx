import { backup } from "./model";
import React, { useState } from "react";
import { call, configure, type State } from "./api";
import { Colors } from "./Editor";
import { download, fileDownload } from "./download";
export function Preferences({ notes, s }: State) {
  const limit = chrome.storage.local.QUOTA_BYTES;
  const [diagnosis, inspect] = useState<{
    damaged: Record<string, unknown>;
    count?: number;
    hasSnapshot: boolean;
  }>();
  const [result, report] = useState(""),
    [bytes, size] = useState(0);
  React.useEffect(() => {
    let active = true;
    void Promise.all([
      chrome.storage.local.getBytesInUse(),
      call<NonNullable<typeof diagnosis>>("diagnostics"),
    ]).then(
      ([n, d]) => {
        if (active) {
          size(n);
          inspect(d);
        }
      },
      (e) => report(String(e)),
    );
    return () => {
      active = false;
    };
  }, [notes]);
  return (
    <div className="preferences fields">
      <section className="box">
        <h2>Appearance</h2>
        {(["theme", "mode"] as const).map((k) => (
          <label key={k}>
            {k === "theme" ? "Theme" : "Note visibility"}
            <select
              value={s[k]}
              onChange={(e) => configure({ [k]: e.target.value })}
            >
              {(k === "theme"
                ? ["light", "dark", "system"]
                : ["full", "markers", "hidden"]
              ).map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
        ))}
        <div className="row spread">
          Default color
          <Colors value={s.color} set={(color) => configure({ color })} />
        </div>
        {(["width", "height"] as const).map((k) => (
          <label key={k}>
            {k === "width" ? "Width (px)" : "Height (px)"}{" "}
            <input
              type="number"
              defaultValue={s[k]}
              min={k === "width" ? 260 : 185}
              max={k === "width" ? 800 : 900}
              onBlur={(e) =>
                e.target.checkValidity() &&
                configure({ [k]: Number(e.target.value) })
              }
            />
          </label>
        ))}
      </section>
      <section className="box">
        <h2>Behavior & privacy</h2>
        {Object.entries({
          private: "Private • side panel only on websites",
          pin: "Pin new floating notes",
          toolbar: "Selection toolbar",
          notify: "Reminder notifications",
          fragment: "Match URL fragments",
          global: "Show global notes on enabled sites",
        }).map(([k, label]) => (
          <label key={k}>
            {label}
            <input
              type="checkbox"
              checked={Boolean(s[k as keyof typeof s])}
              onChange={(e) => configure({ [k]: e.target.checked })}
            />
          </label>
        ))}
        <label>
          Anchor matching
          <select
            value={s.anchorThreshold ?? 0.66}
            onChange={(e) =>
              configure({ anchorThreshold: Number(e.target.value) })
            }
          >
            <option value={0.66}>Balanced</option>
            <option value={0.85}>Strict</option>
          </select>
        </label>
        <p>
          Strict matching requires stronger evidence before moving a note. Close
          matches stay available for manual reattachment.
        </p>
        <p>Reminders may arrive late while Chrome is closed or asleep.</p>
        <button
          onClick={() =>
            chrome.tabs.create({ url: "chrome://extensions/shortcuts" })
          }
        >
          Keyboard shortcuts ↗
        </button>
      </section>
      <section className="box">
        <h2>Excluded websites</h2>
        <p>Keep notes off these sites without deleting them.</p>
        {s.excluded.map((x) => (
          <button
            key={x}
            onClick={() =>
              configure({ excluded: s.excluded.filter((v) => v !== x) })
            }
          >
            {x} ×
          </button>
        ))}
        <button
          onClick={() => {
            try {
              const x = new URL(prompt("Website URL") || "").origin;
              void configure({ excluded: [...new Set([...s.excluded, x])] });
            } catch {
              report("Enter a full URL");
            }
          }}
        >
          Add exclusion
        </button>
      </section>
      <section className="box">
        <h2>
          Local data · {Math.ceil(bytes / 1024)} KB of{" "}
          {Math.round(limit / 1024)} KB
        </h2>
        <progress
          aria-label="Storage used"
          max={limit}
          value={bytes}
          style={{ width: "100%", accentColor: "var(--ink)" }}
        />
        {bytes >= limit * 0.8 && (
          <p role="alert">
            Storage is nearly full. Export a backup before freeing space.
          </p>
        )}
        {diagnosis && Object.keys(diagnosis.damaged).length > 0 && (
          <>
            <p role="alert">
              Unreadable records are kept locally and excluded from regular
              exports. Download the raw records for repair. Replacing from a
              valid backup preserves damaged originals separately.
            </p>
            <button
              onClick={() =>
                fileDownload(
                  JSON.stringify(diagnosis.damaged, null, 2),
                  "WebSticky-recovery.json",
                )
              }
            >
              Export unreadable records
            </button>
          </>
        )}
        {diagnosis?.hasSnapshot && (
          <>
            <p>
              Before the last replacement · {diagnosis.count ?? "Unreadable"}{" "}
              notes. A new replacement updates this snapshot.
            </p>
            {diagnosis.count !== undefined && (
              <button
                onClick={async () => {
                  if (
                    confirm(
                      "Restore the previous notes? Your current notes will become the recovery snapshot.",
                    )
                  )
                    try {
                      await call("undoImport");
                      report("Previous notes restored.");
                    } catch (e) {
                      report(String(e));
                    }
                }}
              >
                Restore previous notes
              </button>
            )}
            <button
              onClick={async () => {
                if (
                  confirm(
                    "Permanently discard the recovery snapshot? Current notes will stay in place.",
                  )
                )
                  try {
                    await call("discardSnapshot");
                    report("Snapshot discarded.");
                  } catch (e) {
                    report(String(e));
                  }
              }}
            >
              Discard snapshot
            </button>
          </>
        )}
        {notes.some((n) => n.trash) && (
          <button
            onClick={async () => {
              if (
                confirm(
                  "Permanently delete all notes currently in Trash? Export a backup first.",
                )
              )
                try {
                  await call(
                    "emptyTrash",
                    notes.filter((n) => n.trash).map((n) => n.id),
                  );
                  report("Trash cleared.");
                } catch (e) {
                  report(String(e));
                }
            }}
          >
            Empty trash
          </button>
        )}
        <button onClick={() => download(notes)}>Export JSON</button>
        <button onClick={() => download(notes, true)}>Export Markdown</button>
        <label>
          Import JSON
          <input
            type="file"
            accept=".json"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              e.target.value = "";
              try {
                if (f.size > limit * 4)
                  throw Error("Backup too large. Import a smaller selection.");
                const file = JSON.parse(await f.text());
                const incoming = backup(file);
                const choice = prompt(
                  incoming.length +
                    " notes in backup. Type MERGE to skip existing IDs or REPLACE to replace all notes and update the recovery snapshot.",
                );
                if (choice !== "MERGE" && choice !== "REPLACE") return;
                const { duplicates } = await call<{ duplicates: number }>(
                  "import",
                  { file, replace: choice === "REPLACE" },
                );
                report(
                  file.notes.length +
                    " processed • " +
                    duplicates +
                    " existing IDs " +
                    (choice === "MERGE" ? "skipped" : "replaced"),
                );
              } catch (err) {
                report(String(err));
              }
            }}
          />
        </label>
        <p role="status">{result}</p>
        <button
          onClick={() => {
            if (confirm("Permanently erase all local notes and preferences?"))
              void call("reset");
          }}
        >
          Reset local data
        </button>
      </section>
    </div>
  );
}
