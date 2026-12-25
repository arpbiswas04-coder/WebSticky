import {
  readFileSync,
  writeFileSync,
  readdirSync,
  mkdirSync,
  mkdtempSync,
} from "node:fs";
import { resolve, dirname, join } from "node:path";
import { zipSync, unzipSync } from "fflate";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
const src = ".output/chrome-mv3",
  { version } = JSON.parse(readFileSync("package.json"));
const out = "release/v" + version;
mkdirSync(out, { recursive: true });
const files = {};
for (const item of readdirSync(src, { recursive: true, withFileTypes: true })) {
  assert.ok(!item.isSymbolicLink());
  if (!item.isFile()) continue;
  const path = join(item.parentPath, item.name);
  const key = path.slice(src.length + 1).replaceAll("\\", "/");
  assert.match(
    key,
    /^(?:[\w-]+\/)*[\w.-]+\.(?:js|html|css|png|woff2?|txt|json)$/,
  );
  const bytes = readFileSync(path);
  if (key.endsWith(".js"))
    assert.doesNotMatch(
      bytes.toString(),
      /\beval\s*\(|new Function\s*\(|sourceMappingURL=/,
    );
  if (key.endsWith(".html"))
    assert.doesNotMatch(
      bytes.toString(),
      /<script[^>]+src=["'](?:https?:|\/\/)/i,
    );
  files[key] = bytes;
}
const m = JSON.parse(files["manifest.json"]);
assert.equal(m.version, version);
assert.equal(m.manifest_version, 3);
assert.ok(
  !m.host_permissions && !m.externally_connectable && !m.key && !m.update_url,
);
assert.deepEqual(m.optional_host_permissions, ["https://*/*", "http://*/*"]);
assert.deepEqual(m.permissions.sort(), [
  "activeTab",
  "alarms",
  "contextMenus",
  "notifications",
  "scripting",
  "sidePanel",
  "storage",
]);
assert.match(
  m.content_security_policy.extension_pages,
  /script-src 'self'; object-src 'none'/,
);
for (const name of [
  m.background.service_worker,
  m.action.default_popup,
  m.side_panel.default_path,
  m.options_ui.page,
  "dashboard.html",
  "demo.html",
  "onboarding.html",
  "content-scripts/content.js",
  "NOTICES.txt",
  ...Object.values(m.icons),
])
  assert.ok(files[name], name);
const archive = zipSync(files, { level: 9, mtime: new Date(2020, 0, 1) });
const unpacked = unzipSync(archive);
const folder = join(out, "chrome-mv3");
assert.deepEqual(Object.keys(unpacked).sort(), Object.keys(files).sort());
for (const [key, value] of Object.entries(unpacked)) {
  assert.ok(Buffer.from(value).equals(files[key]));
  mkdirSync(dirname(join(folder, key)), { recursive: true });
  writeFileSync(join(folder, key), value);
}
const name = "WebSticky-v" + version + "-chrome.zip";
writeFileSync(join(out, name), archive);
const sha = createHash("sha256").update(archive).digest("hex");
writeFileSync(join(out, name + ".sha256"), sha + "  " + name + "\n");
console.log(
  name,
  archive.length,
  "bytes",
  Object.keys(files).length,
  "files",
  sha,
);
process.env.PLAYWRIGHT_BROWSERS_PATH ??= resolve(".venv/playwright");
const { chromium } = await import("playwright");
for (const entry of readdirSync(folder, {
  recursive: true,
  withFileTypes: true,
})) {
  if (entry.isDirectory()) continue;
  const path = join(entry.parentPath, entry.name);
  const key = path.slice(folder.length + 1).replaceAll("\\", "/");
  assert.ok(
    Object.hasOwn(files, key) && readFileSync(path).equals(files[key]),
    "Unexpected or stale file in unpacked release: " + key,
  );
}
const ext = resolve(folder);
const ctx = await chromium.launchPersistentContext(
  mkdtempSync(".venv/profiles/release-"),
  {
    channel: "chromium",
    headless: true,
    viewport: { width: 1280, height: 800 },
    args: ["--disable-extensions-except=" + ext, "--load-extension=" + ext],
  },
);
try {
  ctx.setDefaultTimeout(10000);
  const worker =
    ctx.serviceWorkers()[0] ?? (await ctx.waitForEvent("serviceworker"));
  const base = worker.url().split("/").slice(0, 3).join("/");
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(base + "/dashboard.html");
  await page.locator("main").waitFor();
  assert.equal(
    await page.evaluate(() => chrome.runtime.getManifest().version),
    version,
  );
  assert.deepEqual(
    await page.evaluate(
      async () => (await chrome.permissions.getAll()).origins,
    ),
    [],
  );
  await page.goto(base + "/demo.html");
  await page.locator("web-sticky").waitFor({ state: "attached" });
  await page.getByText("new", { exact: true }).click();
  await page.mouse.click(30, 300);
  await page.getByLabel("Title", { exact: true }).fill("Garden visit");
  await page.waitForFunction(() =>
    document
      .querySelector("web-sticky")
      .shadowRoot.querySelector(".saveState")
      ?.textContent.includes("Saved"),
  );
  await page.reload();
  await page.locator(".float").waitFor();
  assert.equal(
    await page.getByLabel("Title", { exact: true }).inputValue(),
    "Garden visit",
  );
  await page.goto(base + "/dashboard.html");
  await page.locator(".preview").first().waitFor();
  await page.locator("nav").getByText("Settings").click();
  await page.getByText("Export JSON").waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Verified extracted ZIP with original manifest in a clean Chromium profile",
  );
} finally {
  await ctx.close();
}
