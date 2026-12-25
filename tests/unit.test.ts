import { sensitivePage, webPage } from "../core/url";
import { savedHosts } from "../core/api";
import { it, expect } from "vitest";
import {
  clean,
  create,
  matches,
  backup,
  migrate,
  search,
  groupSites,
  due,
  clamp,
  schema,
} from "../core/model";
const n = create("https://example.org/a/?utm_source=x&id=2#route", "Title");
it("strips private query parameters and credentials", () =>
  expect(clean("https://u:p@x.com/a/?token=1")).toBe("https://x.com/a"));
it("matches only the intended content", () => {
  expect(matches(n, "https://example.org/a?id=2#route")).toBe(true);
  expect(matches(n, "https://example.org/a?id=3#route")).toBe(false);
  expect(matches(n, "https://example.org/a?id=2#other")).toBe(false);
});
it("rejects executable links", () =>
  expect(() => schema.parse({ ...n, url: "javascript:alert(1)" })).toThrow());
it("migrates legacy notes", () =>
  expect(migrate({ ...n, version: 0, collection: undefined }).collection).toBe(
    "",
  ));
it("rejects duplicate IDs", () =>
  expect(() => backup({ version: 1, notes: [n, n] })).toThrow());
it("searches tags", () =>
  expect(search({ ...n, tags: ["Green"] }, "GREEN")).toBe(true));
it("clamps position", () => expect(clamp(700, 300)).toBe(300));
it("suppresses completed reminders", () => {
  const r = { ...n, alarm: { kind: "time" as const, at: 100, done: false } };
  expect(due(r, "time", 101)).toBe(true);
  expect(due({ ...r, alarm: { ...r.alarm, done: true } }, "time", 102)).toBe(
    false,
  );
});
it("round trips 1000 records", () => {
  const notes = Array.from({ length: 1000 }, (_, i) =>
    create("https://site" + (i % 25) + ".org/" + i, "Page"),
  );
  expect(backup(JSON.parse(JSON.stringify({ version: 1, notes })))).toEqual(
    notes,
  );
});

it("restores only exact HTTP and HTTPS site grants", () => {
  const site = "https://example.org/*";
  expect(
    savedHosts([
      site,
      site,
      17,
      null,
      "https://*/*",
      "file:///*",
      "https://*.example.org/*",
      "bad",
    ]),
  ).toEqual([site]);
  expect(savedHosts({})).toEqual([]);
});
it("rejects invalid saved appearance fields", () => {
  for (const patch of [
    { face: "Unknown" },
    { size: 3 },
    { sheet: "Invalid" },
    { color: 9 },
    { unmarked: "no" },
  ]) {
    expect(() => migrate({ ...n, ...patch })).toThrow();
  }
});

it("searches normalized terms across fields and decoded paths", () => {
  const note = {
    ...n,
    title: "Café",
    tags: ["Ideas"],
    url: "https://example.org/blue%20sky",
  };
  expect(search(note, "  SKY   #ideas cafe ")).toBe(true);
  expect(search(note, "sky green")).toBe(false);
});
it("groups active page and site notes by exact origin", () => {
  const other = create("https://news.example.org/", "News");
  const groups = groupSites([
    n,
    other,
    { ...n, scope: "site" },
    { ...n, scope: "global" },
    { ...n, trash: 1 },
    { ...n, archive: 1 },
  ]);
  expect(groups.map(([key, items]) => [key, items.length])).toEqual([
    [n.origin, 2],
    [other.origin, 1],
  ]);
});

it("retains author and resource parameters without credentials or tracking", () => {
  expect(
    clean("https://example.org/a/?author=A&msclkid=1&id=42&api_key=q"),
  ).toBe("https://example.org/a?author=A&id=42");
});
it("pauses on sensitive paths and credential-bearing routes", () => {
  for (const path of [
    "/login",
    "/checkout/step",
    "/oauth2/return",
    "/foo?token=a",
    "/#access%5Ftoken=1",
    "/a?apiKey=1",
  ]) {
    const url = "https://example.org" + path;
    expect(sensitivePage(url)).toBe(true);
    expect(matches({ ...n, scope: "site" }, url)).toBe(false);
  }
});
it("restricts unsupported viewer, extension and store pages", () => {
  for (const url of [
    "chrome://settings",
    "chrome-extension://id/options.html",
    "https://chromewebstore.google.com/detail/example",
    "https://example.org/doc.PDF#page=2",
  ])
    expect(webPage(url)).toBe(false);
});
