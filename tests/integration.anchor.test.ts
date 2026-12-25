import { mutationFilter } from "../core/fingerprint";
// @vitest-environment jsdom
import { it, expect } from "vitest";
import { print, indexText, resolve, snapshot } from "../core/anchor";
import { create, migrate, backup } from "../core/model";
import { offsets, position } from "../core/position";
const base = create("https://example.org/article", "article");
function note(html: string, selector = "p") {
  document.body.innerHTML = html;
  return { ...base, anchor: print(document.querySelector(selector)!) };
}
function quote(html: string, phrase: string) {
  const n = note(html),
    index = indexText();
  const q = index.capture(
    index.range(index.text.indexOf(phrase), phrase.length),
  );
  if (!q) throw Error("fixture capture failed");
  return { ...n, quote: q };
}
it("keeps legacy backups readable and validates new fields", () => {
  const n = note("<p>Example</p>");
  const old = {
    ...n,
    anchor: {
      ...n.anchor,
      geometry: undefined,
      identity: undefined,
      name: undefined,
      heading: undefined,
      ancestry: undefined,
      resource: undefined,
      aria: undefined,
    },
  };
  expect(resolve(backup({ version: 1, notes: [old] })[0]!).status).toBe(
    "Attached",
  );
  expect(() =>
    migrate({
      ...n,
      anchor: { ...n.anchor, geometry: { width: -1, height: 8, position: 0 } },
    }),
  ).toThrow();
});
it("records the accessible name, heading, geometry, ancestry and row key", () => {
  const n = note(
    '<h2>Results</h2><div data-item-id="row-15"><span id="label">Compare</span><button aria-labelledby="label" aria-roledescription="action"></button></div>',
    "button",
  );
  expect(n.anchor).toMatchObject({
    name: "Compare",
    heading: "Results",
    identity: "data-item-id=row-15",
    geometry: { position: 0.5 },
  });
  expect(n.anchor.aria).toContain("action");
  expect(n.anchor.ancestry).toContain("div");
});
it("excludes hidden text, credentials and form values", () => {
  const n = note(
    '<p>Public<span hidden>secret</span><input value="password"><i aria-hidden="true">private</i></p><form>credit card</form><div style="display:none">hidden</div><div style="opacity:0">transparent</div>',
  );
  expect(indexText().text).toBe("Public");
  expect(n.anchor.text).toBe("Public");
  expect(JSON.stringify(n.anchor)).not.toMatch(/secret|password|private/);
  const link = note(
    '<a href="https://user:pass@example.org/path?token=private#hidden">Docs</a>',
    "a",
  );
  expect(link.anchor.resource).toBe("https://example.org/path");
  expect(JSON.stringify(link.anchor)).not.toMatch(/user:pass|private/);
});
it("uses headings to recover repeated content after section reorder", () => {
  const n = note(
    "<h2>North</h2><p>Book seats</p><h2>South</h2><p>Book seats</p>",
  );
  document.body.innerHTML =
    "<h2>South</h2><p>Book seats</p><h2>North</h2><p>Book seats</p>";
  expect(resolve(n).target).toBe(document.querySelectorAll("p")[1]);
});
it("rejects a recycled list slot until the original item returns", () => {
  const n = note('<div data-id="42"><p id="slot">Read more</p></div>');
  document.querySelector("div")!.dataset.id = "43";
  expect(resolve(n).status).toBe("Detached");
  document.body.insertAdjacentHTML(
    "beforeend",
    '<aside data-id="42"><p class="new">Read more</p></aside>',
  );
  expect(resolve(n).target).toBe(document.querySelector("aside p"));
});
it("ignores hidden duplicates and rechecks visibility on the next scan", () => {
  const n = note("<p>Same</p><p hidden>Same</p>");
  const scan = snapshot();
  expect(resolve(n, undefined, 0.66, scan).target).toBe(
    document.querySelector("p"),
  );
  document.querySelectorAll("p")[1]!.hidden = false;
  expect(resolve(n).status).toBe("Ambiguous");
});
const phrase = "The dataset contains approximately 5,000 images.";
it.each(["5,200", "51,000", "500"])(
  "recovers a small edit (%s) across nested markup without rewriting the quote",
  (value) => {
    const n = quote("<p>" + phrase + "</p>", phrase);
    document.body.innerHTML =
      "<section><p>The dataset contains <b>approximately</b> " +
      value +
      " images.</p></section>";
    const hit = resolve(n);
    expect(hit.status).toBe("Recovered");
    expect(hit.range?.toString()).toBe(phrase.replace("5,000", value));
    expect(n.quote.exact).toBe(phrase);
  },
);
it("does not guess between identical or near-identical quotes", () => {
  const n = quote("<p>" + phrase + "</p>", phrase);
  for (const v of [phrase, phrase.replace("5,000", "5,200")]) {
    document.body.innerHTML = ("<p>" + v + "</p>").repeat(2);
    expect(resolve(n)).toEqual({ status: "Ambiguous" });
  }
});
it("uses neighboring text when a quote moves to a new section", () => {
  const n = quote("<p>Intro selected words today</p>", "selected words");
  document.body.innerHTML =
    "<p>Other selected words here</p><section>Intro <b>selected words</b> today</section>";
  expect(resolve(n).target).toBe(document.querySelector("b"));
});
it("rejects unrelated rewrites and short fuzzy matches", () => {
  for (const original of [phrase, "Done"]) {
    const n = quote("<p>" + original + "</p>", original);
    document.body.innerHTML =
      "<p>" +
      (original === "Done"
        ? "Gone"
        : "The dataset was removed and is no longer online.") +
      "</p>";
    expect(resolve(n).status).toBe("Detached");
  }
});
it("respects stricter confidence thresholds after class and container changes", () => {
  const n = note('<p class="initial">Same content</p>');
  document.body.innerHTML =
    "<section><p class='changed'>Same content</p></section>";
  expect(resolve(n).status).toBe("Recovered");
  expect(resolve(n, undefined, 0.85).status).toBe("Detached");
});
it("flips near the right edge and keeps drag and pin offsets reversible", () => {
  const b = new DOMRect(innerWidth - 40, 40, 40, 20);
  const n = { ...note("<p>Target</p>"), x: 8, y: 6 };
  const pos = position(n, b, 260, 185);
  expect(pos.left + 260).toBeLessThan(b.left);
  for (const pin of [true, false]) {
    const next = { ...n, pin, ...offsets(pin, b, pos.left, pos.top) };
    expect(position(next, b, 260, 185)).toEqual(pos);
  }
});

it("prefers a row identity over a shared button test id", () => {
  const n = note(
    '<section data-id="first"><button data-testid="open">Open</button></section>',
    "button",
  );
  document.querySelector("section")!.dataset.id = "second";
  expect(resolve(n).status).toBe("Detached");
});
it("ignores unrelated animation attributes but watches anchor ancestors and competing targets", () => {
  const n = note("<section><p>Read</p></section><aside><i></i></aside>");
  const relevant = mutationFilter([n]);
  const change = (selector: string) => {
    const observer = new MutationObserver(() => {});
    const el = document.querySelector(selector)!;
    observer.observe(el, { attributes: true });
    el.classList.add("updated");
    const [record] = observer.takeRecords();
    observer.disconnect();
    return record!;
  };
  expect(relevant(change("i"))).toBe(false);
  expect(relevant(change("section"))).toBe(true);
  document.querySelector("aside")!.innerHTML = "<p hidden>Read</p>";
  expect(relevant(change("aside p"))).toBe(true);
});
