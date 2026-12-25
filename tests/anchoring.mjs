import { build } from "esbuild";
import assert from "node:assert/strict";
export async function checkAnchors(ctx, w, url, rpc) {
  const bundle = await build({
    entryPoints: ["tests/frameworks.mjs"],
    write: false,
    bundle: true,
    platform: "browser",
    define: {
      "process.env.NODE_ENV": '"production"',
      __VUE_OPTIONS_API__: "true",
      __VUE_PROD_DEVTOOLS__: "false",
      __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: "false",
    },
  });
  const page = await ctx.newPage();
  const card = page.locator(".float").first();
  const target = page.locator("#slot");
  const send = (action) =>
    w.evaluate(
      async ({ action, url }) => {
        const tab = (await chrome.tabs.query({ url }))[0];
        await chrome.tabs.sendMessage(tab.id, { action });
      },
      { action, url: page.url() },
    );
  const fixture = async (name) => {
    await page.goto(url + "?" + name);
    await page.locator("web-sticky").waitFor({ state: "attached" });
    await page.evaluate(() => {
      document.body.style.cssText =
        "margin:0;padding:40px;font:18px Arial;height:2000px";
      document.body.innerHTML =
        '<div id="list" style="overflow:auto;height:200px;width:300px"><div style="height:65px"></div><test-app><p id="slot" data-item-id="alpha">Open the field journal</p></test-app><div style="height:700px"></div></div>';
    });
  };
  async function attach() {
    await send("attach");
    await page.getByText(/Esc to cancel/).waitFor();
    if (page.url().endsWith("?lazy")) {
      await page.keyboard.press("ArrowDown");
      await page.getByText(/Choose p/).waitFor();
      await page.keyboard.press("Enter");
    } else await target.click({ position: { x: 8, y: 8 } });
    await card.waitFor();
    await page.locator(".warning").waitFor({ state: "detached" });
  }
  for (const framework of ["react", "vue", "angular"]) {
    await fixture(framework);
    await attach();
    await page.addScriptTag({ content: bundle.outputFiles[0].text });
    await page.waitForFunction(() => typeof window.recycle === "function");
    await page.evaluate(() => window.recycle("beta"));
    await page.locator("[data-item-id=beta]").waitFor();
    await page.getByText(/Detached · Reattach/).waitFor();
    await page.evaluate(() => window.recycle("alpha"));
    await page.locator("[data-item-id=alpha]").waitFor();
    await page.locator(".warning").waitFor({ state: "detached" });
    const top = (await card.boundingBox()).y;
    await page.evaluate(() => (document.querySelector("#list").scrollTop = 35));
    await page.waitForFunction(
      (y) =>
        Math.abs(
          document
            .querySelector("web-sticky")
            .shadowRoot.querySelector(".float")
            .getBoundingClientRect().top - y,
        ) < 2,
      top - 35,
    );
    await page.evaluate(
      () => (document.querySelector("#list").scrollTop = 300),
    );
    await card.waitFor({ state: "hidden" });
    await page.evaluate(() => (document.querySelector("#list").scrollTop = 0));
    await card.waitFor();
    await page.getByLabel("Pin", { exact: true }).click();
    await page.locator("[aria-label=Pin][aria-pressed=true]").waitFor();
    assert.ok(Math.abs((await card.boundingBox()).y - top) < 2);
    await page.getByLabel("Pin", { exact: true }).click();
    await page.locator("[aria-label=Pin][aria-pressed=false]").waitFor();
    if (framework === "react") {
      for (const level of [1.5, 1]) {
        const actual = await w.evaluate(
          async ({ url, level }) => {
            const [tab] = await chrome.tabs.query({ url });
            await chrome.tabs.setZoom(tab.id, level);
            return chrome.tabs.getZoom(tab.id);
          },
          { url: page.url(), level },
        );
        assert.ok(Math.abs(actual - level) < 0.01);
        await page.waitForFunction(
          (z) => Math.abs(devicePixelRatio - z) < 0.02,
          level,
          { timeout: 5000 },
        );
        const box = await card.boundingBox();
        assert.ok(
          box &&
            box.x >= 0 &&
            box.x + box.width <= (await page.evaluate(() => innerWidth)),
        );
      }
    }
    await page.setViewportSize({ width: 440, height: 500 });
    await page.waitForFunction(
      () =>
        document
          .querySelector("web-sticky")
          .shadowRoot.querySelector(".float")
          .getBoundingClientRect().right <= innerWidth,
    );
    await page.setViewportSize({ width: 1280, height: 800 });
    console.log(
      framework,
      "rerender, recycled slot, scroll, pin and resize passed",
    );
  }
  await fixture("lazy");
  await attach();
  await page.evaluate(() => {
    window.savedRow = document.querySelector("#slot");
    window.savedRow.remove();
  });
  await page.getByText(/Detached · Reattach/).waitFor();
  await page.evaluate(() => {
    const host = document.querySelector("test-app");
    for (let i = 0; i < 50; i++) host.append(document.createElement("p"));
    setTimeout(() => {
      const wrapper = document.createElement("section");
      window.savedRow.id = "loaded";
      window.savedRow.className = "fresh";
      wrapper.append(window.savedRow);
      host.prepend(wrapper);
    }, 350);
  });
  await page.locator("#loaded").waitFor();
  await page.locator(".warning").waitFor({ state: "detached" });
  await card.waitFor();
  assert.equal(
    (await rpc("read")).notes.find((n) => n.url === page.url()).status,
    "Recovered",
  );
  await fixture("edits");
  const original = "The dataset contains approximately 5,000 images.";
  await target.evaluate((el, value) => {
    el.textContent = value;
    const r = document.createRange();
    r.selectNodeContents(el.firstChild);
    getSelection().removeAllRanges();
    getSelection().addRange(r);
  }, original);
  await send("highlight");
  const highlighted = async (expected) =>
    page.waitForFunction((value) => {
      const ranges = [...CSS.highlights.values()].flatMap((h) => [...h]);
      return value
        ? ranges.some((r) => r.toString() === value)
        : !ranges.length;
    }, expected);
  await highlighted(original);
  const changed = original.replace("5,000", "5,200");
  await target.evaluate((el, v) => (el.textContent = v), changed);
  await highlighted(changed);
  await target.evaluate((el) => el.after(el.cloneNode(true)));
  await page.getByText(/Ambiguous · Reattach/).waitFor();
  await highlighted(null);
  const record = (await rpc("read")).notes.find((n) => n.url === page.url());
  assert.equal(record.quote.exact, original);
  await page.evaluate(() => document.querySelectorAll("#slot")[1].remove());
  await highlighted(changed);
  await page.close();
  console.log("Edited, ambiguous and restored highlight passed");
}
