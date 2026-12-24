import type { Note } from "./model";
export const unsafe =
  "input,textarea,select,option,[contenteditable]:not([contenteditable=false]),script,style,noscript,form,[autocomplete],web-sticky";
const norm = (s: string | null | undefined) =>
  s?.replace(/\s+/g, " ").trim().slice(0, 320) || "";
function visible(e: Element | null) {
  if (!e || e.closest(unsafe)) return "";
  if (!e.querySelector(unsafe)) return norm(e.textContent);
  return "";
}
export function print(e: Element) {
  const chain: string[] = [],
    xpath: string[] = [];
  for (let p: Element | null = e; p; p = p.parentElement) {
    const tag = p.localName,
      i =
        Array.from(p.parentElement?.children || [p])
          .filter((c) => c.localName === tag)
          .indexOf(p) + 1;
    chain.unshift(tag + ":nth-of-type(" + i + ")");
    xpath.unshift(tag + "[" + i + "]");
  }
  const r = e.getBoundingClientRect(),
    stable = (v: string) =>
      /^[a-zA-Z_-][\w-]{0,60}$/.test(v) && !/[0-9]{4}|[a-f0-9]{8}/i.test(v);
  return {
    tag: e.localName,
    id: stable(e.id) ? e.id : "",
    classes: [...e.classList].filter(stable).join(" "),
    css: chain.join(">"),
    path: "/" + xpath.join("/"),
    text: visible(e),
    attr: ["aria-label", "role", "alt", "data-testid", "href", "src"]
      .map((k) => norm(e.getAttribute(k)?.split(/[?#]/)[0]))
      .filter(Boolean)
      .join("|"),
    near:
      visible(e.previousElementSibling).slice(-64) +
      " " +
      visible(e.nextElementSibling).slice(0, 64),
    parent: e.parentElement?.localName || "",
    x: r.left + scrollX,
    y: r.top + scrollY,
  };
}
type FP = ReturnType<typeof print>;
export function score(a: FP, b: FP) {
  if (a.tag !== b.tag) return 0;
  const words = new Set(a.text.toLowerCase().split(" ")),
    other = new Set(b.text.toLowerCase().split(" "));
  const similarity =
    [...words].filter((w) => other.has(w)).length /
    Math.max(words.size, other.size);
  return (
    (a.text ? similarity * 0.66 : 0) +
    (a.id && a.id === b.id ? 0.5 : 0) +
    (a.attr && a.attr === b.attr ? 0.61 : 0) +
    (a.parent === b.parent ? 0.05 : 0) +
    (a.classes && a.classes === b.classes ? 0.06 : 0) +
    (a.near.trim() && a.near === b.near ? 0.1 : 0) +
    (a.css === b.css ? 0.04 : 0) +
    (Math.abs(a.y - b.y) < 30 ? 0.02 : 0)
  );
}
export function indexText() {
  const nodes: Text[] = [],
    starts: number[] = [];
  let text = "",
    node;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while ((node = walker.nextNode()))
    if (node.parentElement && !node.parentElement.closest(unsafe)) {
      nodes.push(node as Text);
      starts.push(text.length);
      text += node.textContent;
    }
  function range(i: number, len: number) {
    const a = starts.findLastIndex((v) => v <= i),
      b = starts.findLastIndex((v) => v < i + len);
    const r = new Range();
    r.setStart(nodes[a]!, i - starts[a]!);
    r.setEnd(nodes[b]!, i + len - starts[b]!);
    return r;
  }
  return {
    text,
    range,
    capture(r: Range) {
      const start =
          starts[nodes.indexOf(r.startContainer as Text)]! + r.startOffset,
        exact = r.toString(),
        end = start + exact.length;
      if (
        !Number.isFinite(start) ||
        !exact.trim() ||
        text.slice(start, end) !== exact ||
        exact.length > 8192
      )
        return null;
      return {
        start,
        end,
        exact,
        before: text.slice(Math.max(0, start - 48), start),
        after: text.slice(end, end + 48),
      };
    },
  };
}
export type Hit = { target?: Element; range?: Range; status: Note["status"] };
export function resolve(
  n: Note,
  index?: ReturnType<typeof indexText>,
  threshold = 0.66,
): Hit {
  const a = n.anchor,
    q = n.quote;
  if (!a) return { status: "Attached" };
  if (q) {
    const { text, range } = index || indexText(),
      hits = [];
    for (
      let i = text.indexOf(q.exact);
      i >= 0;
      i = text.indexOf(q.exact, i + 1)
    ) {
      const end = i + q.exact.length;
      hits.push({
        i,
        value:
          Number(
            !!q.before &&
              text.slice(Math.max(0, i - q.before.length), i) === q.before,
          ) +
          Number(
            !!q.after && text.slice(end, end + q.after.length) === q.after,
          ),
      });
    }
    hits.sort((x, y) => y.value - x.value);
    if (!hits.length) return { status: "Detached" };
    if (hits[1]?.value === hits[0]!.value) return { status: "Ambiguous" };
    const i = hits[0]!.i,
      r = range(i, q.exact.length);
    return {
      target: r.startContainer.parentElement!,
      range: r,
      status: i === q.start ? "Attached" : "Recovered",
    };
  }
  const set = new Set<Element>();
  if (!/^[a-z][\w-]*$/.test(a.tag)) return { status: "Detached" };
  if (a.id) {
    const e = document.getElementById(a.id);
    if (e) set.add(e);
  }
  try {
    if (/^[\w():>.-]+$/.test(a.css)) {
      const e = document.querySelector(a.css);
      if (e) set.add(e);
    }
    if (/^([/][\w-]+\[\d+\])+$/.test(a.path)) {
      const e = document.evaluate(
        a.path,
        document,
        null,
        XPathResult.FIRST_ORDERED_NODE_TYPE,
        null,
      ).singleNodeValue;
      if (e instanceof Element) set.add(e);
    }
  } catch {
    /* obsolete structure */
  }
  for (const e of document.getElementsByTagName(a.tag))
    if (!a.text || visible(e) || (e.id === a.id && a.id)) set.add(e);
  const ranked = [...set]
    .filter((e) => !e.closest(unsafe))
    .map((target) => {
      const b = print(target);
      return { target, b, value: score(a, b) };
    })
    .sort((x, y) => y.value - x.value);
  const first = ranked[0];
  if (
    !first ||
    first.value < threshold ||
    (a.text &&
      first.b.text !== a.text &&
      score({ ...a, id: "", attr: "" }, first.b) < 0.43)
  )
    return { status: "Detached" };
  if (ranked[1] && first.value - ranked[1].value < 0.13)
    return { status: "Ambiguous" };
  return {
    target: first.target,
    status: first.b.css === a.css ? "Attached" : "Recovered",
  };
}
