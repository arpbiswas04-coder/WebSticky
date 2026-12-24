import React, { useState } from "react";
import { call, configure, type State } from "./api";
import { Colors } from "./Editor";
export function download(notes: State["notes"], markdown = false) {
  const text = markdown
    ? notes
        .map(
          (n) =>
            "## " +
            n.title +
            "\n\n" +
            n.plain +
            "\n\n" +
            (n.quote?.exact || "") +
            "\n\n" +
            n.url,
        )
        .join("\n\n")
    : JSON.stringify({ version: 1, notes }, null, 2);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
  a.download = "WebSticky." + (markdown ? "md" : "json");
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export function Preferences({ notes, s }: State) {
  const [result, report] = useState(""),
    [bytes, size] = useState(0);
  React.useEffect(() => {
    void chrome.storage.local.getBytesInUse().then(size);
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
        <h2>Local data · {Math.ceil(bytes / 1024)} KB</h2>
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
                const file = JSON.parse(await f.text());
                const choice = prompt(
                  "Type MERGE to skip existing IDs or REPLACE to overwrite all notes",
                );
                if (choice !== "MERGE" && choice !== "REPLACE") return;
                await call("import", { file, replace: choice === "REPLACE" });
                const duplicates = file.notes.filter((n: { id: string }) =>
                  notes.some((o) => o.id === n.id),
                ).length;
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
