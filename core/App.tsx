import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Plus,
  MousePointer2,
  Highlighter,
  PanelRight,
  Settings,
  LayoutGrid,
  List,
  Search,
  Pin,
  ArrowUpRight,
  StickyNote,
} from "lucide-react";
import { call, save, configure, dashboard, pattern, type State } from "./api";
import {
  clean,
  defaults,
  create,
  palette,
  search,
  matches,
  type Note,
} from "./model";
import { Editor } from "./Editor";
import { Preferences, download } from "./Preferences";
import "./style.css";
const page = location.pathname.slice(1).split(".")[0],
  panel = page === "sidepanel",
  popup = page === "popup",
  demo = page === "demo";
const logo = (
  <div className="brand row">
    <img width="32" src="/icon/48.png" />
    WebSticky
  </div>
);
const nav = panel
  ? ["Page", "Website", "Global", "Pinned", "Detached"]
  : [
      "Overview",
      "All notes",
      "Websites",
      "Pinned",
      "Reminders",
      "Detached",
      "Archive",
      "Trash",
      "Settings",
    ];
function App() {
  const [{ s, notes }, data] = useState<State>({ s: defaults, notes: [] }),
    [tab, target] = useState<chrome.tabs.Tab>(),
    [enabled, access] = useState(false),
    [view, go] = useState(
      page === "options" || location.hash === "#Settings"
        ? "Settings"
        : nav[0]!,
    ),
    [id, edit] = useState(location.hash.slice(1)),
    [query, find] = useState(""),
    [list, flip] = useState(false),
    [filter, set] = useState<Record<string, string>>({}),
    [sort, order] = useState("updated"),
    [selected, choose] = useState<string[]>([]),
    [error, warn] = useState("");
  async function load() {
    const state = await call("read");
    data(state);
    if (panel || popup) {
      const [t] = await chrome.tabs.query({
        active: true,
        currentWindow: true,
      });
      target(t);
      if (t?.url?.startsWith("http")) {
        const site = pattern(t.url);
        access(
          (await chrome.scripting.getRegisteredContentScripts()).some((r) =>
            r.matches?.includes(site),
          ) && (await chrome.permissions.contains({ origins: [site] })),
        );
      }
    }
  }
  useEffect(() => {
    void load();
    const update = () => void load();
    chrome.storage.local.onChanged.addListener(update);
    chrome.tabs.onActivated.addListener(update);
    chrome.tabs.onUpdated.addListener(update);
    window.addEventListener("unhandledrejection", (e) =>
      warn(String(e.reason)),
    );
    if (demo) void import("./Overlay").then((m) => m.mount());
  }, []);
  const url = tab?.url || "",
    supported =
      /^https?:/.test(url) &&
      !/^https:\/\/(chromewebstore.google.com|chrome.google.com\/webstore)/.test(
        url,
      ) &&
      !url.split("?")[0]?.endsWith(".pdf"),
    origin = supported ? new URL(url).origin : "",
    excluded = s.excluded.includes(origin),
    current = notes.find((n) => n.id === id);
  const active = notes.filter((n) => !n.trash && !n.archive),
    here = active.filter(
      (n) => supported && n.scope === "page" && matches(n, url, s),
    ),
    site = active.filter((n) => n.origin === origin),
    origins = [...new Set(active.map((n) => n.origin))];
  async function command(action: string) {
    try {
      await chrome.tabs.sendMessage(tab!.id!, { action });
      window.close();
    } catch {
      warn("Unavailable here. Reload the website after enabling access.");
    }
  }
  async function make(scope: Note["scope"]) {
    const n = create(
      supported ? url : chrome.runtime.getURL("dashboard.html"),
      tab?.title || "Notebook",
      s,
      scope,
    );
    await save(n);
    edit(n.id);
  }
  async function jump(n: Note, action = "jump") {
    const t =
      panel && supported && matches(n, url, s)
        ? tab
        : await chrome.tabs.create({ url: n.url });
    for (let i = 0; i < 16; i++) {
      await new Promise((r) => setTimeout(r, 250));
      try {
        await chrome.tabs.sendMessage(t!.id!, { action, id: n.id });
        return;
      } catch {
        /* wait for injection */
      }
    }
    warn("Enable access on that website first.");
  }
  const banner = error && (
    <button role="alert" onClick={() => warn("")}>
      {error} ×
    </button>
  );
  if (page === "onboarding" || demo)
    return (
      <main className="welcome">
        {logo}
        <h1>
          {demo
            ? "A place to experiment"
            : "Make the internet your personal notebook."}
        </h1>
        {demo ? (
          <>
            <p>
              Try selecting this sentence to leave a highlight, or attach a note
              to the card below.
            </p>
            <div className="box">
              <h2>Saturday at the botanical garden</h2>
              <p>
                The glasshouse opens at nine. Bring a sketchbook and look for
                the giant water lilies.
              </p>
            </div>
            <div className="row">
              {["new", "attach"].map((action) => (
                <button
                  key={action}
                  onClick={async () => {
                    window.dispatchEvent(
                      new CustomEvent("practice", { detail: action }),
                    );
                  }}
                >
                  {action}
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <p>
              Open WebSticky and enable a website. Choose Floating note and
              click anywhere. Use Attach to follow a heading or image. Select
              text to highlight it.
            </p>
            <p>
              Your dashboard and side panel keep everything together. Notes stay
              in this browser. Websites may observe overlays, so use private
              mode for sensitive notes.
            </p>
            <button
              className="primary"
              onClick={() => (location.href = "demo.html")}
            >
              Try the practice page →
            </button>
          </>
        )}
        <button onClick={() => (location.href = "dashboard.html")}>
          {demo ? "Open dashboard" : "Skip"}
        </button>
      </main>
    );
  if (popup)
    return (
      <main className="popup" data-theme={s.theme}>
        <div className="row spread">
          {logo}
          <button aria-label="Settings" onClick={() => dashboard("Settings")}>
            <Settings />
          </button>
        </div>
        {banner}
        <h2>{origin ? new URL(origin).hostname : "Restricted page"}</h2>
        <p>
          {here.length} on page · {site.length} on website
        </p>
        {here.slice(0, 3).map((n) => (
          <button key={n.id} onClick={() => dashboard(n.id)}>
            {(n.title || n.plain || n.quote?.exact || "Untitled").slice(0, 24)}{" "}
            ↗
          </button>
        ))}
        {!supported ? (
          <p>Use the dashboard for global notes here.</p>
        ) : !enabled ? (
          <button
            className="primary"
            onClick={async () => {
              if (
                await chrome.permissions.request({ origins: [pattern(url)] })
              ) {
                await call("enable", url);
                access(true);
              }
            }}
          >
            Enable on this site
          </button>
        ) : (
          <>
            <label className="row spread">
              Website enabled
              <input
                type="checkbox"
                checked={!excluded}
                onChange={() =>
                  configure({
                    excluded: excluded
                      ? s.excluded.filter((x) => x !== origin)
                      : [...s.excluded, origin],
                  })
                }
              />
            </label>
            {!excluded && !s.private && s.mode === "hidden" && (
              <button onClick={() => configure({ mode: "full" })}>
                Show notes globally
              </button>
            )}
            {!excluded && !s.private && s.mode !== "hidden" && (
              <>
                <div className="actions">
                  {Object.entries({
                    new: "Floating note",
                    attach: "Attach",
                    highlight: "Highlight",
                    page: "Page note",
                  }).map(([a, label], i) => {
                    const Icon = [Plus, MousePointer2, Highlighter, StickyNote][
                      i
                    ]!;
                    return (
                      <button key={a} onClick={() => command(a)}>
                        <Icon />
                        {label}
                      </button>
                    );
                  })}
                </div>
                <button
                  onClick={() =>
                    configure({
                      hidden: s.hidden.includes(clean(url))
                        ? s.hidden.filter((x) => x !== clean(url))
                        : [...s.hidden, clean(url)],
                    })
                  }
                >
                  {s.hidden.includes(clean(url)) ? "Show" : "Hide"} page notes
                </button>
                <button onClick={() => command("toggle")}>Presentation</button>
              </>
            )}
            {s.private && <p>Private mode is on.</p>}
          </>
        )}
        <hr />
        <div className="row spread">
          <button
            onClick={() => chrome.sidePanel.open({ windowId: tab!.windowId })}
          >
            <PanelRight /> Side panel
          </button>
          <button onClick={() => dashboard()}>
            <LayoutGrid /> Dashboard
          </button>
        </div>
      </main>
    );
  const rows = notes
    .filter((n) => {
      if (view === "Trash") return n.trash;
      if (view === "Archive") return n.archive && !n.trash;
      if (n.trash || n.archive) return false;
      switch (view) {
        case "Pinned":
          return n.pin;
        case "Reminders":
          return n.alarm;
        case "Detached":
          return ["Detached", "Ambiguous"].includes(n.status);
        case "Page":
          return here.includes(n);
        case "Website":
          return site.includes(n) && n.scope === "site";
        case "Global":
          return n.scope === "global";
        default:
          return true;
      }
    })
    .filter(
      (n) =>
        search(n, query) &&
        (!filter.origin || filter.origin === n.origin) &&
        (!filter.color || String(n.color) === filter.color) &&
        (!filter.tags || n.tags.includes(filter.tags)) &&
        (!filter.collection || n.collection === filter.collection) &&
        (!filter.date || n.updated >= Date.parse(filter.date)),
    )
    .sort((a, b) =>
      sort === "title"
        ? a.title.localeCompare(b.title)
        : sort === "origin"
          ? a.origin.localeCompare(b.origin)
          : sort === "alarm"
            ? (a.alarm?.at || Infinity) - (b.alarm?.at || Infinity)
            : sort === "created"
              ? b.created - a.created
              : b.updated - a.updated,
    );
  function bulk(trash: boolean) {
    if (
      confirm("Move selected notes to " + (trash ? "trash" : "archive") + "?")
    ) {
      for (const n of notes)
        if (selected.includes(n.id))
          void save(n, trash ? { trash: Date.now() } : { archive: Date.now() });
      choose([]);
    }
  }
  return (
    <main data-theme={s.theme} className={panel ? "panel" : "library"}>
      <aside>
        {logo}
        <nav>
          {nav.map((v) => (
            <button
              key={v}
              aria-pressed={view === v}
              onClick={() => {
                go(v);
                set({});
                choose([]);
                find("");
              }}
            >
              {v}
            </button>
          ))}
        </nav>
      </aside>
      <article>
        {banner}
        <div className="row spread">
          <h1 className="tracking-tight">{view}</h1>
          <button
            className="primary"
            onClick={() =>
              make(
                panel && supported && view === "Page"
                  ? "page"
                  : panel && supported && view === "Website"
                    ? "site"
                    : "global",
              )
            }
          >
            <Plus />
            New note
          </button>
        </div>
        {view === "Settings" ? (
          <Preferences notes={notes} s={s} />
        ) : (
          <>
            {view === "Overview" && (
              <div className="stats">
                {[
                  active.length,
                  origins.length,
                  active.filter((n) => n.pin).length,
                  active.filter((n) => n.alarm && !n.alarm.done).length,
                ].map((n, i) => (
                  <button key={i} onClick={() => go(nav[i + 1]!)}>
                    <strong>{n}</strong>
                    {nav[i + 1]}
                  </button>
                ))}
              </div>
            )}
            {view === "Websites" &&
              origins.map((x) => (
                <button key={x} onClick={() => set({ origin: x })}>
                  {x}
                </button>
              ))}
            <div className="row search">
              <Search />
              <input
                placeholder="Search your notebook"
                value={query}
                onChange={(e) => find(e.target.value)}
              />
              <button aria-label="Switch view" onClick={() => flip(!list)}>
                {list ? <LayoutGrid /> : <List />}
              </button>
            </div>
            <div className="row filters">
              {Object.entries({
                origin: origins,
                color: palette.map((_, i) => String(i)),
                tags: [...new Set(notes.flatMap((n) => n.tags))],
                collection: [
                  ...new Set(notes.map((n) => n.collection).filter(Boolean)),
                ],
              }).map(([k, values]) => (
                <select
                  key={k}
                  aria-label={k}
                  value={filter[k] || ""}
                  onChange={(e) => set({ ...filter, [k]: e.target.value })}
                >
                  <option value="">{k}</option>
                  {values.map((v) => (
                    <option key={v} value={v}>
                      {k === "color"
                        ? [
                            "Yellow",
                            "Green",
                            "Blue",
                            "Pink",
                            "Purple",
                            "Orange",
                            "Neutral",
                          ][+v]
                        : v}
                    </option>
                  ))}
                </select>
              ))}
              <input
                type="date"
                aria-label="Edited since"
                value={filter.date || ""}
                onChange={(e) => set({ ...filter, date: e.target.value })}
              />
              <select
                aria-label="Sort"
                value={sort}
                onChange={(e) => order(e.target.value)}
              >
                {["updated", "created", "title", "origin", "alarm"].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </div>
            {selected.length > 0 && (
              <div>
                <button onClick={() => bulk(false)}>Archive</button>
                <button onClick={() => bulk(true)}>Delete</button>
                <button
                  onClick={() =>
                    download(notes.filter((n) => selected.includes(n.id)))
                  }
                >
                  Export selected
                </button>
              </div>
            )}
            {view === "Overview" && <h2>Recently edited</h2>}
            {!rows.length && (
              <div className="empty">
                <StickyNote />
                <h2>No notes here</h2>
                <p>Try another filter or start a new note.</p>
              </div>
            )}
            <div className={list ? "list" : "cards"}>
              {rows.map((n) => (
                <section
                  key={n.id}
                  className="card"
                  style={{ borderTopColor: palette[n.color] }}
                >
                  <div className="row">
                    <input
                      type="checkbox"
                      aria-label="Select note"
                      checked={selected.includes(n.id)}
                      onChange={(e) =>
                        choose(
                          e.target.checked
                            ? [...selected, n.id]
                            : selected.filter((x) => x !== n.id),
                        )
                      }
                    />
                    {n.pin && <Pin />}
                    <small>{n.scope === "global" ? "Global" : n.origin}</small>
                  </div>
                  <button
                    className="preview"
                    onClick={() => {
                      edit(n.id);
                      if (panel && n.scope !== "global") void jump(n);
                    }}
                  >
                    <b>{n.title || "Untitled"}</b>
                    <span>
                      {n.plain ||
                        n.quote?.exact ||
                        n.anchor?.text ||
                        "Empty note"}
                    </span>
                  </button>
                  <small>
                    {n.tags.map((t) => "#" + t + " ")}
                    {n.anchor && n.status}{" "}
                    {n.alarm &&
                      (n.alarm.done
                        ? "Done"
                        : n.alarm.kind === "visit"
                          ? "Next visit"
                          : new Date(n.alarm.at).toLocaleString())}
                  </small>
                  <div className="row">
                    {n.archive || n.trash ? (
                      <button onClick={() => save(n, { archive: 0, trash: 0 })}>
                        Restore
                      </button>
                    ) : (
                      <>
                        {n.scope !== "global" && (
                          <button onClick={() => jump(n)}>
                            <ArrowUpRight />
                            Jump
                          </button>
                        )}
                        <button
                          onClick={() => save(n, { archive: Date.now() })}
                        >
                          Archive
                        </button>
                        <button
                          onClick={() => {
                            if (confirm("Move to trash?"))
                              void save(n, { trash: Date.now() });
                          }}
                        >
                          Delete
                        </button>
                      </>
                    )}
                  </div>
                </section>
              ))}
            </div>
          </>
        )}
      </article>
      {current && (
        <dialog
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          onCancel={() => edit("")}
        >
          <Editor
            key={current.id}
            n={current}
            close={() => edit("")}
            attach={() => jump(current, "reattach")}
          />
        </dialog>
      )}
    </main>
  );
}
createRoot(document.getElementById("app")!).render(<App />);
