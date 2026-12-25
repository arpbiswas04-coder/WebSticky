// @vitest-environment jsdom
import { it, expect, beforeEach } from "vitest";
import { print, resolve, indexText, score } from "../core/anchor";
import { create } from "../core/model";
import { safe } from "../core/Editor";
beforeEach(() => {
  document.body.innerHTML =
    '<article><p id="target">Blue green white pink orange violet</p></article>';
});
function original() {
  return {
    ...create("https://x.com", "x"),
    anchor: print(document.querySelector("p")!),
  };
}
it.each([
  "<section><p>Blue green white pink orange violet</p></section>",
  '<article><p>New</p><p id="changed">Blue green white pink orange violet</p></article>',
  '<p id="target">Blue green white pink orange red</p>',
])("recovers after %s", (html) => {
  const n = original();
  document.body.innerHTML = html;
  expect(resolve(n).target?.textContent).toContain("Blue");
});
it("rejects reused IDs with contradictory text", () => {
  const n = original();
  document.querySelector("p")!.textContent = "Another product";
  expect(resolve(n).status).toBe("Detached");
});
it("ranks and detects ties", () => {
  const n = original();
  document.body.innerHTML = "<p>Blue green white pink orange violet</p>".repeat(
    2,
  );
  expect(score(n.anchor, n.anchor)).toBeGreaterThan(1);
  expect(resolve(n).status).toBe("Ambiguous");
});
it("recovers after asynchronous insertion", async () => {
  const n = original(),
    html = document.body.innerHTML;
  document.body.innerHTML = "";
  expect(resolve(n).status).toBe("Detached");
  await Promise.resolve();
  document.body.innerHTML = html;
  expect(resolve(n).status).toBe("Attached");
});
it("restores multi-node text after insertion", () => {
  document.body.innerHTML = "<p>one <b>two</b> three</p>";
  const index = indexText(),
    quote = index.capture(index.range(1, 6));
  expect(quote?.exact).toBe("ne two");
  const n = { ...original(), quote };
  document.body.prepend("intro");
  expect(resolve(n).range?.toString()).toBe("ne two");
  document.body.innerHTML = "";
  expect(resolve(n).status).toBe("Detached");
});
it("sanitizes pasted content", () =>
  expect(
    safe('<img onerror=alert(1)><a href="javascript:alert(2)">go</a>'),
  ).toBe("<a>go</a>"));

it("keeps only checkbox controls and credential-free web links", () => {
  const clean = safe(
    '<input type="password"><input type="checkbox" checked><a href="https://user:pass@site.test/">private</a><a href="https://site.test/?token=x">token</a><a href="https://site.test/docs">docs</a>',
  );
  expect(clean).toContain("checkbox");
  expect(clean).toContain("https://site.test/docs");
  expect(clean).not.toMatch(/password|user:pass|token=x/);
});
