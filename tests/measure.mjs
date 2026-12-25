import assert from "node:assert/strict";
export async function measure(d, p, rpc, saved) {
  const replace = (notes) =>
    rpc("import", { file: { version: 1, notes }, replace: true });
  await d.locator("nav").getByText("Websites", { exact: true }).click();
  await p.bringToFront();
  for (const count of [1, 10, 50]) {
    const batch = Array.from({ length: count }, (_, i) => ({
      ...saved,
      id: crypto.randomUUID(),
      title: "Bench " + i,
      x: (i % 5) * 75,
      y: 10 + i * 6,
    }));
    const start = Date.now();
    await replace(batch);
    await p.waitForFunction(
      (count) => {
        const shadow = document.querySelector("web-sticky")?.shadowRoot;
        return (
          shadow?.querySelectorAll(".float").length === count &&
          shadow.querySelectorAll(".tiptap").length === count &&
          shadow
            .querySelector("input[aria-label=Title]")
            ?.value.startsWith("Bench ")
        );
      },
      count,
      { timeout: 20000 },
    );
    console.log("Import to ready editors", count, Date.now() - start, "ms");
  }
  const many = Array.from({ length: 1000 }, (_, i) => {
    const origin = "https://test" + (i % 20) + ".example";
    return {
      ...saved,
      title: "Record " + i,
      id: crypto.randomUUID(),
      origin,
      url: origin + "/" + i,
    };
  });
  await d.bringToFront();
  await replace(many);
  await d.locator(".siteGroup").nth(19).waitFor({ timeout: 20000 });
  assert.equal((await rpc("read")).notes.length, 1000);
  const start = Date.now();
  await d.locator("nav").getByText("All notes", { exact: true }).click();
  await d.locator(".card").first().waitFor({ timeout: 20000 });
  console.log(
    "Open 1000 notes",
    Date.now() - start,
    "ms, mounted",
    await d.locator(".card").count(),
  );
  assert.equal(await d.locator(".card").count(), 60);
  await d.locator(".moreResults").press("Enter");
  await d.locator(".card").nth(119).waitFor();
  await d.waitForFunction(
    () =>
      document.activeElement ===
      document.querySelectorAll(".card .preview")[60],
  );
  const search = d.getByPlaceholder("Search your notebook");
  const t = Date.now();
  await search.fill("Record 999");
  await d.locator(".preview").filter({ hasText: "Record 999" }).waitFor();
  assert.equal(await d.locator(".card").count(), 1);
  console.log("Filter 1000 notes", Date.now() - t, "ms");
  await d.locator("nav").getByText("Websites", { exact: true }).click();
}
