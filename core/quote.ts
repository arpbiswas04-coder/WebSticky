import { conflicts, snapshot, visibility, type FP } from "./fingerprint";
import type { Note } from "./model";
import type { Hit } from "./anchor";
type Quote = NonNullable<Note["quote"]>;
export function indexText(eligible = visibility()) {
  const nodes: Text[] = [],
    starts: number[] = [];
  let text = "";
  const walker = document.createTreeWalker(
    document.body,
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
    {
      acceptNode(n) {
        if (n.nodeType === 3)
          return n.textContent
            ? NodeFilter.FILTER_ACCEPT
            : NodeFilter.FILTER_SKIP;
        return eligible(n as Element)
          ? NodeFilter.FILTER_SKIP
          : NodeFilter.FILTER_REJECT;
      },
    },
  );
  let node;
  if (eligible(document.body))
    while ((node = walker.nextNode())) {
      nodes.push(node as Text);
      starts.push(text.length);
      text += node.textContent;
    }
  function locate(offset: number) {
    let lo = 0,
      hi = starts.length;
    while (lo < hi) {
      const m = (lo + hi) >>> 1;
      if (starts[m]! <= offset) lo = m + 1;
      else hi = m;
    }
    return lo - 1;
  }
  function range(i: number, len: number) {
    const a = locate(i),
      b = locate(i + len - 1),
      r = new Range();
    r.setStart(nodes[a]!, i - starts[a]!);
    r.setEnd(nodes[b]!, i + len - starts[b]!);
    return r;
  }
  function capture(r: Range) {
    const start =
        starts[nodes.indexOf(r.startContainer as Text)]! + r.startOffset,
      exact = r.toString(),
      end = start + exact.length;
    if (
      !Number.isFinite(start) ||
      !exact.trim() ||
      exact.length > 8192 ||
      text.slice(start, end) !== exact
    )
      return null;
    return {
      start,
      end,
      exact,
      before: text.slice(Math.max(0, start - 48), start),
      after: text.slice(end, end + 48),
    };
  }
  return { text, range, capture };
}

// Banded edit distance limits work on long selections. Only try windows
// bracketed by unchanged phrase edges or surrounding context.
function distance(a: string, b: string, limit: number) {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i),
    row = new Array<number>(b.length + 1);
  for (let i = 1; i <= a.length; i++) {
    const left = Math.max(1, i - limit),
      right = Math.min(b.length, i + limit);
    row[left - 1] = left === 1 ? i : limit + 1;
    for (let j = left; j <= right; j++)
      row[j] = Math.min(
        prev[j]! + 1,
        row[j - 1]! + 1,
        prev[j - 1]! + Number(a[i - 1] !== b[j - 1]),
      );
    row[right + 1] = limit + 1;
    [row, prev] = [prev, row];
  }
  return prev[b.length]!;
}
function edits(text: string, q: Quote) {
  const original = q.exact,
    length = original.length;
  if (length < 16 || length > 1024) return [];
  const limit = Math.min(24, Math.floor(length * 0.16));
  const windows = new Map<
    number,
    { start: number; length: number; similarity: number }
  >();
  let budget = 128;
  const edges = [
    [original.slice(0, 6), original.slice(-6), 0, 6],
    [
      q.before.slice(-10),
      q.after.slice(0, 10),
      Math.min(10, q.before.length),
      0,
    ],
  ] as const;
  for (const [first, last, offset, tail] of edges) {
    if (first.length < 6 || last.length < 6) continue;
    for (
      let pos = text.indexOf(first);
      pos >= 0;
      pos = text.indexOf(first, pos + 1)
    ) {
      if (--budget < 0) return null;
      const start = pos + offset;
      const min = start + length - limit - tail;
      const segment = text.slice(
        min,
        start + length + limit - tail + last.length,
      );
      for (
        let j = segment.indexOf(last);
        j >= 0;
        j = segment.indexOf(last, j + 1)
      ) {
        if (--budget < 0) return null;
        const size = min + j + tail - start;
        const diff = distance(original, text.slice(start, start + size), limit);
        if (diff > limit) continue;
        const similarity = 1 - diff / Math.max(length, size);
        if ((windows.get(start)?.similarity ?? 0) < similarity)
          windows.set(start, { start, length: size, similarity });
      }
    }
  }
  return [...windows.values()];
}
export function resolveQuote(
  q: Quote,
  anchor: FP,
  index: ReturnType<typeof indexText>,
  scan: ReturnType<typeof snapshot>,
  threshold: number,
): Hit {
  const { text, range } = index;
  let matches = [];
  for (
    let i = text.indexOf(q.exact);
    i >= 0;
    i = text.indexOf(q.exact, i + 1)
  ) {
    if (matches.length >= 128) return { status: "Ambiguous" };
    matches.push({ start: i, length: q.exact.length, similarity: 1 });
  }
  if (!matches.length) {
    const approximate = edits(text, q);
    if (!approximate) return { status: "Ambiguous" };
    matches = approximate;
  }
  const ranked = [];
  for (const { start, length, similarity } of matches) {
    const r = range(start, length),
      target = r.startContainer.parentElement!;
    if (r.toString() !== text.slice(start, start + length)) continue;
    const b = scan.describe(target);
    if (conflicts(anchor, b)) continue;
    const end = start + length;
    const before = q.before.slice(-24),
      after = q.after.slice(0, 24);
    const context =
      Number(!!before && text.slice(0, start).endsWith(before)) +
      Number(!!after && text.startsWith(after, end));
    const strong = !!(
      (anchor.id && anchor.id === b.id) ||
      (anchor.identity && anchor.identity === b.identity)
    );
    const heading = !!anchor.heading && anchor.heading === b.heading;
    if (
      similarity < 1 &&
      (similarity < threshold ||
        !(
          context ||
          strong ||
          heading ||
          (anchor.text === q.exact && b.text === r.toString())
        ))
    )
      continue;
    if (
      similarity === 1 &&
      length < 12 &&
      (q.before || q.after) &&
      !context &&
      !strong &&
      !heading &&
      anchor.text !== b.text
    )
      continue;
    const value =
      similarity +
      context * 0.2 +
      Number(strong) * 0.35 +
      Number(heading) * 0.2;
    ranked.push({ r, target, value, start, similarity });
  }
  ranked.sort((a, b) => b.value - a.value);
  const best = ranked[0];
  if (!best) return { status: "Detached" };
  if (ranked[1] && best.value - ranked[1].value < 0.13)
    return { status: "Ambiguous" };
  return {
    target: best.target,
    range: best.r,
    status:
      best.start === q.start && best.similarity === 1
        ? "Attached"
        : "Recovered",
  };
}
