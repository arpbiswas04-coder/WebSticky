import { Welcome } from "./Welcome";
import { webPage, sensitivePage } from "./url";
import { reminderLabel, reminderOrder } from "./reminders";
import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowLeft,
  Download,
  Plus,
  Pencil,
  Ellipsis,
  Archive,
  Trash2,
  SlidersHorizontal,
  Folder,
  ShieldCheck,
  X,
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
  colorOrder,
  colorNames,
  search,
  groupSites,
  matches,
  type Note,
} from "./model";
import { Editor } from "./Editor";
import { download } from "./download";
const Preferences = React.lazy(async () => ({
  default: (await import("./Preferences")).Preferences,
}));
import "@fontsource/poppins/latin-400.css";
import "@fontsource/poppins/latin-500.css";
import "@fontsource/poppins/latin-600.css";
import "./style.css";
const page = location.pathname.slice(1).split(".")[0],
  panel = page === "sidepanel",
  popup = page === "popup",
  demo = page === "demo";
const logo = (
  <div className="brand row">
    <img alt="" width="32" src="/icon/48.png" />
    WebSticky.
  </div>
);
const nav = panel
  ? ["Page", "Website", "Global", "All", "Pinned", "Detached"]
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
  const [{ s, notes, damagedCount }, data] = useState<State>({
      s: defaults,
      notes: [],
    }),
    [tab, target] = useState<chrome.tabs.Tab>(),
    [enabled, access] = useState(false),
    [view, go] = useState(
      page === "options" || location.hash === "#Settings"
        ? "Settings"
        : nav[0]!,
    ),
    [id, edit] = useState(location.hash.slice(1)),
    [query, find] = useState(""),
    [expanded, expand] = useState(false),
    [list, flip] = useState(false),
    [filter, set] = useState<Record<string, string>>({}),
    [sort, order] = useState("updated"),
    [batch, showBatch] = useState({ key: "", limit: 60 }),
    [selected, choose] = useState<string[]>([]),
    [error, warn] = useState("");
  const sequence = React.useRef(0);
  async function load() {
    const request = ++sequence.current;
    const state = await call("read");
    if (request !== sequence.current) return;
    data(state);
    if (panel || popup) {
      const [t] = await chrome.tabs.query({
        active: true,
        currentWindow: true,
      });
      target(t);
      if (popup && t?.url && webPage(t.url)) {
        const site = pattern(t.url);
        access(
          (await chrome.scripting.getRegisteredContentScripts()).some((r) =>
            r.matches?.includes(site),
          ) && (await chrome.permissions.contains({ origins: [site] })),
        );
      } else access(false);
    }
  }
  useEffect(() => {
    void load();
    let timer = 0;
    const update = () => {
      if (!timer)
        timer = window.setTimeout(() => {
          timer = 0;
          void load();
        }, 24);
    };
    chrome.storage.local.onChanged.addListener(update);
    const onTabUpdate = (
      _id: number,
      change: { url?: string; status?: string },
      tab: chrome.tabs.Tab,
    ) => {
      if (tab.active && (change.url || change.status === "complete")) update();
    };
    if (panel || popup) {
      chrome.tabs.onActivated.addListener(update);
      chrome.tabs.onUpdated.addListener(onTabUpdate);
    }
    const report = (e: PromiseRejectionEvent) => warn(String(e.reason));
    window.addEventListener("unhandledrejection", report);
    const mounted = demo
      ? import("./Overlay").then((m) => m.mount())
      : undefined;
    return () => {
      clearTimeout(timer);
      sequence.current++;
      chrome.storage.local.onChanged.removeListener(update);
      chrome.tabs.onActivated.removeListener(update);
      chrome.tabs.onUpdated.removeListener(onTabUpdate);
      window.removeEventListener("unhandledrejection", report);
      void mounted?.then((dispose) => dispose());
    };
  }, []);
  const url = tab?.url || "",
    supported = webPage(url) && !sensitivePage(url),
    origin = supported ? new URL(url).origin : "",
    excluded = s.excluded.includes(origin),
    current = notes.find((n) => n.id === id);
  const active = notes.filter((n) => !n.trash && !n.archive),
    here = active.filter(
      (n) => supported && n.scope === "page" && matches(n, url, s),
    ),
    site = active.filter((n) => n.scope !== "global" && n.origin === origin),
    origins = [
      ...new Set(
        active
          .filter((n) => n.scope !== "global" && n.origin.startsWith("http"))
          .map((n) => n.origin),
      ),
    ];
  async function command(action: string) {
    try {
      await chrome.tabs.sendMessage(tab!.id!, { action });
      window.close();
    } catch {
      warn("Unavailable here. Reload the website after enabling access.");
    }
  }
  async function make(scope: Note["scope"], color = s.color) {
    const n = create(
      supported ? url : chrome.runtime.getURL("dashboard.html"),
      tab?.title || "Notebook",
      s,
      scope,
    );
    await save({ ...n, color });
    edit(n.id);
  }
  async function jump(n: Note, action = "jump") {
    if (!webPage(n.url) && n.url !== chrome.runtime.getURL("demo.html")) {
      warn("This page is unavailable. Open the note here instead.");
      return;
    }
    const t =
      panel && supported && matches(n, url, s)
        ? tab
        : await chrome.tabs.create({ url: n.url });
    for (let i = 0; i < 16; i++) {
      await new Promise((r) => setTimeout(r, 250));
      try {
        const state = await chrome.tabs.sendMessage(t!.id!, {
          action,
          id: n.id,
        });
        if (action === "jump" && (!state || state === "wait")) continue;
        if (state === "hidden")
          warn(
            "Notes are hidden on this page. Check visibility and privacy settings.",
          );
        if (state === "missing")
          warn("Target unavailable. Edit the note to reattach it.");
        return;
      } catch {
        /* wait for injection */
      }
    }
    warn("Could not reach the note. Check site access and reload the page.");
  }
  const swatches = (
    <div className="swatches">
      {colorOrder.slice(0, 6).map((i) => (
        <button
          key={i}
          title={(popup ? "Default color: " : "New note: ") + colorNames[i]}
          aria-pressed={popup ? s.color === i : undefined}
          style={{ background: palette[i] }}
          onClick={() => (popup ? configure({ color: i }) : make("global", i))}
        />
      ))}
    </div>
  );
  const banner = error && (
    <button onClick={() => warn("")}>
      <span role="alert">{error} ×</span>
    </button>
  );
  if (page === "onboarding")
    return (
      <main data-theme={s.theme}>
        <Welcome brand={logo} />
      </main>
    );
  if (demo)
    return (
      <main className="welcome" data-theme={s.theme}>
        <section>
          {logo}
          <h1>A place to experiment</h1>
          <p>
            Try selecting this sentence to leave a highlight, or attach a note
            to the card below.
          </p>
          <div className="box">
            <h2>Saturday at the botanical garden</h2>
            <p>
              The glasshouse opens at nine. Bring a sketchbook and look for the
              giant water lilies.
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

          <button onClick={() => (location.href = "dashboard.html")}>
            Open dashboard
          </button>
        </section>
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
        <div className="sitebox">
          <h2>{origin ? new URL(origin).hostname : "Restricted page"}</h2>
          <p>
            {here.length} on page · {site.length} on website
          </p>
        </div>
        {[...here]
          .sort((a, b) => b.updated - a.updated)
          .slice(0, 3)
          .map((n) => (
            <button
              className="recent"
              key={n.id}
              onClick={() => dashboard(n.id)}
            >
              {(n.title || n.plain || n.quote?.exact || "Untitled").slice(
                0,
                24,
              )}{" "}
              <ArrowUpRight />
            </button>
          ))}
        {!supported ? (
          <p>
            WebSticky is paused on restricted or sensitive pages. Use the
            dashboard here.
          </p>
        ) : !enabled ? (
          <button
            className="primary"
            onClick={async () => {
              if (
                await call<boolean>("requestSite", {
                  url,
                  tabId: tab?.id,
                  windowId: tab?.windowId,
                })
              ) {
                sequence.current++;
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
              <button
                onClick={() => configure({ mode: "full", autoShow: true })}
              >
                Show notes globally
              </button>
            )}
            {!excluded && !s.private && s.mode !== "hidden" && (
              <>
                <button className="primary" onClick={() => command("new")}>
                  <Plus />
                  Floating note
                </button>
                {swatches}
                <div className="actions">
                  {(
                    [
                      ["annotate", "Text note", Pencil],
                      ["attach", "Attach", MousePointer2],
                      ["highlight", "Highlight", Highlighter],
                      ["page", "Page note", StickyNote],
                    ] as const
                  ).map(([a, label, Icon]) => {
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
                <button onClick={() => command("toggle")}>
                  {s.autoShow === false ? "Show / hide notes" : "Presentation"}
                </button>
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
        case "Websites":
          return n.scope !== "global" && n.origin.startsWith("http");
        case "Pinned":
          return n.pin;
        case "Reminders":
          return n.alarm && !n.alarm.done;
        case "Detached":
          return ["Detached", "Ambiguous"].includes(n.status);
        case "Page":
          return supported && n.scope === "page" && matches(n, url, s);
        case "Website":
          return n.origin === origin && n.scope === "site";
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
        (!filter.date || n.updated >= Date.parse(filter.date + "T00:00:00")),
    )
    .sort((a, b) =>
      sort === "title"
        ? a.title.localeCompare(b.title)
        : sort === "origin"
          ? a.origin.localeCompare(b.origin)
          : sort === "alarm"
            ? reminderOrder(a) - reminderOrder(b)
            : sort === "created"
              ? b.created - a.created
              : b.updated - a.updated,
    );
  const key = JSON.stringify([view, query, filter, sort, origin]);
  const limit = batch.key === key ? batch.limit : 60;
  const grouped = view === "Websites" && !filter.origin;
  const latest =
    view === "Websites" && filter.origin
      ? rows.reduce<Note | undefined>(
          (best, n) => (!best || best.updated < n.updated ? n : best),
          undefined,
        )
      : undefined;
  const groups = grouped ? groupSites(rows) : [];
  const total = grouped ? groups.length : rows.length;
  const selection = new Set(selected);
  const chosen = grouped
    ? []
    : rows.slice(0, limit).filter((n) => selection.has(n.id));
  function bulk(trash: boolean) {
    if (
      confirm("Move selected notes to " + (trash ? "trash" : "archive") + "?")
    ) {
      for (const n of chosen)
        void save(n, trash ? { trash: Date.now() } : { archive: Date.now() });
      choose([]);
    }
  }
  const applied = Object.values(filter).filter(Boolean).length;
  const searchBar = (
    <div className="row search">
      <Search />
      <input
        placeholder={panel ? "Search notes" : "Search your notebook"}
        value={query}
        aria-label="Search notes"
        onChange={(e) => {
          choose([]);
          find(e.target.value);
        }}
      />
      {query && (
        <button aria-label="Clear search" onClick={() => find("")}>
          <X />
        </button>
      )}
      <button
        aria-label="Filters"
        aria-expanded={expanded}
        onClick={() => expand(!expanded)}
      >
        <SlidersHorizontal />
        <span>Filters</span>
        {applied || ""}
      </button>
      <button
        aria-label="Switch view"
        aria-pressed={list}
        title={list ? "Show grid" : "Show list"}
        onClick={() => flip(!list)}
      >
        {list ? <LayoutGrid /> : <List />}
      </button>
    </div>
  );
  const collections = [
    ...new Set(active.map((n) => n.collection).filter(Boolean)),
  ].sort();
  function navigate(v: string, collection = "") {
    if (v === "Reminders") order("alarm");
    else if (view === "Reminders") order("updated");
    go(v);
    set({ collection });
    choose([]);
    find("");
    expand(false);
  }
  return (
    <main data-theme={s.theme} className={panel ? "panel" : "library"}>
      <aside>
        {logo}
        {!panel && (
          <>
            <button className="create" onClick={() => make("global")}>
              <Plus />
              New note
            </button>
            {swatches}
          </>
        )}
        <nav aria-label="Note views">
          {nav.map((v) => {
            return (
              <button
                key={v}
                aria-pressed={view === v}
                onClick={() => navigate(v)}
              >
                {v}
              </button>
            );
          })}
        </nav>
        {!panel && collections.length > 0 && (
          <div className="folders">
            <h3>Collections</h3>
            {collections.map((name) => (
              <button
                key={name}
                aria-pressed={filter.collection === name}
                onClick={() => navigate("All notes", name)}
              >
                <Folder />
                {name}
              </button>
            ))}
          </div>
        )}
        {!panel && (
          <small className="row local">
            <ShieldCheck /> Saved locally
          </small>
        )}
      </aside>
      <article>
        {banner}
        {!!damagedCount && view !== "Settings" && !panel && (
          <button onClick={() => navigate("Settings")}>
            {damagedCount} unreadable records · Open recovery settings
          </button>
        )}
        {!panel && view !== "Settings" && searchBar}
        <div className="row spread">
          <div>
            <h1>
              {view === "Overview" ? "My notes." : panel ? "Notes." : view}
            </h1>
            {view === "Overview" && (
              <p>A little space for everything you want to remember.</p>
            )}
          </div>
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
        {panel && searchBar}
        {view === "Settings" ? (
          <React.Suspense fallback={<p role="status">Loading settings…</p>}>
            <Preferences notes={notes} s={s} />
          </React.Suspense>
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
                  <button key={i} onClick={() => navigate(nav[i + 1]!)}>
                    <strong>{n}</strong>
                    {nav[i + 1]}
                  </button>
                ))}
              </div>
            )}
            {view === "Websites" && filter.origin && (
              <div className="siteTrail">
                <button
                  aria-label="Back to websites"
                  title="Back to websites"
                  onClick={() => {
                    choose([]);
                    set({ ...filter, origin: "" });
                  }}
                >
                  <ArrowLeft />
                </button>
                <span>Websites · {filter.origin}</span>
                {latest && (
                  <button
                    aria-label="Open latest note on website"
                    title={"Jump to latest note · " + latest.url}
                    onClick={() => jump(latest)}
                  >
                    <ArrowUpRight />
                  </button>
                )}
              </div>
            )}
            {expanded && (
              <div className="row filters">
                {Object.entries({
                  origin: [
                    ...new Set(
                      notes
                        .filter((n) => n.scope !== "global")
                        .map((n) => n.origin),
                    ),
                  ].sort(),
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
                    onChange={(e) => {
                      choose([]);
                      set({ ...filter, [k]: e.target.value });
                    }}
                  >
                    <option value="">{k === "origin" ? "Website" : k}</option>
                    {values.map((v) => (
                      <option key={v} value={v}>
                        {k === "color" ? colorNames[+v] : v}
                      </option>
                    ))}
                  </select>
                ))}
                <input
                  type="date"
                  aria-label="Edited since"
                  value={filter.date || ""}
                  onChange={(e) => {
                    choose([]);
                    set({ ...filter, date: e.target.value });
                  }}
                />
              </div>
            )}
            <div className="row spread results">
              <h2>
                {query || applied
                  ? "Results"
                  : view === "Overview" && sort === "updated"
                    ? "Recently edited"
                    : "Notes"}{" "}
                <small>{rows.length}</small>
                <span className="srOnly" role="status">
                  {rows.length} matching notes
                </span>
              </h2>
              {!!(query || applied) && (
                <button
                  onClick={() => {
                    choose([]);
                    set({});
                    find("");
                  }}
                >
                  Clear <X />
                </button>
              )}
              <select
                aria-label="Sort"
                value={sort}
                onChange={(e) => order(e.target.value)}
              >
                {["updated", "created", "title", "origin", "alarm"].map((v) => (
                  <option key={v} value={v}>
                    {
                      {
                        updated: "Last edited",
                        created: "Newest first",
                        origin: "Website",
                        alarm: "Reminder",
                        title: "Title",
                      }[v]
                    }
                  </option>
                ))}
              </select>
            </div>
            {chosen.length > 0 && (
              <div className="bulk">
                <strong>{chosen.length} selected</strong>
                <button onClick={() => choose([])}>
                  <X />
                  Clear selection
                </button>
                <button onClick={() => bulk(false)}>
                  <Archive />
                  Archive
                </button>
                <button className="bulkDelete" onClick={() => bulk(true)}>
                  <Trash2 />
                  Delete
                </button>
                <button onClick={() => download(chosen)}>
                  <Download />
                  Export selected
                </button>
              </div>
            )}

            {!rows.length && (
              <div className="empty">
                <StickyNote />
                <h2>
                  {query || applied
                    ? "No matching notes"
                    : view === "Trash"
                      ? "Trash is empty"
                      : view === "Detached"
                        ? "No loose ends"
                        : "No notes here"}
                </h2>
                <p>
                  {query || applied
                    ? "Clear filters or try fewer words."
                    : (
                        {
                          Websites:
                            "Attach a note on a website to see it here.",
                          Pinned: "Pin a note to keep it here.",
                          Detached: "Notes that need reattachment appear here.",
                          Archive: "Archived notes appear here.",
                          Trash: "Deleted notes appear here for recovery.",
                          Reminders: "Set a reminder from a note’s menu.",
                          Website:
                            "Create a website note to see it across this site.",
                        } as Record<string, string>
                      )[view] || "Create your first note to get started."}
                </p>
              </div>
            )}
            {grouped ? (
              <div className={list ? "list" : "cards"}>
                {groups.slice(0, limit).map(([origin, items]) => (
                  <button
                    className="siteGroup"
                    key={origin}
                    onClick={() => {
                      choose([]);
                      set({ ...filter, origin });
                    }}
                  >
                    <b>{origin.replace(/^https?:\/\//, "")}</b>
                    <small>
                      {origin.split(":")[0]?.toUpperCase()} · {items.length}{" "}
                      {items.length === 1 ? "note" : "notes"} ·{" "}
                      {
                        new Set(
                          items
                            .filter((n) => n.scope === "page")
                            .map((n) => n.url),
                        ).size
                      }{" "}
                      pages
                    </small>
                    <span>
                      {items.slice(0, 6).map((n) => (
                        <i
                          key={n.id}
                          style={{ background: palette[n.color] }}
                        />
                      ))}
                      <ArrowUpRight />
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <div className={list ? "list" : "cards"}>
                {rows.slice(0, limit).map((n) => (
                  <section
                    key={n.id}
                    className="card"
                    aria-label={
                      n.title || n.plain.slice(0, 60) || "Untitled note"
                    }
                    data-face={n.face}
                    style={
                      { "--paper": palette[n.color] } as React.CSSProperties
                    }
                  >
                    <div className="row">
                      <input
                        type="checkbox"
                        aria-label="Select note"
                        checked={selection.has(n.id)}
                        onChange={(e) =>
                          choose(
                            e.target.checked
                              ? [...selected, n.id]
                              : selected.filter((x) => x !== n.id),
                          )
                        }
                      />
                      {n.pin && <Pin aria-label="Pinned" />}
                      <small>
                        {n.scope === "global"
                          ? "Global"
                          : n.origin.replace(/^https?:\/\//, "")}
                      </small>
                      {view === "Websites" && n.scope !== "global" && (
                        <button
                          className="siteJump"
                          aria-label={
                            "Jump to note on page · " + (n.title || n.page)
                          }
                          title={n.url}
                          onClick={() => jump(n)}
                        >
                          <ArrowUpRight />
                        </button>
                      )}
                    </div>
                    <button
                      className="preview"
                      onClick={() => {
                        if (
                          panel &&
                          n.scope !== "global" &&
                          !["Detached", "Ambiguous"].includes(n.status)
                        )
                          void jump(n);
                        else edit(n.id);
                      }}
                    >
                      <b>
                        {n.title ||
                          (n.quote
                            ? "Highlight"
                            : n.anchor
                              ? "Attached note"
                              : "Untitled")}
                      </b>
                      <span>
                        {n.plain ||
                          n.quote?.exact ||
                          n.anchor?.text ||
                          "Empty note"}
                      </span>
                    </button>
                    <small>
                      {n.collection && <b>{n.collection} · </b>}
                      {n.tags.map((t) => "#" + t + " ")}
                      {n.anchor && n.status !== "Attached" && n.status}{" "}
                      {n.alarm && reminderLabel(n.alarm)}
                    </small>
                    <footer>
                      <time>
                        {new Date(n.updated).toLocaleDateString(undefined, {
                          month: "short",
                          day: "numeric",
                        })}
                      </time>
                      <button
                        className="round"
                        aria-label="Edit note"
                        onClick={() => edit(n.id)}
                      >
                        <Pencil />
                      </button>
                      <button
                        className="round"
                        aria-label="Note actions"
                        popoverTarget={"actions-" + n.id}
                      >
                        <Ellipsis />
                      </button>
                      <div
                        popover="auto"
                        id={"actions-" + n.id}
                        className="noteActions"
                        onClick={(e) => e.currentTarget.hidePopover()}
                      >
                        {n.archive || n.trash ? (
                          <button
                            onClick={() => save(n, { archive: 0, trash: 0 })}
                          >
                            Restore
                          </button>
                        ) : (
                          <>
                            {n.scope !== "global" && (
                              <>
                                <button
                                  onClick={() =>
                                    webPage(n.url) ||
                                    n.url === chrome.runtime.getURL("demo.html")
                                      ? chrome.tabs.create({ url: n.url })
                                      : warn("Unsupported page")
                                  }
                                >
                                  Open original page
                                </button>
                                <button onClick={() => jump(n)}>
                                  <ArrowUpRight />
                                  Jump
                                </button>
                              </>
                            )}
                            <button
                              onClick={() => save(n, { archive: Date.now() })}
                            >
                              <Archive />
                              Archive
                            </button>
                            <button
                              onClick={() => {
                                if (confirm("Move to trash?"))
                                  void save(n, { trash: Date.now() });
                              }}
                            >
                              <Trash2 />
                              Delete
                            </button>
                          </>
                        )}
                      </div>
                    </footer>
                  </section>
                ))}
              </div>
            )}
            {total > limit && (
              <button
                className="moreResults"
                onClick={() => {
                  showBatch({ key, limit: limit + 60 });
                  requestAnimationFrame(() =>
                    document
                      .querySelectorAll<HTMLButtonElement>(
                        grouped ? ".siteGroup" : ".card .preview",
                      )
                      [limit]?.focus(),
                  );
                }}
              >
                Show more {grouped ? "websites" : "notes"} ({limit} of {total})
              </button>
            )}
          </>
        )}
      </article>
      {current && (
        <dialog
          aria-label={
            current.title ? "Edit note · " + current.title : "Edit note"
          }
          ref={(el) => {
            if (el && !el.open) {
              el.showModal();
              el.querySelector("input")?.focus();
            }
          }}
          onCancel={(e) => {
            e.preventDefault();
            e.currentTarget
              .querySelector<HTMLButtonElement>('button[aria-label="Close"]')
              ?.click();
          }}
        >
          <Editor
            settings={s}
            key={current.id}
            n={current}
            close={() => {
              document.querySelector("dialog")?.close();
              edit("");
            }}
            attach={() => jump(current, "reattach")}
          />
        </dialog>
      )}
    </main>
  );
}
createRoot(document.getElementById("app")!).render(<App />);
