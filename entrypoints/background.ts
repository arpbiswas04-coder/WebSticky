import { webPage, sensitivePage } from "../core/url";
import { reconcile, syncAlarms, retryName } from "../core/reminders";
import { repository, decodeSettings } from "../core/repository";
import { schema, clean, matches, type Note } from "../core/model";
import { pattern, dashboard, savedHosts } from "../core/api";
import { z } from "zod";
export default defineBackground(() => {
  const db = chrome.storage.local;
  const ready = db.setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" });
  let queue = Promise.resolve();
  function serial<T>(fn: () => Promise<T>) {
    const job = queue.then(() => ready).then(fn);
    queue = job.then(
      () => {},
      () => {},
    );
    return job;
  }
  const repo = repository(db),
    read = repo.read;
  async function register(origin: string, inject = false) {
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
    if (!inject) return;
    for (const t of await chrome.tabs.query({ url: origin }))
      if (t.id && t.url && webPage(t.url) && !sensitivePage(t.url))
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
      .strictObject({
        op: z.enum([
          "read",
          "save",
          "settings",
          "reset",
          "import",
          "emptyTrash",
          "diagnostics",
          "undoImport",
          "discardSnapshot",
        ]),
        data: z.unknown().optional(),
      })
      .parse(raw);
    if (
      [
        "reset",
        "discardSnapshot",
        "undoImport",
        "read",
        "diagnostics",
      ].includes(op) &&
      data !== undefined
    )
      throw Error("Unexpected payload");
    const url = sender.url || "",
      trusted = url.startsWith(chrome.runtime.getURL(""));
    const { settings: stored, hosts } = await db.get(["settings", "hosts"]);
    const s = decodeSettings(stored);
    if (!trusted) {
      if (op !== "read" && op !== "save") throw Error("Restricted");
      const grant = webPage(url) ? pattern(url) : "";
      if (
        !grant ||
        sender.frameId !== 0 ||
        !sender.tab ||
        sensitivePage(url) ||
        !savedHosts(hosts).includes(grant) ||
        !(await chrome.permissions.contains({ origins: [grant] }))
      ) {
        if (op === "read")
          return {
            notes: [],
            s: { ...s, private: true, excluded: [], hidden: [] },
          };
        throw Error("Site access unavailable");
      }
    }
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
    if (op === "save") return repo.save(data, allowed);
    if (!trusted) throw Error("Restricted");
    if (op === "settings") await repo.configure(data);
    else if (op === "reset") {
      await chrome.scripting.unregisterContentScripts();
      await db.clear();
    } else if (op === "import") return repo.restore(data);
    else if (op === "emptyTrash") {
      await repo.emptyTrash(data);
    } else if (op === "diagnostics") return repo.diagnostics();
    else if (op === "undoImport") return repo.restore(undefined, true);
    else if (op === "discardSnapshot") await db.remove("recovery");
    else throw Error("Unknown command");
    return {};
  }
  // Start immediately while the popup click still carries a user gesture.
  // Keep the prompt outside the write queue so unrelated edits can still save.
  async function requestSite(
    raw: unknown,
    sender: chrome.runtime.MessageSender,
  ) {
    if (sender.url !== chrome.runtime.getURL("popup.html"))
      throw Error("Restricted");
    const { data } = z
      .strictObject({
        op: z.literal("requestSite"),
        data: z.strictObject({
          url: z.string().url(),
          tabId: z.number().int().nonnegative(),
          windowId: z.number().int().nonnegative(),
        }),
      })
      .parse(raw);
    const { url, tabId, windowId } = data;
    if (!webPage(url) || sensitivePage(url)) throw Error("Unsupported page");
    const origin = pattern(url);
    if (!(await chrome.permissions.request({ origins: [origin] })))
      return false;
    await serial(async () => {
      if (!(await chrome.permissions.contains({ origins: [origin] })))
        throw Error("Access denied");
      const { hosts } = await db.get("hosts");
      await repo.write({
        hosts: [...new Set([...savedHosts(hosts), origin])],
      });
      await register(origin, true);
    });
    // Some browsers dismiss the popup while presenting native consent.
    const tab = await chrome.tabs.get(tabId).catch(() => undefined);
    if (
      tab?.active &&
      tab.windowId === windowId &&
      tab.url &&
      webPage(tab.url) &&
      !sensitivePage(tab.url) &&
      new URL(tab.url).origin === new URL(url).origin &&
      (await chrome.windows.get(windowId)).focused
    ) {
      const open = await chrome.runtime.getContexts({
        contextTypes: [chrome.runtime.ContextType.POPUP],
        windowIds: [windowId],
      });
      if (!open.length)
        await chrome.action.openPopup({ windowId }).catch(() => {
          /* Access remains saved if the browser declines. */
        });
    }
    return true;
  }
  chrome.runtime.onMessage.addListener((m, s, reply) => {
    (m?.op === "requestSite"
      ? requestSite(m, s)
      : serial(() => serve(m, s))
    ).then(reply, (e) => reply({ error: String(e) }));
    return true;
  });
  function check(event: string) {
    return serial(async () => {
      const { notes, s } = await read();
      await reconcile(notes, s, event, {
        active: async () => Object.keys(await chrome.notifications.getAll()),
        notify: (id) =>
          chrome.notifications.create(id, {
            type: "basic",
            iconUrl: "icon/128.png",
            title: "WebSticky reminder",
            message: "Open your notebook to review this reminder.",
          }),
        clear: (id) => chrome.notifications.clear(id),
        persist: (n) => repo.write({ ["n:" + n.id]: n }),
        schedule: (wanted) => syncAlarms(wanted, chrome.alarms),
      });
    }).catch(async () => {
      await chrome.alarms.create(retryName, { when: Date.now() + 300000 });
    });
  }
  db.onChanged.addListener(async (changes) => {
    if (
      Object.entries(changes).some(
        ([key, c]) =>
          key === "settings" ||
          (key.startsWith("n:") &&
            ["alarm", "archive", "trash"].some(
              (field) =>
                JSON.stringify(
                  (c.oldValue as Record<string, unknown> | undefined)?.[field],
                ) !==
                JSON.stringify(
                  (c.newValue as Record<string, unknown> | undefined)?.[field],
                ),
            )),
      )
    )
      void check("change");
    // Include both origins when a note moves, and never send note contents to a tab.
    const affected = new Set<string>();
    let all = !!changes.settings;
    for (const [key, c] of Object.entries(changes)) {
      if (all) break;
      if (!key.startsWith("n:")) continue;
      for (const raw of [c.oldValue, c.newValue]) {
        if (raw === undefined) continue;
        const parsed = schema.safeParse(raw);
        if (!parsed.success || parsed.data.scope === "global") {
          all = true;
          break;
        }
        affected.add(parsed.data.origin);
      }
    }
    if (!all && !affected.size) return;
    for (const t of await chrome.tabs.query({})) {
      if (
        !t.id ||
        !t.url?.startsWith("http") ||
        (!all && !affected.has(new URL(t.url).origin))
      )
        continue;
      void chrome.tabs.sendMessage(t.id, { action: "refresh" }).catch(() => {});
    }
  });
  // Worker activation repairs lost timers without treating a worker wake as browser startup.
  void check("wake");
  chrome.permissions.onRemoved.addListener(
    () =>
      void serial(async () => {
        const retained: string[] = [];
        for (const host of savedHosts((await db.get("hosts")).hosts))
          if (await chrome.permissions.contains({ origins: [host] }))
            retained.push(host);
        await repo.write({ hosts: retained });
        for (const tab of await chrome.tabs.query({}))
          if (tab.id)
            void chrome.tabs
              .sendMessage(tab.id, { action: "refresh" })
              .catch(() => {});
        for (const r of await chrome.scripting.getRegisteredContentScripts())
          if (
            r.matches &&
            !(await chrome.permissions.contains({ origins: r.matches }))
          )
            await chrome.scripting.unregisterContentScripts({ ids: [r.id] });
      }),
  );
  chrome.runtime.onStartup.addListener(() => void check("startup"));
  chrome.alarms.onAlarm.addListener((a) => {
    if (a.name.startsWith("n:") || a.name === retryName) void check("time");
  });
  chrome.notifications.onClicked.addListener((id) => void dashboard(id));
  chrome.tabs.onUpdated.addListener((id, change, t) => {
    if (change.url)
      void chrome.tabs.sendMessage(id, { action: "refresh" }).catch(() => {});
    if (
      change.status === "complete" &&
      t.url &&
      webPage(t.url) &&
      !sensitivePage(t.url)
    )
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
