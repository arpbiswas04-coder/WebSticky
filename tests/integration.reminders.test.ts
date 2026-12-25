import { expect, it, vi } from "vitest";
import { create, defaults, settings, type Note } from "../core/model";
import { reconcile, syncAlarms } from "../core/reminders";
const n = create("https://example.org/page", "Example");
function setup(kind: "time" | "visit" | "startup" = "time") {
  let note: Note = { ...n, alarm: { kind, at: 100, done: false } };
  const io = {
    active: vi.fn(async (): Promise<string[]> => []),
    notify: vi.fn(async (_id: string) => true),
    persist: vi.fn(async (value: Note) => {
      note = value;
    }),
    clear: vi.fn(async (_id: string) => true),
    schedule: vi.fn(async (_v: Map<string, number>) => {}),
  };
  return {
    io,
    note: () => note,
    run: (event = "wake", now = 200, notify = true) =>
      reconcile([note], { ...defaults, notify }, event, io, now),
  };
}
it("delivers overdue timers once without marking the task complete", async () => {
  const f = setup();
  await f.run();
  await f.run("startup");
  await f.run("time");
  expect(f.io.notify).toHaveBeenCalledTimes(1);
  expect(f.note().alarm).toMatchObject({ done: false, notifiedAt: 200 });
});
it("distinguishes startup after a date from a worker wake", async () => {
  const f = setup("startup");
  await f.run("startup", 99);
  await f.run("wake");
  await f.run("time");
  expect(f.io.notify).not.toHaveBeenCalled();
  await f.run("startup");
  expect(f.io.notify).toHaveBeenCalledTimes(1);
});
it("holds a matching next visit during pause and delivers once on resume", async () => {
  const f = setup("visit");
  await f.run("https://other.example");
  expect(f.note().alarm?.retryAt).toBeUndefined();
  await f.run(n.origin, 200, false);
  expect(f.io.notify).not.toHaveBeenCalled();
  await f.run("change");
  await f.run(n.origin);
  expect(f.io.notify).toHaveBeenCalledTimes(1);
});
it("backs off after an alert failure without losing the event", async () => {
  const f = setup("visit");
  f.io.notify.mockRejectedValueOnce(Error("offline"));
  await f.run(n.origin);
  expect(f.note().alarm?.retryAt).toBe(300200);
  await f.run("time", 300199);
  expect(f.io.notify).toHaveBeenCalledTimes(1);
  await f.run("time", 300200);
  expect(f.note().alarm?.notifiedAt).toBe(300200);
});
it("reuses an existing Chrome notification after a worker interruption", async () => {
  const f = setup();
  f.io.active.mockResolvedValue([n.id]);
  await f.run();
  expect(f.io.notify).not.toHaveBeenCalled();
  expect(f.note().alarm?.notifiedAt).toBe(200);
});
it("clears stale alerts and skips archived, trashed or completed records", async () => {
  const f = setup();
  f.io.active.mockResolvedValue([n.id]);
  await reconcile(
    [
      { ...f.note(), trash: 1 },
      { ...f.note(), archive: 1 },
      { ...f.note(), alarm: { kind: "time", done: true, at: 100 } },
    ],
    defaults,
    "time",
    f.io,
  );
  expect(f.io.clear).toHaveBeenCalledWith(n.id);
  expect(f.io.notify).not.toHaveBeenCalled();
});
it("bounds timers and keeps the earliest first", async () => {
  const f = setup();
  await reconcile(
    Array.from({ length: 600 }, (_, i) => ({
      ...n,
      id: String(i),
      alarm: { kind: "time", at: 1000 - i, done: false },
    })),
    defaults,
    "wake",
    f.io,
    100,
  );
  const timers = f.io.schedule.mock.calls[0]![0];
  expect(timers.size).toBe(100);
  expect([...timers.values()][0]).toBe(401);
});
it("repairs missing alarms while retaining valid and unrelated timers", async () => {
  const clear = vi.fn(),
    create = vi.fn();
  await syncAlarms(
    new Map([
      ["n:ok", 50],
      ["n:new", 200],
    ]),
    {
      getAll: async () => [
        { name: "other" },
        { name: "n:old" },
        { name: "n:ok", scheduledTime: 50 },
      ],
      clear,
      create,
    } as unknown as typeof chrome.alarms,
  );
  expect(clear.mock.calls).toEqual([["n:old"]]);
  expect(create.mock.calls).toEqual([["n:new", { when: 200 }]]);
});
it("accepts legacy preferences and validates appearance and timing", () => {
  expect(settings.parse(defaults).snooze).toBeUndefined();
  for (const patch of [
    { lead: -1 },
    { snooze: 0 },
    { sheet: "bad" },
    { autoShow: "yes" },
  ])
    expect(settings.safeParse({ ...defaults, ...patch }).success).toBe(false);
  const style = { face: "Mono", size: "Large", sheet: "Dots" } as const;
  expect(create(n.url, "New", { ...defaults, ...style })).toMatchObject(style);
  expect(n.face).toBeUndefined();
});
