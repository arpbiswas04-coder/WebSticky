import {
  schema,
  settings,
  defaults,
  migrate,
  backup,
  due,
  clean,
  matches,
  type Note,
} from "../core/model";
import { pattern, dashboard, savedHosts } from "../core/api";
import { z } from "zod";
export default defineBackground(() => {
  const db = chrome.storage.local;
  void db.setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" });
  let queue = Promise.resolve();
  function serial<T>(fn: () => Promise<T>) {
    const job = queue.then(fn);
    queue = job.then(
      () => {},
      () => {},
    );
    return job;
  }
  async function read() {
    const data = await db.get(null),
      notes: Note[] = [];
    for (const k in data)
      if (k.startsWith("n:"))
        try {
          const n = migrate(data[k]);
          if (k === "n:" + n.id) notes.push(n);
        } catch {
          console.warn("Skipped unreadable record", k);
        }
    return { notes, s: settings.safeParse(data.settings).data || defaults };
  }
  async function register(origin: string) {
    if (!(await chrome.permissions.contains({ origins: [origin] }))) return;
    const scripts = await chrome.scripting.getRegisteredContentScripts();
    if (!scripts.some((x) => x.matches?.includes(origin)))
      await chrome.scripting.registerContentScripts([
        {
          id: "site-" + crypto.randomUUID(),
          matches: [origin],
          js: ["content-scripts/content.js"],
        },
      ]);
    for (const t of await chrome.tabs.query({ url: origin }))
      if (t.id)
        await chrome.scripting
          .executeScript({
            target: { tabId: t.id },
            files: ["content-scripts/content.js"],
          })
          .catch(() => {});
  }
  void serial(async () => {
    const { hosts } = await db.get("hosts");
    for (const host of savedHosts(hosts)) await register(host);
  });
  async function serve(raw: unknown, sender: chrome.runtime.MessageSender) {
    if (sender.id !== chrome.runtime.id) throw Error("Invalid sender");
    const { op, data } = z
      .object({ op: z.string(), data: z.unknown().optional() })
      .parse(raw);
    const url = sender.url || "",
      trusted = url.startsWith(chrome.runtime.getURL(""));
    const s =
      settings.safeParse((await db.get("settings")).settings).data || defaults;
    const allowed = (n: Note) =>
      trusted ||
      (!s.private &&
        !s.excluded.includes(new URL(url).origin) &&
        matches(n, url, s) &&
        !n.trash &&
        !n.archive);
    if (op === "read") {
      const state = await read();
      return trusted
        ? state
        : {
            notes: state.notes.filter(allowed),
            s: {
              ...s,
              excluded: s.excluded.filter((x) => x === new URL(url).origin),
              hidden: s.hidden.filter((x) => x === clean(url)),
            },
          };
    }
    if (op === "save") {
      const d = z
        .object({
          note: schema.optional(),
          id: z.string().uuid().optional(),
          patch: schema.partial().optional(),
        })
        .parse(data);
      const key = "n:" + (d.note?.id || d.id),
        rawNote = (await db.get(key))[key],
        old = rawNote === undefined ? undefined : migrate(rawNote);
      if (
        (old && d.note) ||
        (!old && !d.note) ||
        (old && (old.id !== d.id || !allowed(old)))
      )
        throw Error("Conflict or inaccessible note");
      const n =
        d.note ||
        schema.parse({
          ...old,
          ...d.patch,
          id: d.id,
          updated:
            Object.keys(d.patch || {}).join() === "status"
              ? old!.updated
              : Date.now(),
        });
      if (
        !allowed({ ...n, trash: 0, archive: 0 }) ||
        n.origin !== new URL(n.url).origin
      )
        throw Error("Invalid scope");
      await db.set({ [key]: n });
      return {};
    }
    if (!trusted) throw Error("Restricted");
    if (op === "settings")
      await db.set({
        settings: settings.parse({ ...s, ...settings.partial().parse(data) }),
      });
    else if (op === "reset") {
      await chrome.scripting.unregisterContentScripts();
      await db.clear();
    } else if (op === "import") {
      const d = z
          .object({ replace: z.boolean(), file: z.unknown() })
          .parse(data),
        notes = backup(d.file),
        old = (await read()).notes;
      const existing = new Set(old.map((n) => n.id));
      const updates = Object.fromEntries(
        notes
          .filter((n) => d.replace || !existing.has(n.id))
          .map((n) => ["n:" + n.id, n]),
      );
      await db.set(updates);
      if (d.replace)
        await db.remove(
          old.map((n) => "n:" + n.id).filter((k) => !(k in updates)),
        );
    } else if (op === "enable") {
      const origin = pattern(z.string().url().parse(data));
      if (!(await chrome.permissions.contains({ origins: [origin] })))
        throw Error("Access denied");
      const { hosts } = await db.get("hosts");
      await db.set({
        hosts: [...new Set([...savedHosts(hosts), origin])],
      });
      await register(origin);
    } else throw Error("Unknown command");
    return {};
  }
  chrome.runtime.onMessage.addListener((m, s, reply) => {
    serial(() => serve(m, s)).then(reply, (e) => reply({ error: String(e) }));
    return true;
  });
  db.onChanged.addListener(async (changes) => {
    for (const t of await chrome.tabs.query({}))
      if (t.id)
        void chrome.tabs
          .sendMessage(t.id, { action: "refresh" })
          .catch(() => {});
    for (const [key, c] of Object.entries(changes))
      if (key.startsWith("n:")) {
        const n = schema.safeParse(c.newValue).data;
        const a =
          n && key === "n:" + n.id && !n.archive && !n.trash ? n.alarm : null;
        if (a?.kind === "time" && !a.done)
          await chrome.alarms.create(key, {
            when: Math.max(Date.now() + 500, a.at),
          });
        else await chrome.alarms.clear(key);
      }
  });
  function check(event: string) {
    return serial(async () => {
      const { notes, s } = await read();
      if (!s.notify) return;
      for (const n of notes)
        if (due(n, event)) {
          await chrome.notifications.create(n.id, {
            type: "basic",
            iconUrl: "icon/128.png",
            title: "WebSticky reminder",
            message: "Open your notebook to review this reminder.",
          });
          await db.set({
            ["n:" + n.id]: { ...n, alarm: { ...n.alarm, done: true } },
          });
        } else if (
          n.alarm?.kind === "time" &&
          !n.alarm.done &&
          n.alarm.at > Date.now() &&
          event === "startup"
        )
          await chrome.alarms.create("n:" + n.id, { when: n.alarm.at });
    });
  }
  chrome.permissions.onRemoved.addListener(async () => {
    for (const r of await chrome.scripting.getRegisteredContentScripts())
      if (
        r.matches &&
        !(await chrome.permissions.contains({ origins: r.matches }))
      )
        await chrome.scripting.unregisterContentScripts({ ids: [r.id] });
  });
  chrome.runtime.onStartup.addListener(() => void check("startup"));
  chrome.alarms.onAlarm.addListener(() => void check("time"));
  chrome.notifications.onClicked.addListener((id) => void dashboard(id));
  chrome.tabs.onUpdated.addListener((id, change, t) => {
    if (change.url)
      void chrome.tabs.sendMessage(id, { action: "refresh" }).catch(() => {});
    if (change.status === "complete" && t.url?.startsWith("http"))
      void check(new URL(t.url).origin);
  });
  const actions = {
    new: "Add WebSticky note",
    attach: "Attach to element",
    annotate: "Annotate selected text",
    highlight: "Highlight selected text",
    library: "Open WebSticky dashboard",
  };
  chrome.runtime.onInstalled.addListener(async (d) => {
    await chrome.contextMenus.removeAll();
    for (const [id, title] of Object.entries(actions))
      chrome.contextMenus.create({
        id,
        title,
        contexts: ["highlight", "annotate"].includes(id)
          ? ["selection"]
          : ["all"],
      });
    if (d.reason === "install")
      await chrome.tabs.create({
        url: chrome.runtime.getURL("onboarding.html"),
      });
  });
  async function run(action: string, t?: chrome.tabs.Tab) {
    if (action === "library") return dashboard();
    if (t?.id)
      try {
        await chrome.tabs.sendMessage(t.id, { action });
      } catch {
        await chrome.action.setBadgeText({ tabId: t.id, text: "OFF" });
      }
  }
  chrome.commands.onCommand.addListener((a, t) => void run(a, t));
  chrome.contextMenus.onClicked.addListener(
    (i, t) => void run(String(i.menuItemId), t),
  );
});
