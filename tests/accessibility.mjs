import assert from "node:assert/strict";
import axe from "axe-core";
export async function audit(page, label) {
  if (!(await page.evaluate(() => !!window.axe)))
    await page.evaluate(axe.source);
  const issues = await page.evaluate(async () => {
    const scope = document.querySelector("main")
      ? document
      : document.querySelector("web-sticky");
    const result = await window.axe.run(scope, {
      runOnly: {
        type: "tag",
        values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"],
      },
    });
    return result.violations.map((v) => [
      v.id,
      v.nodes.length,
      v.nodes[0].html.slice(0, 125),
      v.nodes[0].failureSummary.slice(0, 160),
    ]);
  });
  console.log("Accessibility", label, JSON.stringify(issues));
  return issues;
}
export async function checkAccess(d, p, send, ctx, base) {
  const issues = [];
  await d.bringToFront();
  const edit = d.getByLabel("Edit note", { exact: true }).first();
  await edit.waitFor();
  issues.push(...(await audit(d, "dashboard")));
  await edit.focus();
  await d.keyboard.press("Enter");
  await d.getByRole("dialog", { name: /Edit note/ }).waitFor();
  assert.ok(
    await d
      .getByLabel("Title", { exact: true })
      .evaluate((el) => el === document.activeElement),
  );
  issues.push(...(await audit(d, "editor")));
  await d.keyboard.press("Escape");
  await d.locator("dialog").waitFor({ state: "detached" });
  assert.ok(
    await edit.evaluate((el) => el === document.activeElement),
    "Dialog focus return",
  );
  await d.locator("nav").getByText("Settings", { exact: true }).click();
  await d.getByText("Export JSON").waitFor();
  issues.push(...(await audit(d, "settings")));
  await d.locator("nav").getByText("Overview", { exact: true }).click();
  await p.bringToFront();
  issues.push(...(await audit(p, "floating note")));
  await p.emulateMedia({ reducedMotion: "reduce" });
  const card = p.locator(".float").first();
  await send("jump", await card.getAttribute("id"));
  assert.equal(await card.evaluate((el) => el.getAnimations().length), 0);
  await p.emulateMedia({ reducedMotion: "no-preference" });
  const move = p.getByLabel("Move", { exact: true }).first();
  const start = await card.boundingBox();
  await move.press("ArrowLeft");
  await p.waitForFunction(
    (x) =>
      document
        .querySelector("web-sticky")
        .shadowRoot.querySelector(".float")
        .getBoundingClientRect().x === x,
    start.x - 10,
  );
  await move.press("ArrowRight");
  await p.waitForFunction(
    (x) =>
      document
        .querySelector("web-sticky")
        .shadowRoot.querySelector(".float")
        .getBoundingClientRect().x === x,
    start.x,
  );
  await p.evaluate(() =>
    document.querySelector("web-sticky").shadowRoot.activeElement?.blur(),
  );
  await send("attach");
  await p.getByText(/Esc to cancel/).waitFor();
  await p.keyboard.press("ArrowDown");
  await p.getByText(/Choose h1/).waitFor();
  await p.keyboard.press("Escape");
  await p.getByText(/Esc to cancel/).waitFor({ state: "detached" });
  for (const name of ["popup", "sidepanel", "onboarding"]) {
    const a = await ctx.newPage();
    await a.setViewportSize({ width: 350, height: 800 });
    await a.goto(base + "/" + name + ".html");
    await a.locator("main").waitFor();
    await p.bringToFront();
    await a.evaluate(() => document.fonts.ready.then(() => true));
    issues.push(...(await audit(a, name)));
    await a.close();
  }
  assert.deepEqual(issues, []);
}
