import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
export async function checkStorage(d, rpc, saved) {
  const original = (await rpc("read")).notes;
  const file = { version: 1, notes: [{ ...saved, title: "Before" }] };
  await rpc("import", { file, replace: true });
  await d.locator("nav").getByText("All notes", { exact: true }).click();
  await d.getByText("Before", { exact: true }).click();
  const input = d.getByLabel("Title", { exact: true });
  await input.evaluate((el, id) => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    ).set.call(el, "My draft");
    el.dispatchEvent(new Event("input", { bubbles: true }));
    return chrome.runtime.sendMessage({
      op: "save",
      data: { id, patch: { title: "Other editor" } },
    });
  }, saved.id);
  const conflict = d.getByText("Conflict · Copy", { exact: true });
  await conflict.waitFor();
  await d.getByLabel("Close", { exact: true }).click();
  assert.ok(await input.isVisible());
  const downloading = d.waitForEvent("download");
  await d.getByLabel("Export draft", { exact: true }).click();
  const draft = JSON.parse(
    readFileSync(await (await downloading).path(), "utf8"),
  );
  assert.equal(draft.notes[0].title, "My draft");
  assert.notEqual(draft.notes[0].id, saved.id);
  await rpc("import", { file: draft, replace: false });
  assert.equal((await rpc("read")).notes.length, 2);

  d.once("dialog", (dialog) => dialog.accept());
  await conflict.click();
  await d.locator("dialog").waitFor({ state: "detached" });
  assert.deepEqual((await rpc("read")).notes.map((n) => n.title).sort(), [
    "Copy · My draft",
    "My draft",
    "Other editor",
  ]);
  await d.locator("nav").getByText("Settings", { exact: true }).click();
  await d.evaluate(() =>
    chrome.storage.local.set({ "n:malformed": { title: "broken" } }),
  );
  await d.getByText("Export unreadable records").waitFor();
  await d.evaluate(() => chrome.storage.local.remove("n:malformed"));
  d.once("dialog", (dialog) => dialog.accept());
  await d.getByText("Restore previous notes", { exact: true }).click();
  await d.getByText("Previous notes restored.").waitFor();
  assert.deepEqual(
    (await rpc("read")).notes.map((n) => n.id).sort(),
    original.map((n) => n.id).sort(),
  );
  const error = await d.evaluate(async (n) => {
    const notes = Array.from({ length: 48 }, () => ({
      ...n,
      id: crypto.randomUUID(),
      plain: "X".repeat(230000),
    }));
    return (
      await chrome.runtime.sendMessage({
        op: "import",
        data: { file: { version: 1, notes }, replace: true },
      })
    ).error;
  }, saved);
  assert.match(error, /Storage full/);
  assert.deepEqual(
    (await rpc("read")).notes.map((n) => n.id).sort(),
    original.map((n) => n.id).sort(),
  );
  assert.equal((await rpc("diagnostics")).count, 3);
  console.log(
    "Conflict copy, damaged records, snapshot recovery and quota rejection passed",
  );
}
