import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
export async function until(page, predicate, arg, { timeout = 7000 } = {}) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    if (await page.evaluate(predicate, arg)) return;
    await delay(80);
  }
  throw Error("Timed out waiting for " + predicate);
}
export async function checkReminders(d, p, rpc, send, saved) {
  const name = "n:" + saved.id;
  const patch = (alarm) => rpc("save", { id: saved.id, patch: { alarm } });
  const timer = async (present) =>
    until(
      d,
      async ({ name, present }) =>
        Boolean(await chrome.alarms.get(name)) === present,
      { name, present },
    );
  const read = async () =>
    (await rpc("read")).notes.find((n) => n.id === saved.id).alarm;
  await d.locator("nav").getByText("Settings", { exact: true }).click();
  for (const [label, value] of [
    ["Default typeface", "Mono"],
    ["Default paper", "Grid"],
    ["Default text size", "Small"],
    ["Snooze duration", "30"],
    ["New reminder in", "15"],
  ]) {
    await d.getByLabel(label).selectOption(value);
  }
  await d.getByLabel("Show notes automatically").click();
  await p.locator(".float").first().waitFor({ state: "detached" });
  await send("toggle");
  await p.locator(".float").first().waitFor();
  await d.getByLabel("Show notes automatically").click();
  await until(
    d,
    async () =>
      (await chrome.storage.local.get("settings")).settings.autoShow === true,
  );
  await d.locator("nav").getByText("All notes", { exact: true }).click();
  await d.locator("article .primary").click();
  await d
    .locator(
      'dialog .paper[data-face="Mono"][data-sheet="Grid"][data-size="Small"]',
    )
    .waitFor();
  await d.getByLabel("Close", { exact: true }).click();
  await d.getByPlaceholder("Search your notebook").fill("Concurrent");
  await d.locator(".preview").click();
  await d.getByLabel("More", { exact: true }).click();
  const kind = d.getByLabel("Reminder", { exact: true });
  await kind.selectOption("startup");
  await d
    .locator(".reminderFields small")
    .filter({ hasText: "Browser opens after" })
    .waitFor();
  assert.ok(Math.abs((await read()).at - Date.now() - 900000) < 15000);
  await timer(false);
  const dateInput = d.getByLabel("When", { exact: true });
  await dateInput.fill("2036-05-20T11:30");
  await dateInput.press("Enter");
  await until(
    d,
    async (key) =>
      (await chrome.storage.local.get(key))[key].alarm.at ===
      Date.parse("2036-05-20T11:30"),
    name,
  );
  await d.getByText("Snooze 30 min", { exact: true }).click();
  await timer(true);
  assert.ok(Math.abs((await read()).at - Date.now() - 1800000) < 15000);
  await d.getByText("Complete", { exact: true }).click();
  await d.getByText("Reopen", { exact: true }).waitFor();
  await timer(false);
  await d.getByText("Reopen", { exact: true }).click();
  await timer(true);
  await d.getByText("Cancel reminder", { exact: true }).click();
  await timer(false);
  assert.equal(await read(), null);
  await d.getByLabel("Close", { exact: true }).click();
  await rpc("settings", { notify: false });
  await patch({ kind: "visit", at: 0, done: false });
  await p.reload();
  await until(
    d,
    async (key) => (await chrome.storage.local.get(key))[key]?.alarm?.retryAt,
    name,
  );
  await rpc("settings", { notify: true });
  await until(
    d,
    async (key) =>
      (await chrome.storage.local.get(key))[key]?.alarm?.notifiedAt,
    name,
  );
  const receipt = await read();
  assert.equal(receipt.done, false);
  await p.reload();
  await rpc("settings", { theme: "light" });
  assert.deepEqual(await read(), receipt);
  await patch(null);
  await until(
    d,
    async (id) => !(id in (await chrome.notifications.getAll())),
    saved.id,
  );
  await d.evaluate((key) => {
    chrome.alarms.onAlarm.addListener((a) => {
      if (a.name === key) window.firedAt = Date.now();
    });
  }, name);
  const at = Date.now() + 3500;
  await patch({ kind: "time", at, done: false });
  await timer(true);
  await until(
    d,
    async (key) =>
      (await chrome.storage.local.get(key))[key]?.alarm?.notifiedAt,
    name,
    { timeout: 65000 },
  );
  const delivered = await read();
  assert.equal(delivered.done, false);
  assert.ok(delivered.notifiedAt >= at);
  await until(d, () => window.firedAt > 0);
  await d.locator("nav").getByText("Reminders", { exact: true }).click();
  await d
    .locator(".card")
    .filter({ hasText: "Concurrent" })
    .getByText(/Notified/)
    .waitFor();
  await patch(null);
  await timer(false);
  console.log("Real timed Chrome alarm delivered and task remained active");
  await d.locator("nav").getByText("Overview", { exact: true }).click();
  console.log(
    "Appearance, automatic display, snooze, completion, cancellation and next visit delivery passed",
  );
}
