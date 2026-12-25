import { webPage, sensitivePage } from "./url";
import { mutationFilter } from "./fingerprint";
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
import { clipped, position, offsets } from "./position";
import {
  observedAttributes,
  snapshot,
  indexText,
  print,
  resolve,
  unsafe,
  type Hit,
} from "./anchor";
import { Editor } from "./Editor";
import { SelectionBar } from "./SelectionBar";
import css from "./overlay.css?inline";
import regular from "@fontsource/poppins/files/poppins-latin-400-normal.woff2?inline";
import medium from "@fontsource/poppins/files/poppins-latin-500-normal.woff2?inline";
// Keep editor state and event handlers intact when only the page geometry changes.
type EditorProps = React.ComponentProps<typeof Editor>;
const StableEditor = React.memo(Editor);
function FloatingEditor(
  props: Required<
    Pick<
      EditorProps,
      "n" | "settings" | "move" | "resize" | "attach" | "pinPosition"
    >
  >,
) {
  const latest = React.useRef(props);
  React.useLayoutEffect(() => {
    latest.current = props;
  });
  const handlers = React.useMemo(
    () => ({
      move: (e: React.PointerEvent) => latest.current.move(e),
      resize: (e: React.PointerEvent) => latest.current.resize(e),
      attach: () => latest.current.attach(),
      pinPosition: (pin: boolean) => latest.current.pinPosition(pin),
    }),
    [],
  );
  return <StableEditor n={props.n} settings={props.settings} {...handlers} />;
}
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
    const cancelDrag = React.useRef<() => void>(() => {});
    useEffect(() => () => cancelDrag.current(), []);
    const [expanded, expand] = useState<string[]>([]);
    const [data, set] = useState<State>({ notes: [], s: defaults }),
      [hits, setHits] = useState<Record<string, Hit>>({}),
      [hidden, hide] = useState<boolean>(),
      [mode, pick] = useState(""),
      [hover, point] = useState<Element | null>(null),
      [selection, select] = useState<Range | null>(null),
      [markIndex, setMarkIndex] = useState(0),
      [editing, editHighlights] = useState<string[]>([]),
      [color, tint] = useState(0),
      [, tick] = useState(0),
      [message, info] = useState("");
    const { s, notes } = data,
      off =
        s.private ||
        s.excluded.includes(location.origin) ||
        (location.protocol !== "chrome-extension:" &&
          (!webPage(location.href) || sensitivePage(location.href))),
      invisible =
        off ||
        (hidden ?? s.autoShow === false) ||
        s.hidden.includes(clean(location.href)) ||
        s.mode === "hidden";
    useEffect(() => {
      hide(undefined);
      expand([]);
    }, [s.autoShow, s.mode]);
    const targetRef = React.useRef(hover);
    targetRef.current = hover;
    const route = React.useRef(location.href);
    const request = React.useRef(0);
    const refreshTimer = React.useRef(0);
    function enqueueRefresh() {
      if (!refreshTimer.current)
        refreshTimer.current = window.setTimeout(() => {
          refreshTimer.current = 0;
          void refresh();
        }, 24);
    }
    async function refresh() {
      try {
        const token = ++request.current;
        if (route.current !== location.href) {
          route.current = location.href;
          hide(undefined);
          select(null);
          editHighlights([]);
          point(null);
          pick("");
          expand([]);
        }
        const d = await call("read");
        if (stopped || token !== request.current) return;
        set((old) => {
          const before = new Map(old.notes.map((n) => [n.id, n]));
          const notes = d.notes
            .filter(
              (n) => !n.trash && !n.archive && matches(n, location.href, d.s),
            )
            .map((n) => {
              const prior = before.get(n.id);
              return prior && JSON.stringify(prior) === JSON.stringify(n)
                ? prior
                : n;
            });
          const s = JSON.stringify(old.s) === JSON.stringify(d.s) ? old.s : d.s;
          return { s, notes };
        });
      } catch (e) {
        set({ notes: [], s: { ...defaults, private: true } });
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
        clearTimeout(refreshTimer.current);
        window.removeEventListener("pageshow", changed);
        if (location.protocol === "chrome-extension:")
          chrome.storage.local.onChanged.removeListener(changed);
      };
    }, []);
    // Editor saves and status writes do not change the matching inputs.
    const matchingKey = React.useMemo(
      () =>
        JSON.stringify(
          notes
            .filter((n) => n.anchor)
            .map((n) => [n.id, n.anchor, n.quote, n.color, n.unmarked]),
        ),
      [notes],
    );
    const needsLayout = notes.some((n) => !n.pin || n.anchor);
    const latestNotes = React.useRef(notes);
    latestNotes.current = notes;
    useEffect(() => {
      if (invisible) {
        setHits({});
        return;
      }
      const anchored = latestNotes.current.filter((n) => n.anchor);
      const reported = new Map(anchored.map((n) => [n.id, n.status]));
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
        if (anchored.length) resize.observe(document.body);
        const scanData = snapshot(),
          index = anchored.some((n) => n.quote)
            ? indexText(scanData.eligible)
            : undefined,
          result: Record<string, Hit> = {},
          groups: Range[][] = palette.map(() => []);
        for (const n of anchored) {
          const h = resolve(n, index, s.anchorThreshold, scanData);
          if (wait && h.status === "Detached") h.status = "Waiting";
          result[n.id] = h;
          if (h.target) resize.observe(h.target);
          if (h.range && !n.unmarked) groups[n.color]!.push(h.range);
          if (h.status !== "Waiting" && reported.get(n.id) !== h.status) {
            reported.set(n.id, h.status);
            void save(n, { status: h.status }).catch((e) => info(String(e)));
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
      function schedule() {
        // Coalesce bursts without starving a continuously changing feed.
        if (!timer)
          timer = window.setTimeout(() => {
            timer = 0;
            scan();
          }, 180);
      }
      const relevant = mutationFilter(anchored);
      const mo = new MutationObserver((records) => {
        if (timer) return;
        if (records.some(relevant)) schedule();
        else layout();
      });
      const resized = () => {
        layout();
        if (anchored.length) schedule();
      };
      scan(true);
      if (anchored.length) {
        mo.observe(document.body, {
          subtree: true,
          childList: true,
          characterData: true,
          attributes: true,
          attributeFilter: observedAttributes,
        });
        document.addEventListener("load", resized, true);
      }
      if (needsLayout) window.addEventListener("scroll", layout, true);
      window.addEventListener("resize", resized);
      return () => {
        clearTimeout(timer);
        clearTimeout(late);
        cancelAnimationFrame(raf);
        resize.disconnect();
        mo.disconnect();
        clear();
        window.removeEventListener("scroll", layout, true);
        window.removeEventListener("resize", resized);
        document.removeEventListener("load", resized, true);
      };
    }, [matchingKey, invisible, s.anchorThreshold, needsLayout]);
    function add(p: Partial<Note>) {
      const n = create(location.href, document.title, s);
      void save({
        ...n,
        x: n.x + (n.pin ? 0 : scrollX),
        y: n.y + (n.pin ? 0 : scrollY),
        ...p,
      }).catch((e) => info(String(e)));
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
        respond?: (state: string) => void,
      ) {
        if (sender && sender.id !== chrome.runtime.id) return;
        if (
          !m ||
          ![
            "refresh",
            "jump",
            "toggle",
            "new",
            "attach",
            "reattach",
            "page",
            "highlight",
            "annotate",
          ].includes(m.action)
        )
          return;
        if (
          (m.action === "reattach" || m.action === "jump") &&
          (!m.id || !/^[0-9a-f-]{36}$/i.test(m.id))
        )
          return;
        if (m.action === "refresh") {
          enqueueRefresh();
          return;
        }
        if (
          m.action === "jump" &&
          invisible &&
          hidden === undefined &&
          s.autoShow === false &&
          !off &&
          s.mode !== "hidden" &&
          !s.hidden.includes(clean(location.href))
        ) {
          hide(false);
          respond?.("wait");
          return;
        }
        if (m.action === "jump" && invisible) {
          respond?.("hidden");
          return;
        }
        if (off) return;
        if (m.action === "toggle") {
          hide(!(hidden ?? s.autoShow === false));
          return;
        }
        if (["page", "highlight", "annotate", "reattach"].includes(m.action))
          hide(false);
        if (m.action === "new" || m.action === "attach") {
          hide(false);
          pick(m.action);
        }
        if (m.action === "reattach" && m.id) pick(m.id);
        if (m.action === "page") add({});
        if (m.action === "jump" && m.id) {
          const n = notes.find((n) => n.id === m.id);
          if (
            !n ||
            (n.anchor && (!hits[n.id] || hits[n.id]?.status === "Waiting"))
          ) {
            respond?.("wait");
            return;
          }
          {
            const t = hits[n.id]?.target;
            if (n.anchor && !t) {
              respond?.("missing");
              return;
            }
            respond?.("ok");
            const reduce = matchMedia(
              "(prefers-reduced-motion: reduce)",
            ).matches;
            if (!reduce)
              t?.animate(
                [
                  { outline: "3px solid #ffad32", outlineOffset: "4px" },
                  { outline: "3px solid transparent", outlineOffset: "8px" },
                ],
                { duration: 1300 },
              );
            if (t)
              t.scrollIntoView({
                block: "center",
                behavior: reduce ? "instant" : "auto",
              });
            else if (!n.pin)
              scrollTo({
                left: n.x - 80,
                top: n.y - 80,
                behavior: reduce ? "instant" : "auto",
              });
            if (!reduce)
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
      let candidate = targetRef.current;
      function key(e: KeyboardEvent) {
        if (!e.isTrusted || e.isComposing) return;
        if (e.altKey && e.key === "F10" && !invisible) {
          const first = shadow.querySelector<HTMLButtonElement>(
            ".selectionBar button",
          );
          if (first) {
            e.preventDefault();
            first.focus();
            return;
          }
        }
        if (
          mode &&
          !invisible &&
          e.target !== host &&
          !e.ctrlKey &&
          !e.altKey &&
          !e.metaKey &&
          !(e.target instanceof Element && e.target.closest(unsafe))
        ) {
          if (mode === "new" && e.key === "Enter") {
            e.preventDefault();
            place(
              document.body,
              Math.max(8, (innerWidth - s.width) / 2),
              Math.max(8, (innerHeight - s.height) / 2),
            );
            return;
          }
          if (mode !== "new") {
            if (e.key === "Enter" && candidate?.isConnected) {
              e.preventDefault();
              place(candidate, 0, 0);
              return;
            }
            if (
              ["ArrowDown", "ArrowUp", "ArrowRight", "ArrowLeft"].includes(
                e.key,
              )
            ) {
              e.preventDefault();
              const { eligible } = snapshot();
              const walker = document.createTreeWalker(
                document.body,
                NodeFilter.SHOW_ELEMENT,
                {
                  acceptNode(node) {
                    const el = node as Element;
                    if (!eligible(el)) return NodeFilter.FILTER_REJECT;
                    return el.matches(
                      "a,button,p,h1,h2,h3,h4,h5,h6,img,li,td,th,pre,blockquote,[role=heading],[role=button]",
                    ) ||
                      Array.from(el.childNodes).some(
                        (t) => t.nodeType === 3 && t.textContent?.trim(),
                      )
                      ? NodeFilter.FILTER_ACCEPT
                      : NodeFilter.FILTER_SKIP;
                  },
                },
              );
              if (candidate?.isConnected) walker.currentNode = candidate;
              const forward = e.key === "ArrowDown" || e.key === "ArrowRight";
              const next = forward ? walker.nextNode() : walker.previousNode();
              if (next && next !== document.body) {
                candidate = next as Element;
                point(candidate);
                candidate.scrollIntoView({
                  block: "nearest",
                  behavior: "instant",
                });
              }
              return;
            }
          }
        }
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
          candidate = target;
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
        place(e.target, e.clientX, e.clientY);
      }
      function place(target: Element, x: number, y: number) {
        if (mode === "new")
          add({ x: x + (s.pin ? 0 : scrollX), y: y + (s.pin ? 0 : scrollY) });
        else {
          if (!snapshot().eligible(target)) return;
          const p = {
            anchor: print(target),
            quote: null,
            highlight: false,
            mini: false,
            x: 8,
            y: 6,
            pin: false,
            status: "Attached" as const,
          };
          const n = notes.find((n) => n.id === mode);
          if (n) void save(n, p).catch((e) => info(String(e)));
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
      window.addEventListener("keydown", key, !!mode);
      if (mode) window.addEventListener("mousemove", move, true);
      window.addEventListener("mouseup", selected);
      window.addEventListener("keyup", selected);
      const events = ["pointerdown", "mousedown", "click"] as const;
      for (const name of events) window.addEventListener(name, click, true);
      return () => {
        window.removeEventListener("practice", demoAction);
        chrome.runtime.onMessage.removeListener(action);
        window.removeEventListener("keydown", key, !!mode);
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
            <div className="banner" role="status">
              {mode === "new"
                ? "Click to place or press Enter for center"
                : "Choose " +
                  (hover?.localName || "an element") +
                  " · ↑ ↓ to browse · Enter to attach"}{" "}
              · Esc to cancel
              {hover && mode !== "new" && (
                <span className="srOnly">
                  {snapshot().visible(hover).slice(0, 80)}
                </span>
              )}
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
          const { left, top } = position(n, b, w, height);
          const outside = !!(b && h?.target && !n.pin && clipped(h.target, b));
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
              return offsets(n.pin, b, xx, yy);
            }
            cancelDrag.current();
            const stop = () => {
              window.removeEventListener("pointermove", change);
              window.removeEventListener("pointerup", finish);
              window.removeEventListener("pointercancel", cancel);
              window.removeEventListener("blur", cancel);
              cancelDrag.current = () => {};
            };
            const cancel = () => {
              stop();
              Object.assign(el.style, {
                left: left + "px",
                top: top + "px",
                width: w + "px",
                height: height + "px",
              });
            };
            const finish = (ev: PointerEvent) => {
              stop();
              void save(n, change(ev)).catch((e) => info(String(e)));
            };
            cancelDrag.current = cancel;
            window.addEventListener("pointermove", change);
            window.addEventListener("pointerup", finish);
            window.addEventListener("pointercancel", cancel);
            window.addEventListener("blur", cancel);
          }
          return (
            <section
              id={n.id}
              key={n.id}
              className="float"
              aria-label={n.title || "Sticky note"}
              style={{
                left,
                top,
                width: w,
                height,
                visibility: outside ? "hidden" : undefined,
              }}
            >
              {mini ? (
                <button
                  className="marker"
                  aria-label="Expand"
                  title={n.title || "Expand note"}
                  style={{ background: palette[n.color] }}
                  onClick={() => {
                    expand((old) => [...old, n.id]);
                    void save(n, { mini: false }).catch((e) => info(String(e)));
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
                  <FloatingEditor
                    settings={s}
                    n={n}
                    pinPosition={(pin) => offsets(pin, b, left, top)}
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
