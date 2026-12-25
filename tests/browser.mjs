import { checkAccess } from "./accessibility.mjs";
import { measure } from "./measure.mjs";
import { checkReminders, until } from "./reminders.mjs";
import { checkStorage } from "./storage.mjs";
import { checkAnchors } from "./anchoring.mjs";
process.env.PLAYWRIGHT_BROWSERS_PATH ??= resolve(".venv/playwright");
const { chromium } = await import("playwright");
import { createServer } from "node:http";
import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  cpSync,
} from "node:fs";

import { join, resolve } from "node:path";
import assert from "node:assert/strict";
mkdirSync(".venv/profiles", { recursive: true });
const dir = mkdtempSync(join(".venv/profiles", "sticky-")),
  ext = resolve(dir, "ext");
cpSync(resolve(".output/chrome-mv3"), ext, { recursive: true });
const file = join(ext, "manifest.json"),
  manifest = JSON.parse(readFileSync(file));
assert(!manifest.host_permissions?.length);
manifest.host_permissions = ["http://127.0.0.1/*"];
writeFileSync(file, JSON.stringify(manifest));
mkdirSync("screenshots", { recursive: true });
const server = createServer((req, res) => {
  res.setHeader("Content-Type", "text/html");
  res.end(
    '<body style="padding:100px;font:22px Georgia;background:#faf6ef;height:2000px"><h1>Field journal</h1><p>Autumn in the hills</p><button onclick="this.textContent=123">Explore</button></body>',
  );
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const url = "http://127.0.0.1:" + server.address().port + "/";
let ctx, w, base, p, d;
const errors = [];
async function launch() {
  ctx = await chromium.launchPersistentContext(join(dir, "profile"), {
    channel: "chromium",
    headless: true,
    viewport: { width: 1280, height: 800 },
    args: ["--disable-extensions-except=" + ext, "--load-extension=" + ext],
  });
  ctx.setDefaultTimeout(5500);
  ctx.on("page", (a) =>
    a.on("pageerror", (e) => {
      console.log(e);
      errors.push(e.message);
    }),
  );
  w = ctx.serviceWorkers()[0] || (await ctx.waitForEvent("serviceworker"));
  base = w.url().split("/").slice(0, 3).join("/");
  d = await ctx.newPage();
  await d.goto(base + "/dashboard.html");
  await d.locator("article").waitFor();
}
async function open() {
  p = await ctx.newPage();
  await p.goto(url);
  await p.locator("web-sticky").waitFor({ state: "attached" });
  await p.waitForTimeout(300);
}
const send = async (action, id) =>
  w.evaluate(
    async ({ action, id, url }) =>
      chrome.tabs.sendMessage((await chrome.tabs.query({ url }))[0].id, {
        action,
        id,
      }),
    { action, id, url },
  );
const shot = async (page, name) =>
  page.screenshot({ path: "screenshots/" + name + ".png" });
const rpc = async (op, data) => {
  const res = await d.evaluate(
    ([op, data]) => chrome.runtime.sendMessage({ op, data }),
    [op, data],
  );
  assert(!res.error, res.error);
  return res;
};
const wait = () => p.waitForTimeout(600);
const title = () => p.getByLabel("Title", { exact: true }).first();
async function drag(name, x, y) {
  const b = await p.getByLabel(name, { exact: true }).first().boundingBox();
  await p.mouse.move(b.x + 5, b.y + 5);
  await p.mouse.down();
  await p.mouse.move(b.x + x + 5, b.y + y + 5, { steps: 5 });
  await p.mouse.up();
  await wait();
}
try {
  await launch();
  await shot(d, "empty");
  const denied = await d.evaluate(
    async (url) =>
      chrome.runtime.sendMessage({
        op: "requestSite",
        data: { url, tabId: 1, windowId: 1 },
      }),
    url,
  );
  assert.match(denied.error, /Restricted/);
  // Exercise the actual popup click with the fixture's existing loopback grant.
  {
    const target = await ctx.newPage();
    await target.goto(url);
    const popup = await ctx.newPage();
    await target.bringToFront();
    await popup.goto(base + "/popup.html");
    await popup.getByText("Enable on this site").click();
    await popup.getByText("Website enabled").waitFor();
    await popup.reload();
    await popup.getByText("Website enabled").waitFor();
    await popup.close();
    await target.close();
  }
  await open();
  await send("new");
  await p.mouse.click(490, 120);
  await title().fill("Mountain trail");
  await p.locator(".tiptap").fill("Follow the yellow signs");
  await wait();
  await p.getByLabel("Format text").click();
  await p.getByLabel("Bold", { exact: true }).click();
  await p.locator('.tools [aria-label="Bold"][aria-pressed=true]').waitFor();
  await p.getByLabel("Bold", { exact: true }).click();
  await shot(p, "formatting");
  await p.locator(".tiptap").press("Control+a");
  await p.getByLabel("Link", { exact: true }).click();
  await p.getByLabel("Link URL").fill("https://example.com/trail");
  await p.getByLabel("Link URL").press("Enter");
  await p.locator('.tiptap a[href="https://example.com/trail"]').waitFor();
  await p.getByLabel("Toggle checklist").click();
  await p.locator(".tiptap input[type=checkbox]").waitFor();
  await p.getByLabel("Toggle checklist").click();
  await p
    .locator(".tiptap input[type=checkbox]")
    .waitFor({ state: "detached" });
  await wait();
  await p.getByLabel("Note style").click();
  await p.getByLabel("Mint", { exact: true }).click();
  await p.getByRole("button", { name: "Serif", exact: true }).click();
  await p.getByRole("button", { name: "Large", exact: true }).click();
  await p.getByRole("button", { name: "Ruled", exact: true }).click();
  await wait();
  await shot(p, "customize");
  assert.ok(
    await p
      .locator(".styles")
      .evaluate((el) => el.scrollHeight <= el.clientHeight),
    "Style controls clipped",
  );
  await p.getByText("Back to writing").click();
  await drag("Resize", -44, -61);
  await wait();
  await p.getByLabel("Format text").click();
  assert.ok(
    await p
      .locator(".tools")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  );
  await shot(p, "compact");
  await p.getByLabel("Note style").click();
  assert.ok(
    await p
      .locator(".styles")
      .evaluate(
        (el) =>
          el.scrollHeight <= el.clientHeight &&
          el.scrollWidth <= el.clientWidth,
      ),
  );
  await p.getByText("Back to writing").click();
  await drag("Resize", 44, 61);
  await wait();
  await drag("Move", 65, 42);
  await drag("Resize", 60, 42);
  await shot(p, "floating");
  const saved = (await rpc("read")).notes[0];
  assert.equal(saved.color, 1);
  assert.deepEqual(
    [saved.face, saved.size, saved.sheet],
    ["Serif", "Large", "Ruled"],
  );
  assert.equal(saved.x, 555);
  assert.equal(saved.width, 364);
  assert.match(saved.plain, /yellow/);
  await p.reload();
  await title().waitFor();
  await p
    .locator('.paper[data-sheet="Ruled"][data-size="Large"][data-face="Serif"]')
    .waitFor();
  assert.equal(await title().inputValue(), saved.title);
  await p.close();
  await open();
  assert.equal(await title().inputValue(), saved.title);
  const future = Date.now() + 3600000;
  await rpc("save", {
    id: saved.id,
    patch: { alarm: { kind: "time", at: future, done: false } },
  });
  await until(
    d,
    async (key) => !!(await chrome.alarms.get(key)),
    "n:" + saved.id,
  );
  await w.evaluate((key) => chrome.alarms.clear(key), "n:" + saved.id);
  await ctx.close();
  await launch();
  await until(
    d,
    async (key) => !!(await chrome.alarms.get(key)),
    "n:" + saved.id,
  );
  assert.equal((await rpc("read")).notes[0].alarm.at, future);
  await rpc("save", { id: saved.id, patch: { alarm: null } });
  assert.ok(
    (await w.evaluate(() => chrome.scripting.getRegisteredContentScripts()))
      .length,
  );
  await open();
  assert.equal(await title().inputValue(), saved.title);
  console.log("Persistence OK");
  const second = await ctx.newPage();
  await second.goto(url);
  await second.locator(".float").waitFor();
  await rpc("save", { id: saved.id, patch: { title: "Two tabs" } });
  await second.locator('input[aria-label="Title"]').evaluate((el) => el.blur());
  await second.waitForFunction(
    () =>
      document
        .querySelector("web-sticky")
        ?.shadowRoot.querySelector('input[aria-label="Title"]')?.value ===
      "Two tabs",
  );
  await rpc("save", { id: saved.id, patch: { title: saved.title } });
  await rpc("save", { id: saved.id, patch: { scope: "site" } });
  await second.goto(url + "article");
  await second.locator(".float").waitFor();
  await second.goto(url + "checkout");
  await second.locator("web-sticky").waitFor({ state: "attached" });
  await second.waitForLoadState("load");
  await second.waitForTimeout(350);
  assert.equal(await second.locator(".float").count(), 0);
  await second.close();
  await rpc("save", { id: saved.id, patch: { scope: "page" } });
  const hosts = await w.evaluate(async () => {
    const { hosts } = await chrome.storage.local.get("hosts");
    await chrome.storage.local.set({ hosts: [] });
    return hosts;
  });
  await send("refresh");
  await p.locator(".float").waitFor({ state: "detached" });
  await w.evaluate((hosts) => chrome.storage.local.set({ hosts }), hosts);
  await send("refresh");
  await title().waitFor();
  console.log("Multi-tab sync and withdrawal of site authorization passed");

  await checkAccess(d, p, send, ctx, base);
  await send("attach");
  await p
    .locator("p")
    .first()
    .hover({ position: { x: 18, y: 10 } });
  await shot(p, "picker");
  await p
    .locator("p")
    .first()
    .click({ position: { x: 18, y: 10 } });
  await wait();
  await p.evaluate(() =>
    document.body.prepend(document.createElement("section")),
  );
  await wait();
  const linked = async () => (await rpc("read")).notes.find((n) => n.anchor);
  assert.equal((await linked()).status, "Attached");
  await p.evaluate(() => document.querySelector("p").remove());
  await p.waitForTimeout(1900);
  assert.equal((await linked()).status, "Detached");
  await shot(p, "detached");
  await p.getByText(/Detached · Reattach/).click();
  await p.locator("button").first().click();
  await wait();
  assert.equal((await linked()).anchor.tag, "button");
  await p.locator("h1").dblclick({ position: { x: 22, y: 23 } });
  await p.getByText("Highlight", { exact: true }).waitFor();
  const toolbar = p.locator(".selectionBar");
  const selectedText = await p.evaluate(() => getSelection().toString());
  await toolbar.getByLabel("Lavender", { exact: true }).click();
  assert.equal(await p.evaluate(() => getSelection().toString()), selectedText);
  await toolbar.locator('[aria-label="Lavender"][aria-pressed=true]').waitFor();
  await shot(p, "toolbar");
  await p.setViewportSize({ width: 360, height: 640 });
  await wait();
  assert.ok(
    await toolbar.evaluate((el) => {
      const box = el.getBoundingClientRect();
      return (
        box.left >= 0 &&
        box.right <= innerWidth &&
        el.scrollWidth <= el.clientWidth
      );
    }),
  );
  await shot(p, "toolbar-narrow");
  await p.keyboard.press("Alt+F10");
  assert.ok(
    await toolbar.evaluate((el) => el.contains(el.getRootNode().activeElement)),
  );
  await p.keyboard.press("Escape");
  await toolbar.waitFor({ state: "detached" });
  await p.setViewportSize({ width: 1280, height: 800 });
  await p.locator("h1").dblclick({ position: { x: 22, y: 23 } });
  await toolbar.getByLabel("Lavender", { exact: true }).click();
  await p.getByText("Highlight", { exact: true }).click();
  await wait();
  assert.equal((await rpc("read")).notes.find((n) => n.quote).color, 4);
  await p.reload();
  await wait();

  await shot(p, "highlight");
  const original = (await rpc("read")).notes.find((n) => n.quote);
  const mark = () => p.locator("h1").click({ position: { x: 22, y: 23 } });
  await mark();
  await toolbar.getByLabel("Coral", { exact: true }).click();
  await toolbar.locator('[aria-label="Coral"][aria-pressed=true]').waitFor();
  await shot(p, "edit-highlight");
  await toolbar.getByLabel("Remove highlight").click();
  await wait();
  assert.ok((await rpc("read")).notes.find((n) => n.id === original.id).trash);
  await rpc("save", { id: original.id, patch: { trash: 0 } });
  await wait();
  assert(
    await w.evaluate(
      async (url) =>
        (
          await chrome.scripting.executeScript({
            target: { tabId: (await chrome.tabs.query({ url }))[0].id },
            func: () => CSS.highlights.size,
          })
        )[0].result > 0,
      url,
    ),
  );
  await mark();
  await toolbar.getByText("Add note").click();
  const attached = p.locator('section[id="' + original.id + '"] .tiptap');
  await attached.fill("Keep this note");
  await wait();
  await mark();
  await toolbar.getByText("Open note").waitFor();
  await toolbar.getByLabel("Remove highlight").click();
  await wait();
  const kept = (await rpc("read")).notes.find((n) => n.id === original.id);
  assert.equal(kept.plain, "Keep this note");
  assert.equal(kept.unmarked, true);
  assert.equal(kept.color, 5);
  await rpc("save", {
    id: original.id,
    patch: { highlight: true, unmarked: false, plain: "", html: "" },
  });
  await wait();
  await p.evaluate(() => history.pushState({}, "", "/other"));
  await wait();
  assert.equal(await p.locator(".float").count(), 0);
  await p.goBack();
  await wait();
  await d.bringToFront();
  for (const n of (await rpc("read")).notes) {
    if (n.anchor)
      await rpc("save", { id: n.id, patch: { color: n.quote ? 5 : 7 } });
  }
  await wait();
  await d.evaluate(() => document.fonts.ready.then(() => true));
  await shot(d, "dashboard");
  const papers = () =>
    d
      .locator(".card")
      .evaluateAll((cards) =>
        cards.map((c) => getComputedStyle(c).backgroundColor).sort(),
      );
  const lightPapers = await papers();
  assert.ok(
    await d
      .locator(".card")
      .first()
      .evaluate(
        (el) => getComputedStyle(el).backgroundColor !== "rgba(0, 0, 0, 0)",
      ),
    "Missing card background",
  );
  await rpc("settings", { theme: "dark" });
  await wait();
  await shot(d, "dashboard-dark");
  await d.locator(".card").first().hover();
  await d.getByLabel("Select note").first().check();
  assert.equal(await d.locator(".bulk button").count(), 4);
  await shot(d, "bulk-actions");
  await d.getByText("Clear selection").click();
  await d.locator("nav").getByText("Websites", { exact: true }).click();
  await d.locator(".siteGroup").first().click();
  await shot(d, "site-actions");
  for (const button of [
    d.getByLabel("Open latest note on website"),
    d.locator(".siteJump").first(),
  ]) {
    const expected = (await button.getAttribute("title")).split(" · ").at(-1);
    const page = ctx.waitForEvent("page");
    await button.click();
    const opened = await page;
    await opened.waitForURL(expected);
    await opened.close();
  }
  await d.getByLabel("Back to websites").click();
  await d.locator(".siteGroup").first().waitFor();
  await d.locator("nav").getByText("Overview", { exact: true }).click();
  await d.locator(".card").first().waitFor();
  assert.deepEqual(await papers(), lightPapers);
  await d.getByLabel("Switch view").click();
  await d.getByLabel("Filters", { exact: true }).click();
  await d.getByLabel("color", { exact: true }).selectOption("1");
  assert.equal(await d.locator(".card").count(), 1);
  await d.locator(".results button").click();
  await d.getByLabel("Filters", { exact: true }).click();
  await shot(d, "list");
  await d.getByPlaceholder("Search your notebook").fill("yellow");
  await d.getByText("Mountain trail").click();
  await d.getByLabel("Title", { exact: true }).fill("Revised");
  await wait();
  await d.getByLabel("More", { exact: true }).click();
  await d.getByLabel("Reminder", { exact: true }).selectOption("time");
  await wait();
  await shot(d, "reminder");
  assert(await w.evaluate((id) => chrome.alarms.get("n:" + id), saved.id));
  await d.getByLabel("Close", { exact: true }).click();
  assert.equal(
    await p
      .locator('section[id="' + saved.id + '"] input[aria-label=Title]')
      .inputValue(),
    "Revised",
  );
  await d.getByLabel("Note actions").first().click();
  await d.getByRole("button", { name: "Archive", exact: true }).last().click();
  await d.locator("nav").getByText("Archive").click();
  await d.getByLabel("Note actions").first().click();
  await d.getByText("Restore").click();
  await wait();
  const patch = (patch) => rpc("save", { id: saved.id, patch });
  await patch({ trash: Date.now() });
  await d.locator("nav").getByText("Trash").click();
  await d.getByLabel("Note actions").first().click();
  await d.getByText("Restore").click();
  await wait();
  const notes = (await rpc("read")).notes;
  assert.equal(notes.find((n) => n.id === saved.id).trash, 0);
  await rpc("import", { replace: false, file: { version: 1, notes } });
  assert.equal((await rpc("read")).notes.length, notes.length);
  for (const setting of [
    { private: true },
    { excluded: [new URL(url).origin], private: false },
  ]) {
    await rpc("settings", setting);
    await wait();
    assert.equal(await p.locator(".float").count(), 0);
  }
  await rpc("settings", { excluded: [], theme: "dark" });
  await wait();
  await d.getByText("Settings", { exact: true }).click();
  await shot(d, "settings");
  const downloading = d.waitForEvent("download");
  await d.getByText("Export JSON").click();
  const exported = JSON.parse(
    readFileSync(await (await downloading).path(), "utf8"),
  );
  assert.equal(exported.notes.length, 3);
  d.once("dialog", (dialog) => dialog.accept("MERGE"));
  await d.locator("input[type=file]").setInputFiles({
    name: "notes.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(exported)),
  });
  await d.getByText(/3 existing IDs skipped/).waitFor();
  await p.locator("button").first().click();
  assert.equal(await p.locator("button").first().innerText(), "123");
  for (const name of ["popup", "sidepanel", "onboarding"]) {
    const a = await ctx.newPage();
    await a.setViewportSize({
      width: name === "onboarding" ? 1280 : 350,
      height: 800,
    });
    await a.goto(base + "/" + name + ".html");
    await wait();
    await shot(a, name);
    assert.ok(
      await a.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      name + " overflow",
    );
    if (name === "onboarding") {
      await a.getByRole("button", { name: "Lavender" }).click();
      assert.equal(
        await a
          .getByRole("button", { name: "Lavender" })
          .getAttribute("aria-pressed"),
        "true",
      );
      await a.locator("summary").last().click();
      await a.setViewportSize({ width: 360, height: 780 });
      assert(
        await a.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await a.getByText("Try the practice page").click();
      await a.waitForURL(base + "/demo.html");
    } else {
      await p.bringToFront();
      await a.reload();
      await wait();
      await shot(a, name + "-site");
      if (name === "sidepanel") {
        await a.locator("nav").getByText("All", { exact: true }).click();
        await a.getByPlaceholder("Search notes").fill("Revised");
        await a.locator(".preview").first().waitFor();
        await a.locator(".preview").first().click();
        await p.waitForFunction(
          (id) =>
            document
              .querySelector("web-sticky")
              ?.shadowRoot.getElementById(id)
              ?.getAnimations().length > 0,
          saved.id,
        );
        await a.getByLabel("Edit note", { exact: true }).first().click();
        await a.getByLabel("Title", { exact: true }).waitFor();
        await a.getByLabel("Close", { exact: true }).click();
        await a.close();
      }
      if (name === "popup") {
        await a.getByText("Floating note").click();
        await p.mouse.click(950, 400);
        await wait();
        assert.equal((await rpc("read")).notes.length, 4);
      }
    }
  }
  // Check the separate popup action for annotating an existing selection.
  const popup = await ctx.newPage();
  await p.bringToFront();
  await p.locator("h1").dblclick({ position: { x: 190, y: 23 } });
  await toolbar.waitFor();
  const selected = await p.evaluate(() => getSelection().toString());
  assert.ok(selected.trim());
  await popup.goto(base + "/popup.html");
  await popup.getByText("Text note", { exact: true }).click();
  await wait();
  assert.ok(
    (await rpc("read")).notes.some(
      (n) => !n.highlight && n.quote?.exact === selected,
    ),
  );
  await checkAnchors(ctx, w, url, rpc);
  await rpc("settings", { theme: "light" });
  await d.bringToFront();
  await Promise.all([
    patch({ title: "Concurrent" }),
    patch({ tags: ["test"] }),
  ]);
  const check = (await rpc("read")).notes.find((n) => n.id === saved.id);
  assert.equal(check.title, "Concurrent");
  assert.deepEqual(check.tags, ["test"]);
  await checkReminders(d, p, rpc, send, saved);
  await checkStorage(d, rpc, saved);
  await measure(d, p, rpc, saved);
  await d.locator(".siteGroup").nth(19).waitFor();
  assert.equal(await d.locator(".siteGroup").count(), 20);
  await d.getByPlaceholder("Search your notebook").fill("test12.example");
  assert.equal(await d.locator(".siteGroup").count(), 1);
  await d.locator(".siteGroup").click();
  assert.equal(await d.locator(".card").count(), 50);
  await d.locator(".card").first().hover();
  await d.getByLabel("Select note").first().check();
  await d.locator(".bulk").waitFor();
  await d.getByPlaceholder("Search your notebook").fill("nothing-matches-this");
  assert.equal(await d.locator(".bulk").count(), 0);
  await d.getByLabel("Clear search").click();
  await d.getByLabel("Back to websites").click();
  assert.equal(await d.locator(".siteGroup").count(), 20);
  console.log(
    "Website grouping, scoped selection, panel navigation and search passed",
  );
  await ctx.close();
  manifest.host_permissions = undefined;
  writeFileSync(file, JSON.stringify(manifest));
  await launch();
  const demo = await ctx.newPage();
  await demo.goto(base + "/demo.html");
  await demo.locator("web-sticky").waitFor({ state: "attached" });
  await demo.getByText("new", { exact: true }).click();
  await demo.mouse.click(160, 300);
  await demo.locator(".float").waitFor();
  await shot(demo, "demo");
  assert.deepEqual(errors, []);
  console.log("Browser workflow passed");
} finally {
  await ctx?.close();
  server.close();
}
