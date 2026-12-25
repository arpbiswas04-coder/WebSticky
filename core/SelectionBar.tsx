import { useLayoutEffect, useRef } from "react";
import { Check, Eraser, Highlighter, StickyNote, X } from "lucide-react";
import { clamp, colorNames, colorOrder, palette } from "./model";

export function SelectionBar({
  range,
  color,
  tint,
  apply,
  dismiss,
  existing,
  next,
}: {
  range: Range;
  color: number;
  tint: (color: number) => void;
  apply: (highlight: boolean) => void;
  dismiss: () => void;
  existing?: "Add note" | "Open note";
  next?: { label: string; cycle: () => void };
}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const bar = ref.current!;
    let frame = 0;
    function place() {
      frame = 0;
      const r = range.getBoundingClientRect();
      const visible =
        range.startContainer.isConnected &&
        !range.collapsed &&
        r.height > 0 &&
        r.bottom > 0 &&
        r.top < innerHeight &&
        r.right > 0 &&
        r.left < innerWidth;
      bar.style.visibility = visible ? "visible" : "hidden";
      if (!visible) return;
      const { width, height } = bar.getBoundingClientRect();
      const above = r.top - height - 10;
      const top = above >= 8 ? above : r.bottom + 10;
      bar.style.left =
        8 +
        clamp(r.left + (r.width - width) / 2 - 8, innerWidth - width - 16) +
        "px";
      bar.style.top = 8 + clamp(top - 8, innerHeight - height - 16) + "px";
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(place);
    }
    place();
    const observer = new ResizeObserver(schedule);
    observer.observe(bar);
    window.addEventListener("scroll", schedule, true);
    window.addEventListener("resize", schedule);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule, true);
      window.removeEventListener("resize", schedule);
    };
  }, [range]);
  return (
    <div
      ref={ref}
      className="selectionBar"
      role="group"
      aria-keyshortcuts="Alt+F10"
      aria-label={existing ? "Edit highlight" : "Annotate selected text"}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          dismiss();
        }
      }}
      onMouseDown={(e) => e.preventDefault()}
    >
      <span className="srOnly" role="status">
        Press Alt F10 for annotation tools.
      </span>
      <div className="row selectionActions">
        {next && (
          <button title="Next overlapping highlight" onClick={next.cycle}>
            {next.label}
          </button>
        )}
        {existing ? (
          <>
            <button className="markText" onClick={() => apply(false)}>
              <StickyNote />
              {existing}
            </button>
            <button
              aria-label="Remove highlight"
              title="Remove highlight"
              onClick={() => apply(true)}
            >
              <Eraser />
              Remove
            </button>
          </>
        ) : (
          <>
            <button
              className="markText"
              title={"Highlight in " + colorNames[color]}
              onClick={() => apply(true)}
            >
              <Highlighter style={{ color: palette[color] }} />
              Highlight
            </button>
            <button
              onClick={() => apply(false)}
              title="Add a note to this text"
            >
              <StickyNote />
              Add note
            </button>
          </>
        )}
      </div>
      <div className="swatchTray" role="group" aria-label="Highlight color">
        {colorOrder.map((i) => (
          <button
            key={i}
            title={colorNames[i]}
            aria-label={colorNames[i]}
            aria-pressed={i === color}
            onClick={() => tint(i)}
          >
            <span style={{ background: palette[i] }}>
              {i === color && <Check />}
            </span>
          </button>
        ))}
      </div>
      <button
        className="dismissSelection"
        title="Dismiss (Esc)"
        aria-label="Dismiss"
        onClick={dismiss}
      >
        <X />
      </button>
    </div>
  );
}
