import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { StickyNote } from "lucide-react";
import { call, save, type State } from "./api";
import {
  defaults,
  clean,
  create,
  palette,
  clamp,
  matches,
  type Note,
} from "./model";
import { indexText, print, resolve, unsafe, type Hit } from "./anchor";
import { Editor } from "./Editor";
import { SelectionBar } from "./SelectionBar";
import css from "./overlay.css?inline";
import regular from "@fontsource/poppins/files/poppins-latin-400-normal.woff2?inline";
import medium from "@fontsource/poppins/files/poppins-latin-500-normal.woff2?inline";
export function mount() {
  if (document.querySelector("web-sticky")) return () => {};
  const host = document.createElement("web-sticky");
  host.style.cssText =
    "all:initial!important;position:fixed!important;inset:0!important;pointer-events:none!important;z-index:2147483647!important";
  document.documentElement.append(host);
  const shadow = host.attachShadow({ mode: "open" }),
    style = document.createElement("style"),
    container = document.createElement("div");
  // Use a private family name so page CSS never picks up our font.
  const fonts = [regular, medium].map(
    (url, i) =>
      new FontFace("WebStickyPoppins", "url(" + url + ")", {
        weight: i ? "500" : "400",
      }),
  );
  fonts.forEach((font) => document.fonts.add(font));
  style.textContent = css;
  shadow.append(style, container);
  for (const type of ["click", "pointerdown", "keydown", "input", "paste"])
    shadow.addEventListener(
      type,
      (e) => {
        if (!e.isTrusted) e.stopImmediatePropagation();
      },
      true,
    );
  const root = createRoot(container);
  let stopped = false;
  const highlightStyle = document.createElement("style");
  highlightStyle.textContent = palette
    .map(
      (c, i) =>
        "::highlight(websticky" + i + "){background:" + c + ";color:#221f30}",
    )
    .join("");
  function clear() {
    palette.forEach((_, i) => CSS.highlights?.delete("websticky" + i));
    highlightStyle.remove();
  }
  function Overlay() {
    const reported = React.useRef(new Map<string, string>());
    const [expanded, expand] = useState<string[]>([]);
    const [data, set] = useState<State>({ notes: [], s: defaults }),
      [hits, setHits] = useState<Record<string, Hit>>({}),
      [hidden, hide] = useState(false),
      [mode, pick] = useState(""),
      [hover, point] = useState<Element | null>(null),
      [selection, select] = useState<Range | null>(null),
      [markIndex, setMarkIndex] = useState(0),
      [editing, editHighlights] = useState<string[]>([]),
      [color, tint] = useState(0),
      [, tick] = useState(0),
      [message, info] = useState("");
    const { s, notes } = data,
      off = s.private || s.excluded.includes(location.origin),
      invisible =
        off ||
        hidden ||
        s.hidden.includes(clean(location.href)) ||
        s.mode === "hidden";
    async function refresh() {
      try {
        const d = await call("read");
        if (stopped) return;
        set({
          s: d.s,
          notes: d.notes.filter(
            (n) => !n.trash && !n.archive && matches(n, location.href, d.s),
          ),
        });
      } catch (e) {
        info(String(e));
      }
    }
    useEffect(() => {
      void refresh();
      const changed = () => void refresh();
      if (location.protocol === "chrome-extension:")
        chrome.storage.local.onChanged.addListener(changed);
      window.addEventListener("pageshow", changed);
      return () => {
        window.removeEventListener("pageshow", changed);
        if (location.protocol === "chrome-extension:")
          chrome.storage.local.onChanged.removeListener(changed);
      };
    }, []);
    useEffect(() => {
      if (invisible) return;
      let timer = 0,
        raf = 0,
        late = 0;
      function layout() {
        if (!raf)
          raf = requestAnimationFrame(() => {
            raf = 0;
            tick((x) => x + 1);
          });
      }
      const resize = new ResizeObserver(layout);
      function scan(wait = false) {
        resize.disconnect();
        resize.observe(document.body);
        const index = notes.some((n) => n.quote) ? indexText() : undefined,
          result: Record<string, Hit> = {},
          groups: Range[][] = palette.map(() => []);
        for (const n of notes)
          if (n.anchor) {
            const h = resolve(n, index);
            if (wait && h.status === "Detached") h.status = "Waiting";
            result[n.id] = h;
            if (h.target) resize.observe(h.target);
            if (h.range && !n.unmarked) groups[n.color]!.push(h.range);
            if (
              h.status !== "Waiting" &&
              reported.current.get(n.id) !== h.status
            ) {
              reported.current.set(n.id, h.status);
              if (h.status !== n.status)
                void save(n, { status: h.status }).catch((e) =>
                  info(String(e)),
                );
            }
          }
        if (CSS.highlights)
          groups.forEach((r, i) => {
            if (r.length) {
              if (!highlightStyle.isConnected)
                document.head.append(highlightStyle);
              CSS.highlights.set("websticky" + i, new Highlight(...r));
            } else CSS.highlights.delete("websticky" + i);
          });
        setHits(result);
        if (wait && Object.values(result).some((h) => h.status === "Waiting"))
          late = window.setTimeout(() => scan(), 1100);
      }
      const mo = new MutationObserver(() => {
        clearTimeout(timer);
        timer = window.setTimeout(() => scan(), 220);
      });
      scan(true);
      if (notes.some((n) => n.anchor))
        mo.observe(document.body, {
          subtree: true,
          childList: true,
          characterData: true,
          attributes: true,
          attributeFilter: ["id", "class", "src", "href"],
        });
      window.addEventListener("scroll", layout, true);
      window.addEventListener("resize", layout);
      return () => {
        clearTimeout(timer);
        clearTimeout(late);
        cancelAnimationFrame(raf);
        resize.disconnect();
        mo.disconnect();
        clear();
        window.removeEventListener("scroll", layout, true);
        window.removeEventListener("resize", layout);
      };
    }, [notes, invisible]);
    function add(p: Partial<Note>) {
      const n = create(location.href, document.title, s);
      void save({ ...n, y: n.y + (n.pin ? 0 : scrollY), ...p }).catch((e) =>
        info(String(e)),
      );
    }
    function annotate(r: Range, highlight: boolean, c = color) {
      const q = indexText().capture(r);
      if (q)
        add({
          quote: q,
          anchor: print(r.startContainer.parentElement!),
          highlight,
          color: c,
          x: 8,
          y: 6,
          pin: false,
        });
      else info("Choose ordinary page text outside forms.");
      select(null);
      getSelection()?.removeAllRanges();
    }
    useEffect(() => {
      function action(
        m: { action: string; id?: string },
        sender?: chrome.runtime.MessageSender,
      ) {
        if (sender && sender.id !== chrome.runtime.id) return;
        if (m.action === "refresh") {
          void refresh();
          return;
        }
        if (off) return;
        if (m.action === "toggle") {
          hide(!hidden);
          return;
        }
        if (m.action === "new" || m.action === "attach") {
          hide(false);
          pick(m.action);
        }
        if (m.action === "reattach" && m.id) pick(m.id);
        if (m.action === "page") add({});
        if (m.action === "jump" && m.id) {
          const n = notes.find((n) => n.id === m.id);
          if (n) {
            const t = hits[n.id]?.target;
            if (t) t.scrollIntoView({ block: "center" });
            else if (!n.pin) scrollTo(0, n.y - 80);
            shadow
              .getElementById(n.id)
              ?.animate([{ opacity: 0.25 }, { opacity: 1 }], {
                duration: 650,
                iterations: 2,
              });
          }
        }
        if (["highlight", "annotate"].includes(m.action)) {
          const r = getSelection();
          if (
            r?.rangeCount &&
            !r.isCollapsed &&
            !r.anchorNode?.parentElement?.closest(unsafe)
          )
            annotate(r.getRangeAt(0), m.action === "highlight", s.color);
          else info("Select text first.");
        }
      }
      function key(e: KeyboardEvent) {
        if (e.key === "Escape") {
          editHighlights([]);
          pick("");
          point(null);
          select(null);
          info("");
        }
      }
      function move(e: MouseEvent) {
        if (mode && e.target instanceof Element && e.target !== host) {
          const target = e.target.closest(unsafe) ? null : e.target;
          point(target);
        }
      }
      function click(e: MouseEvent) {
        if (e.isTrusted && e.target !== host && e.type === "pointerdown") {
          editHighlights([]);
          select(null);
        }
        if (
          !mode &&
          !invisible &&
          e.isTrusted &&
          e.type === "click" &&
          e.target !== host &&
          e.detail === 1 &&
          !e.ctrlKey &&
          !e.metaKey &&
          !e.altKey &&
          !e.shiftKey &&
          getSelection()?.isCollapsed &&
          CSS.highlights &&
          e.target instanceof Element &&
          !e.target.closest(unsafe)
        ) {
          const ids = notes
            .filter((n) => {
              const range = hits[n.id]?.range;
              if (
                !range ||
                n.unmarked ||
                !range.startContainer.isConnected ||
                !CSS.highlights.get("websticky" + n.color)?.has(range)
              )
                return false;
              return Array.from(range.getClientRects()).some(
                (r) =>
                  e.clientX >= r.left &&
                  e.clientX < r.right &&
                  e.clientY >= r.top &&
                  e.clientY < r.bottom,
              );
            })
            .map((n) => n.id);
          if (ids.length) {
            e.preventDefault();
            e.stopImmediatePropagation();
            select(null);
            setMarkIndex(0);
            editHighlights(ids);
            return;
          }
        }
        if (!mode || e.target === host || !e.isTrusted) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        if (e.type !== "click" || !(e.target instanceof Element)) return;
        if (mode === "new")
          add({ x: e.clientX, y: e.clientY + (s.pin ? 0 : scrollY) });
        else {
          if (e.target.closest(unsafe)) return;
          const p = {
            anchor: print(e.target),
            quote: null,
            highlight: false,
            mini: false,
            x: 8,
            y: 6,
            pin: false,
            status: "Attached" as const,
          };
          const n = notes.find((n) => n.id === mode);
          if (n) void save(n, p);
          else add(p);
        }
        pick("");
        point(null);
      }
      function selected(e: MouseEvent | KeyboardEvent) {
        if (
          e instanceof KeyboardEvent &&
          !(e.shiftKey && /^(Arrow|Home|End|Page)/.test(e.key))
        )
          return;
        if (
          !e.isTrusted ||
          mode ||
          e.target === host ||
          !s.toolbar ||
          invisible
        )
          return;
        const sel = getSelection();
        editHighlights([]);
        select(
          sel?.rangeCount &&
            !sel.isCollapsed &&
            sel.toString().trim() &&
            !sel.anchorNode?.parentElement?.closest(unsafe) &&
            !sel.focusNode?.parentElement?.closest(unsafe)
            ? sel.getRangeAt(0).cloneRange()
            : null,
        );
        tint(s.color);
      }
      const demoAction = (e: Event) =>
        action({ action: (e as CustomEvent<string>).detail });
      if (location.protocol === "chrome-extension:")
        window.addEventListener("practice", demoAction);
      chrome.runtime.onMessage.addListener(action);
      window.addEventListener("keydown", key);
      window.addEventListener("mousemove", move, true);
      window.addEventListener("mouseup", selected);
      window.addEventListener("keyup", selected);
      const events = ["pointerdown", "mousedown", "click"] as const;
      for (const name of events) window.addEventListener(name, click, true);
      return () => {
        window.removeEventListener("practice", demoAction);
        chrome.runtime.onMessage.removeListener(action);
        window.removeEventListener("keydown", key);
        window.removeEventListener("mousemove", move, true);
        window.removeEventListener("mouseup", selected);
        window.removeEventListener("keyup", selected);
        for (const name of events)
          window.removeEventListener(name, click, true);
      };
    }, [data, mode, hits, hidden]);
    useEffect(() => {
      if (!mode || invisible) return;
      const cursor = document.createElement("style");
      cursor.textContent = "html * {cursor: crosshair !important}";
      document.head.append(cursor);
      return () => cursor.remove();
    }, [mode, invisible]);
    useEffect(() => {
      if (invisible || mode) editHighlights([]);
      if (invisible || mode || !s.toolbar) select(null);
    }, [invisible, mode, s.toolbar]);
    if (invisible) return null;
    const current = notes.find(
      (n) => n.id === editing[markIndex] && !n.unmarked,
    );
    const range = current && hits[current.id]?.range;
    async function changeHighlight(
      n: Note,
      patch: Partial<Note>,
      open = false,
    ) {
      try {
        await save(n, patch);
        if (open) {
          expand((old) => (old.includes(n.id) ? old : [...old, n.id]));
          await refresh();
          requestAnimationFrame(() => {
            const el = shadow.getElementById(n.id);
            el?.querySelector<HTMLElement>(".tiptap")?.focus({
              preventScroll: true,
            });
          });
        }
      } catch (error) {
        info(String(error));
      }
    }
    const rect = hover?.getBoundingClientRect();
    return (
      <div className={mode ? "overlay picking" : "overlay"}>
        {message && (
          <button className="banner" onClick={() => info("")}>
            {message} ×
          </button>
        )}
        {mode && (
          <>
            <div className="banner">
              {mode === "new"
                ? "Click to place"
                : "Choose " + (hover?.localName || "an element")}{" "}
              · Esc to cancel
            </div>
            {rect && mode !== "new" && (
              <div
                style={{
                  position: "fixed",
                  top: rect.top,
                  left: rect.left,
                  width: rect.width,
                  height: rect.height,
                  outline: "3px solid #141414",
                  background: "#ffca7340",
                }}
              />
            )}
          </>
        )}
        {current && range && !mode && (
          <SelectionBar
            range={range}
            color={current.color}
            existing={current.highlight ? "Add note" : "Open note"}
            next={
              editing.length > 1
                ? {
                    label: markIndex + 1 + "/" + editing.length,
                    cycle: () => setMarkIndex((i) => (i + 1) % editing.length),
                  }
                : undefined
            }
            tint={(color) => void changeHighlight(current, { color })}
            dismiss={() => editHighlights([])}
            apply={(remove) => {
              editHighlights([]);
              if (remove) {
                // Keep written notes anchored. A standalone highlight is recoverable from Trash.
                const standalone =
                  current.highlight &&
                  !current.title &&
                  !current.plain &&
                  !current.alarm &&
                  !current.tags.length &&
                  !current.collection;
                void changeHighlight(
                  current,
                  standalone
                    ? { trash: Date.now() }
                    : { highlight: false, unmarked: true },
                );
              } else
                void changeHighlight(
                  current,
                  { highlight: false, mini: false },
                  true,
                );
            }}
          />
        )}
        {selection && !mode && s.toolbar && (
          <SelectionBar
            range={selection}
            color={color}
            tint={tint}
            apply={(highlight) => annotate(selection, highlight)}
            dismiss={() => select(null)}
          />
        )}
        {notes.map((n) => {
          const h = hits[n.id],
            b =
              h?.range?.getBoundingClientRect() ||
              h?.target?.getBoundingClientRect();
          if (n.highlight && b && CSS.highlights) return null;
          const mini =
              n.mini || (s.mode === "markers" && !expanded.includes(n.id)),
            w = mini ? 36 : Math.min(innerWidth, n.width),
            height = mini ? 36 : Math.min(innerHeight, n.height);
          const left = clamp(n.x + (b && !n.pin ? b.right : 0), innerWidth - w),
            top =
              n.anchor && !n.pin
                ? b
                  ? b.top + n.y
                  : 60
                : n.pin
                  ? clamp(n.y, innerHeight - height)
                  : n.y - scrollY;
          function drag(e: React.PointerEvent, size = false) {
            const el = shadow.getElementById(n.id)!;
            const x = e.clientX,
              y = e.clientY;
            function change(ev: PointerEvent) {
              const dx = ev.clientX - x,
                dy = ev.clientY - y;
              if (size) {
                const width = Math.max(260, Math.min(800, w + dx)),
                  hh = Math.max(185, Math.min(900, height + dy));
                Object.assign(el.style, {
                  width: width + "px",
                  height: hh + "px",
                });
                return { width, height: hh };
              }
              const xx = clamp(left + dx, innerWidth - w),
                yy = clamp(top + dy, innerHeight - 36);
              Object.assign(el.style, { left: xx + "px", top: yy + "px" });
              return {
                x: xx - (n.pin ? 0 : b?.right || 0),
                y: yy - (n.pin ? 0 : b?.top || 0) + (n.pin || b ? 0 : scrollY),
              };
            }
            window.addEventListener("pointermove", change);
            window.addEventListener(
              "pointerup",
              (ev) => {
                window.removeEventListener("pointermove", change);
                void save(n, change(ev));
              },
              { once: true },
            );
          }
          return (
            <section
              id={n.id}
              key={n.id}
              className="float"
              style={{ left, top, width: w, height }}
            >
              {mini ? (
                <button
                  className="marker"
                  aria-label="Expand"
                  title={n.title || "Expand note"}
                  style={{ background: palette[n.color] }}
                  onClick={() => {
                    expand((old) => [...old, n.id]);
                    void save(n, { mini: false });
                  }}
                >
                  <StickyNote />
                </button>
              ) : (
                <>
                  {n.anchor && !b && (
                    <button className="warning" onClick={() => pick(n.id)}>
                      {h?.status || "Waiting"} · Reattach
                    </button>
                  )}
                  <Editor
                    n={n}
                    move={(e) => drag(e)}
                    resize={(e) => drag(e, true)}
                    attach={() => pick(n.id)}
                  />
                </>
              )}
            </section>
          );
        })}
      </div>
    );
  }
  root.render(<Overlay />);
  return () => {
    stopped = true;
    fonts.forEach((font) => document.fonts.delete(font));
    root.unmount();
    host.remove();
    clear();
  };
}
