import { due, type Note, type Settings } from "./model";
export const retryName = "websticky-retry";
export const alarmName = (id: string) => "n:" + id;
export function reminderLabel(a: NonNullable<Note["alarm"]>, now = Date.now()) {
  if (a.done) return "Completed";
  if (a.notifiedAt)
    return "Notified · " + new Date(a.notifiedAt).toLocaleString();
  if (a.retryAt) return "Notification pending";
  if (a.kind === "visit") return "Next website visit";
  const date = new Date(a.at).toLocaleString();
  return a.kind === "startup"
    ? "Browser opens after " + date
    : a.at <= now
      ? "Overdue · " + date
      : date;
}
export function reminderOrder(n: Note) {
  const a = n.alarm;
  return !a || a.done
    ? Infinity
    : a.notifiedAt ||
        a.retryAt ||
        (a.kind === "visit" ? Number.MAX_SAFE_INTEGER : a.at);
}
type Services = {
  active: () => Promise<string[]>;
  notify: (id: string) => Promise<unknown>;
  clear: (id: string) => Promise<unknown>;
  persist: (n: Note) => Promise<void>;
  schedule: (wanted: Map<string, number>) => Promise<void>;
};
// All callers run inside the worker's serialized repository queue.
export async function reconcile(
  notes: Note[],
  s: Settings,
  event: string,
  io: Services,
  now = Date.now(),
) {
  const active = new Set(await io.active());
  const wanted = new Map<string, number>();
  let retry = false;
  for (const n of notes) {
    const a = n.alarm;
    if (!a || n.archive || n.trash || a.done) continue;
    if (a.notifiedAt) {
      if (s.notify) active.delete(n.id);
      continue;
    }
    const key = alarmName(n.id);
    if (!due(n, event, now)) {
      if (s.notify && (a.kind === "time" || a.retryAt))
        wanted.set(key, a.retryAt ?? a.at);
      continue;
    }
    if (!s.notify) {
      // A visit or startup is an event, so keep it pending while alerts are paused.
      if (a.kind !== "time" && !a.retryAt)
        await io.persist({ ...n, alarm: { ...a, retryAt: now } });
      continue;
    }
    try {
      if (!active.delete(n.id)) await io.notify(n.id);
      await io.persist({
        ...n,
        alarm: { kind: a.kind, at: a.at, done: false, notifiedAt: now },
      });
    } catch {
      // A visible notification also serves as a receipt if storage was interrupted.
      const retryAt = now + 300000;
      try {
        await io.persist({ ...n, alarm: { ...a, retryAt } });
        wanted.set(key, retryAt);
      } catch {
        retry = true;
      }
    }
  }
  for (const id of active) await io.clear(id);
  const next = new Map([...wanted].sort((a, b) => a[1] - b[1]).slice(0, 100));
  if (retry) next.set(retryName, now + 300000);
  await io.schedule(next);
}
export async function syncAlarms(
  wanted: Map<string, number>,
  alarms: Pick<typeof chrome.alarms, "getAll" | "create" | "clear">,
) {
  const pending = new Map(wanted);
  for (const a of await alarms.getAll()) {
    if (!a.name.startsWith("n:") && a.name !== retryName) continue;
    if (!pending.has(a.name)) await alarms.clear(a.name);
    else if (a.scheduledTime === pending.get(a.name)) pending.delete(a.name);
  }
  for (const [name, when] of pending) await alarms.create(name, { when });
}
