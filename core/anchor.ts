import type { Note } from "./model";
import { snapshot, score, similarity } from "./fingerprint";
import { indexText, resolveQuote } from "./quote";
export {
  print,
  score,
  unsafe,
  observedAttributes,
  snapshot,
} from "./fingerprint";
export { indexText } from "./quote";
export type Hit = { target?: Element; range?: Range; status: Note["status"] };
export function resolve(
  n: Note,
  index?: ReturnType<typeof indexText>,
  threshold = 0.66,
  scan = snapshot(),
): Hit {
  const a = n.anchor;
  if (!a) return { status: "Attached" };
  if (n.quote)
    return resolveQuote(
      n.quote,
      a,
      index ?? indexText(scan.eligible),
      scan,
      threshold,
    );
  if (!/^[a-z][\w-]*$/.test(a.tag)) return { status: "Detached" };
  const candidates = new Set<Element>();
  if (a.id) {
    const el = document.getElementById(a.id);
    if (el) candidates.add(el);
  }
  try {
    if (/^[\w():>.-]+$/.test(a.css)) {
      const el = document.querySelector(a.css);
      if (el) candidates.add(el);
    }
    if (/^([/][\w-]+\[\d+\])+$/.test(a.path)) {
      const el = document.evaluate(
        a.path,
        document,
        null,
        XPathResult.FIRST_ORDERED_NODE_TYPE,
        null,
      ).singleNodeValue;
      if (el instanceof Element) candidates.add(el);
    }
  } catch {
    /* A stale structural hint must not block content recovery. */
  }
  // Consider competitors even when a selector succeeds. Recycled rows often reuse paths.
  for (const candidate of scan.candidates(a.tag)) candidates.add(candidate);
  let best: Element | undefined,
    first = 0,
    second = 0;
  for (const el of candidates) {
    if (el.localName !== a.tag || !scan.eligible(el)) continue;
    if (a.text && similarity(a.text, scan.visible(el)) < 0.48) continue;
    const value = score(a, scan.describe(el));
    if (value > first) {
      second = first;
      first = value;
      best = el;
    } else second = Math.max(second, value);
  }
  if (!best || first < threshold) return { status: "Detached" };
  if (second > 0 && first - second < 0.13) return { status: "Ambiguous" };
  const b = scan.describe(best);
  return {
    target: best,
    status: b.css === a.css && b.text === a.text ? "Attached" : "Recovered",
  };
}
