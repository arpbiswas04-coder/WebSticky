import { clamp, type Note } from "./model";
export function clipped(target: Element, rect: DOMRect) {
  for (
    let p = target.parentElement;
    p && p !== document.body;
    p = p.parentElement
  ) {
    const s = getComputedStyle(p);
    if (s.overflowX === "visible" && s.overflowY === "visible") continue;
    const box = p.getBoundingClientRect();
    if (
      s.overflowY !== "visible" &&
      (rect.bottom <= box.top || rect.top >= box.bottom)
    )
      return true;
    if (
      s.overflowX !== "visible" &&
      (rect.right <= box.left || rect.left >= box.right)
    )
      return true;
  }
  return false;
}
export function position(
  n: Note,
  b: DOMRect | undefined,
  w: number,
  h: number,
) {
  const maxX = innerWidth - w,
    maxY = innerHeight - h;
  if (n.pin) return { left: clamp(n.x, maxX), top: clamp(n.y, maxY) };
  if (!n.anchor)
    return { left: clamp(n.x - scrollX, maxX), top: n.y - scrollY };
  if (!b) return { left: clamp(n.x, maxX), top: clamp(60, maxY) };
  let left = b.right + n.x,
    top = b.top + n.y;
  // For a newly attached card, prefer the left margin to covering the target.
  if (n.x === 8 && n.y === 6 && left > maxX) {
    if (b.left >= w + 8) left = b.left - w - 8;
    else if (b.bottom + 8 <= maxY) top = b.bottom + 8;
    else if (b.top >= h + 8) top = b.top - h - 8;
  }
  if (b.bottom > 0 && b.top < innerHeight) top = clamp(top, maxY);
  return { left: clamp(left, maxX), top };
}
export function offsets(
  pin: boolean,
  b: DOMRect | undefined,
  left: number,
  top: number,
) {
  if (pin) return { x: left, y: top };
  return b
    ? { x: left - b.right, y: top - b.top }
    : { x: left + scrollX, y: top + scrollY };
}
