import { computeAccessibleName } from "dom-accessibility-api";
import type { Note } from "./model";
export type FP = NonNullable<Note["anchor"]>;
export const unsafe =
  "input,textarea,select,option,[contenteditable]:not([contenteditable=false]),script,style,noscript,form,[autocomplete],web-sticky,[role=textbox],[role=searchbox],[role=combobox],[role=spinbutton]";
const excluded = unsafe + ",[hidden],[inert],[aria-hidden=true],template";
const headings = "h1,h2,h3,h4,h5,h6,[role=heading]";
const keys = [
  "data-id",
  "data-key",
  "data-item-id",
  "data-product-id",
  "data-slug",
  "data-testid",
  "data-test",
  "data-cy",
];
export const observedAttributes = [
  "id",
  "class",
  "style",
  "hidden",
  "inert",
  "open",
  "contenteditable",
  "role",
  "aria-label",
  "aria-labelledby",
  "aria-hidden",
  "aria-describedby",
  "aria-roledescription",
  "aria-level",
  "aria-posinset",
  "aria-owns",
  "title",
  "alt",
  "href",
  "src",
  "autocomplete",
  ...keys,
];
const norm = (v?: string | null) =>
  v?.replace(/\s+/g, " ").trim().slice(0, 320) || "";
const stable = (v: string) =>
  /^[a-zA-Z_-][\w-]{0,60}$/.test(v) && !/[0-9]{4}|[a-f0-9]{8}/i.test(v);

export function visibility() {
  const cache = new WeakMap<Element, boolean>();
  function eligible(e: Element): boolean {
    const known = cache.get(e);
    if (known !== undefined) return known;
    const parent = e.parentElement;
    let ok = !e.matches(excluded) && (!parent || eligible(parent));
    if (ok) {
      const s = getComputedStyle(e);
      ok =
        s.display !== "none" &&
        s.visibility !== "hidden" &&
        s.visibility !== "collapse" &&
        s.opacity !== "0" &&
        s.contentVisibility !== "hidden" &&
        !(parent?.matches("details:not([open])") && !e.matches("summary"));
    }
    cache.set(e, ok);
    return ok;
  }
  return eligible;
}

function resource(e: Element) {
  const raw = e.getAttribute("href") || e.getAttribute("src");
  if (!raw) return "";
  try {
    const u = new URL(raw, document.baseURI);
    return /^https?:$/.test(u.protocol) ? norm(u.origin + u.pathname) : "";
  } catch {
    return "";
  }
}

function identity(e: Element) {
  let fallback = "";
  for (
    let p: Element | null = e, level = 0;
    p && level < 5;
    p = p.parentElement, level++
  ) {
    for (const key of keys) {
      const v = p.getAttribute(key);
      if (v && /^[\w.-]{1,64}$/.test(v) && !/[a-f\d]{16}/i.test(v)) {
        const value = key + "=" + v;
        if (["data-testid", "data-test", "data-cy"].includes(key))
          fallback ||= value;
        else return value;
      }
    }
  }
  return fallback;
}

// One snapshot per scan. Never reuse cached visibility or fingerprints after a mutation.
export function snapshot() {
  const eligible = visibility();
  const descriptions = new WeakMap<Element, FP>();
  const texts = new WeakMap<Element, string>();
  const paths = new WeakMap<Element, number>();
  const byTag = new Map<string, Element[]>();
  let titles: Element[] | undefined;
  function visible(el: Element | null) {
    if (!el || !eligible(el)) return "";
    const cached = texts.get(el);
    if (cached !== undefined) return cached;
    let value = "";
    const walker = document.createTreeWalker(
      el,
      NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
      {
        acceptNode(node) {
          if (node.nodeType === 3) return NodeFilter.FILTER_ACCEPT;
          return eligible(node as Element)
            ? NodeFilter.FILTER_SKIP
            : NodeFilter.FILTER_REJECT;
        },
      },
    );
    let node;
    while (value.length < 640 && (node = walker.nextNode()))
      value += (node.textContent || "").slice(0, 640);
    const text = norm(value);
    texts.set(el, text);
    return text;
  }
  function heading(el: Element) {
    titles ??= Array.from(document.querySelectorAll(headings)).filter(eligible);
    let l = 0,
      h = titles.length;
    while (l < h) {
      const m = (l + h) >>> 1;
      if (
        titles[m]!.compareDocumentPosition(el) &
        Node.DOCUMENT_POSITION_FOLLOWING
      )
        l = m + 1;
      else h = m;
    }
    return visible(titles[l - 1] ?? null);
  }
  function ordinal(p: Element) {
    if (!paths.has(p) && p.parentElement) {
      const counts = new Map<string, number>();
      for (const child of p.parentElement.children) {
        const count = (counts.get(child.localName) || 0) + 1;
        counts.set(child.localName, count);
        paths.set(child, count);
      }
    }
    return paths.get(p) ?? 1;
  }
  function describe(e: Element): FP {
    const cached = descriptions.get(e);
    if (cached) return cached;
    if (!eligible(e)) throw Error("Choose a visible element outside forms.");
    const chain: string[] = [],
      xpath: string[] = [],
      parents: string[] = [];
    for (
      let p: Element | null = e;
      p && chain.length < 80;
      p = p.parentElement
    ) {
      const tag = p.localName,
        i = ordinal(p);
      chain.unshift(tag + ":nth-of-type(" + i + ")");
      xpath.unshift(tag + "[" + i + "]");
      if (p !== e && parents.length < 4)
        parents.push(tag + (stable(p.id) ? "#" + p.id : ""));
    }
    const r = e.getBoundingClientRect(),
      text = visible(e),
      url = resource(e);
    // Avoid accessible-name traversal into private fields or hidden references.
    const labels = (e.getAttribute("aria-labelledby") || "")
      .split(/\s+/)
      .filter(Boolean)
      .map((id) => document.getElementById(id));
    const canRead = (el: Element | null) =>
      el &&
      eligible(el) &&
      !el.querySelector(excluded + ",[aria-labelledby], [aria-owns]") &&
      !el.hasAttribute("aria-owns");
    const name =
      canRead(e) &&
      labels.every((el) => canRead(el) && !el?.hasAttribute("aria-labelledby"))
        ? norm(
            computeAccessibleName(e, {
              computedStyleSupportsPseudoElements: false,
            }),
          )
        : norm(e.getAttribute("aria-label"));
    const aria = [
      "role",
      "aria-label",
      "aria-roledescription",
      "aria-level",
      "aria-posinset",
    ]
      .map((k) => norm(e.getAttribute(k)))
      .filter(Boolean)
      .join("|");
    const result: FP = {
      tag: e.localName,
      id: stable(e.id) ? e.id : "",
      classes: [...e.classList].filter(stable).slice(0, 12).join(" "),
      css: chain.join(">").slice(0, 8192),
      path: ("/" + xpath.join("/")).slice(0, 8192),
      text,
      attr: ["aria-label", "role", "alt", "data-testid"]
        .map((k) => norm(e.getAttribute(k)))
        .concat(url)
        .filter(Boolean)
        .join("|"),
      near:
        visible(e.previousElementSibling).slice(-64) +
        " " +
        visible(e.nextElementSibling).slice(0, 64),
      parent: e.parentElement?.localName || "",
      x: r.left + scrollX,
      y: r.top + scrollY,
      geometry: {
        width: r.width,
        height: r.height,
        position: ordinal(e) / (e.parentElement?.childElementCount || 1),
      },
      heading: heading(e),
      ancestry: parents.join(">"),
      name,
      aria,
      identity: identity(e),
      resource: url,
    };
    descriptions.set(e, result);
    return result;
  }
  function candidates(tag: string) {
    if (!byTag.has(tag))
      byTag.set(
        tag,
        Array.from(document.getElementsByTagName(tag)).filter(eligible),
      );
    return byTag.get(tag)!;
  }
  return { eligible, describe, candidates, visible };
}
export const print = (e: Element) => snapshot().describe(e);

