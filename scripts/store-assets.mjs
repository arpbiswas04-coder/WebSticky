import { readFileSync, mkdirSync, mkdtempSync } from "node:fs";
import { resolve } from "node:path";
import assert from "node:assert/strict";
process.env.PLAYWRIGHT_BROWSERS_PATH ??= resolve(".venv/playwright");
const { chromium } = await import("playwright");
const ext = resolve(".output/chrome-mv3"),
  out = "store/images";
mkdirSync(out, { recursive: true });
mkdirSync(".venv/profiles", { recursive: true });
const ctx = await chromium.launchPersistentContext(
  mkdtempSync(".venv/profiles/store-"),
  {
    channel: "chromium",
    headless: true,
    viewport: { width: 1280, height: 800 },
    args: ["--disable-extensions-except=" + ext, "--load-extension=" + ext],
  },
);
try {
  const worker =
    ctx.serviceWorkers()[0] ?? (await ctx.waitForEvent("serviceworker"));
  const base = worker.url().split("/").slice(0, 3).join("/");
  const page = await ctx.newPage();
  const shot = async (name) => {
    await page.mouse.move(2, 795);
    await page.evaluate(() => document.fonts.ready.then(() => true));
    await page.screenshot({
      path: out + "/" + name + ".png",
      animations: "disabled",
    });
  };
  await page.goto(base + "/demo.html");
  await page.locator("web-sticky").waitFor({ state: "attached" });
  await page.getByText("new", { exact: true }).click();
  await page.mouse.click(955, 235);
  await page.getByLabel("Title", { exact: true }).fill("Garden journal");
  await page
    .locator(".tiptap")
    .fill(
      "Sketch the water lilies before lunch. Bring a pencil and a folding stool.",
    );
  await page.waitForFunction(() =>
    document
      .querySelector("web-sticky")
      .shadowRoot.querySelector(".saveState")
      ?.textContent.includes("Saved"),
  );
  const rpc = async (op, data) => {
    const res = await page.evaluate(
      ([op, data]) => chrome.runtime.sendMessage({ op, data }),
      [op, data],
    );
    assert.ok(res && !res.error, res?.error);
    return res;
  };
  const seed = (await rpc("read")).notes[0];
  assert.ok(seed.plain.includes("Sketch"));
  await page.reload();
  await page.locator(".float").waitFor();
  await shot("01-annotate");
  const examples = [
    [
      "Garden journal",
      "Sketch the water lilies before lunch. Bring a pencil and a folding stool.",
      0,
      "Weekend",
    ],
    [
      "Reading list",
      "Look up the chapter on how plants follow the sun.",
      1,
      "Books",
    ],
    [
      "Studio ideas",
      "Try warm yellow with lavender for the spring poster.",
      4,
      "Design",
    ],
    [
      "Train to the coast",
      "Check weekend departures and reserve the window seat.",
      3,
      "Travel",
    ],
    [
      "Field guide",
      "Compare the leaf shapes of red oak and white oak.",
      7,
      "Research",
    ],
    [
      "Sunday plans",
      "Meet at the east gate at nine. Pack a picnic for the lakeside.",
      2,
      "Weekend",
    ],
  ];
  const notes = examples.map(([title, plain, color, collection], i) => ({
    ...seed,
    id: crypto.randomUUID(),
    title,
    plain,
    html: "<p>" + plain + "</p>",
    color,
    collection,
    scope: "global",
    updated: Date.now() - i * 86400000,
  }));
  await rpc("import", { file: { version: 1, notes }, replace: true });
  await page.goto(base + "/dashboard.html");
  await page.locator(".card").nth(5).waitFor();
  await shot("02-library");
  await rpc("settings", { theme: "dark" });
  await page.locator("[data-theme=dark]").waitFor();
  await shot("03-dark");
  await page.goto("about:blank");
  await page.setViewportSize({ width: 440, height: 280 });
  const logo = readFileSync("logo.svg", "utf8");
  const font = readFileSync(
    "node_modules/@fontsource/poppins/files/poppins-latin-600-normal.woff2",
  ).toString("base64");
  await page.setContent(
    `<style>@font-face{font-family:P;src:url(data:font/woff2;base64,${font})}body{margin:0;display:grid;place-items:center;background:#f7f5ee;font:32px P;letter-spacing:-1.6px;height:100vh;color:#141414}div{display:flex;align-items:center;gap:10px}svg{width:43px;height:43px}main{position:relative;height:142px;width:260px;margin:0 auto 10px}i{position:absolute;top:12px;left:75px;background:#ffca73;width:110px;height:110px;border-radius:15px;box-shadow:0 6px 14px #13131319;transform:rotate(-4deg)}i:first-child{background:#a8e5c5;transform:translate(-62px,13px) rotate(-15deg)}i:nth-child(2){background:#b692f6;transform:translate(62px,13px) rotate(15deg)}i:last-child:after{content:"";position:absolute;top:29px;left:20px;background:#141414;border-radius:6px;width:70px;height:7px;box-shadow:0 20px #141414,0 40px #141414}div{justify-content:center}</style><section><main><i></i><i></i><i></i></main><div>${logo}WebSticky</div></section>`,
  );
  await shot("promo-440x280");
} finally {
  await ctx.close();
}