export function similarity(a: string, b: string) {
  if (!a || !b) return 0;
  const words = new Set(a.toLowerCase().split(" ")),
    other = new Set(b.toLowerCase().split(" "));
  return (
    [...words].filter((w) => other.has(w)).length /
    Math.max(words.size, other.size)
  );
}
export function conflicts(a: FP, b: FP) {
  return !!(
    (a.identity &&
      b.identity &&
      a.identity.split("=")[0] === b.identity.split("=")[0] &&
      a.identity !== b.identity) ||
    (a.resource && b.resource && a.resource !== b.resource)
  );
}
export function score(a: FP, b: FP) {
  if (a.tag !== b.tag || conflicts(a, b)) return 0;
  const same = (k: keyof FP) => !!a[k] && a[k] === b[k];
  const sim = similarity(a.text, b.text);
  // Recycled IDs and selectors cannot override contradictory content.
  if (a.text && sim < 0.48) return 0;
  if (
    !a.text &&
    !same("id") &&
    !same("identity") &&
    !same("name") &&
    !same("resource") &&
    !same("attr")
  )
    return 0;
  const shape =
    a.geometry &&
    b.geometry &&
    Math.abs(a.geometry.position - b.geometry.position) < 0.1 &&
    Math.abs(a.geometry.width - b.geometry.width) < 24 &&
    Math.abs(a.geometry.height - b.geometry.height) < 12;
  return (
    sim * 0.66 +
    (same("id") ? 0.5 : 0) +
    (same("attr") ? 0.61 : 0) +
    (same("identity") ? 0.62 : 0) +
    (same("name") ? 0.23 : 0) +
    (same("aria") ? 0.06 : 0) +
    (same("heading") ? 0.21 : 0) +
    (same("ancestry") ? 0.07 : 0) +
    (same("parent") ? 0.05 : 0) +
    (same("classes") ? 0.06 : 0) +
    (a.near.trim() && same("near") ? 0.05 : 0) +
    (same("css") ? 0.03 : 0) +
    (shape ? 0.02 : 0) +
    (Math.hypot(a.x - b.x, a.y - b.y) < 30 ? 0.02 : 0)
  );
}

// Quotes depend on document text. For element-only notes ignore unrelated attribute
// churn while still following target ancestors, siblings, headings and label sources.
export function mutationFilter(notes: Note[]) {
  const tags = new Set(
    notes
      .map((n) => n.anchor?.tag)
      .filter((tag): tag is string => !!tag && /^[a-z][a-z0-9-]*$/.test(tag)),
  );
  const text = notes.some((n) => n.quote);
  const targets = [...tags].join(",");
  const relevant = targets + "," + headings;
  return (r: MutationRecord) => {
    const el = r.target instanceof Element ? r.target : r.target.parentElement;
    if (!el) return true;
    if (r.type !== "attributes") return !el.closest(unsafe);
    if (text || !targets || r.attributeName === "id") return true;
    if (el.closest(relevant) || el.querySelector(relevant)) return true;
    if (el.parentElement?.querySelector(":scope > :is(" + targets + ")"))
      return true;
    return !!(
      el.closest("[id]") && document.querySelector("[aria-labelledby]")
    );
  };
}
