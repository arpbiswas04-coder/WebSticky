import {
  schema,
  settings,
  defaults,
  migrate,
  backup,
  type Note,
} from "./model";
import { z } from "zod";
type Storage = Pick<chrome.storage.StorageArea, "get" | "set" | "remove">;
type RecordMap = Record<string, unknown>;
const removed = "WebSticky:removed:v1";
export const decodeSettings = (value: unknown) =>
  value === undefined
    ? defaults
    : (settings.safeParse(value).data ?? {
        ...defaults,
        private: true,
        notify: false,
      });
export function decodeRecords(data: RecordMap) {
  const notes: Note[] = [],
    damaged: RecordMap = {};
  for (const [key, value] of Object.entries(data)) {
    if (!key.startsWith("n:") || value === removed) continue;
    try {
      const note = migrate(value);
      if (key !== "n:" + note.id || note.origin !== new URL(note.url).origin)
        throw Error("Invalid note key or origin");
      notes.push(note);
    } catch {
      damaged[key] = value;
    }
  }
  if (data.settings !== undefined && !settings.safeParse(data.settings).success)
    damaged.settings = data.settings;
  return { notes, damaged, s: decodeSettings(data.settings) };
}
const request = z.object({
  note: schema.optional(),
  id: z.string().uuid().optional(),
  patch: schema.partial().optional(),
  base: schema.partial().optional(),
});
export function repository(db: Storage) {
  async function write(values: RecordMap) {
    try {
      await db.set(values);
    } catch (error) {
      if (/quota|bytes|capacity|exceeded/i.test(String(error)))
        throw Error(
          "Storage full. Export your notes and free space in Settings before retrying.",
        );
      throw error;
    }
  }
  async function configure(input: unknown) {
    const raw = (await db.get("settings")).settings;
    const next = settings.parse({
      ...decodeSettings(raw),
      ...settings.partial().parse(input),
    });
    const values: RecordMap = { settings: next };
    if (raw !== undefined && !settings.safeParse(raw).success)
      values["quarantine:" + crypto.randomUUID()] = raw;
    await write(values);
  }
  async function read() {
    const { notes, s, damaged } = decodeRecords(await db.get(null));
    return { notes, s, damagedCount: Object.keys(damaged).length };
  }
  async function save(input: unknown, allowed: (n: Note) => boolean) {
    const d = request.parse(input);
    if (d.note ? d.patch || d.id : !d.id || !d.patch)
      throw Error("Invalid save");
    const key = "n:" + (d.note?.id ?? d.id);
    const raw = (await db.get(key))[key];
    const old = raw === undefined || raw === removed ? undefined : migrate(raw);
    if (
      (old && d.note) ||
      (!old && !d.note) ||
      (old && (old.id !== d.id || !allowed(old)))
    )
      throw Error("Conflict or inaccessible note");
    const patch = d.patch ?? {};
    if (
      old &&
      (old.origin !== new URL(old.url).origin ||
        ["version", "created", "url", "origin", "id"].some((k) => k in patch))
    )
      throw Error("Invalid record identity");
    if (old && d.base) {
      for (const field of Object.keys(patch) as (keyof Note)[]) {
        if (field === "status") continue;
        const same = (x: unknown) =>
          JSON.stringify(old[field]) === JSON.stringify(x);
        if (!same(d.base[field]) && !same(patch[field]))
          throw Error("Edit conflict. Another editor changed this note.");
      }
    }
    const n =
      d.note ??
      schema.parse({
        ...old,
        ...patch,
        id: d.id,
        created: old!.created,
        updated:
          Object.keys(patch).join() === "status" ? old!.updated : Date.now(),
      });
    if (
      !allowed({ ...n, trash: 0, archive: 0 }) ||
      n.origin !== new URL(n.url).origin
    )
      throw Error("Invalid scope");
    await write({ [key]: n });
    return {};
  }
  async function restore(input: unknown, undo = false) {
    const data = await db.get(null);
    const d = undo
      ? { file: data.recovery, replace: true }
      : z.object({ replace: z.boolean(), file: z.unknown() }).parse(input);
    const notes = backup(d.file);
    const { notes: old, damaged } = decodeRecords(data);
    const updates: RecordMap = {};
    let duplicates = 0;
    for (const n of notes) {
      const key = "n:" + n.id;
      if (key in damaged && d.replace)
        updates["quarantine:" + crypto.randomUUID()] = data[key];
      if (key in data && data[key] !== removed) {
        duplicates++;
        if (!d.replace) continue;
      }
      updates[key] = n;
    }
    const obsolete: string[] = [];
    if (d.replace) {
      // Commit replacement, rollback snapshot and retirement markers together.
      // Cleanup can be interrupted without resurrecting old notes.
      updates.recovery = { version: 1, notes: old, at: Date.now() };
      for (const n of old) {
        const key = "n:" + n.id;
        if (!(key in updates)) {
          obsolete.push(key);
          updates[key] = removed;
        }
      }
    }
    if (Object.keys(updates).length) await write(updates);
    if (obsolete.length) await db.remove(obsolete).catch(() => {});
    return { processed: notes.length, duplicates };
  }
  async function diagnostics() {
    const data = await db.get(null);
    const { damaged } = decodeRecords(data);
    for (const [key, value] of Object.entries(data))
      if (key.startsWith("quarantine:")) damaged[key] = value;
    let count: number | undefined;
    if (data.recovery !== undefined) {
      try {
        count = backup(data.recovery).length;
      } catch {
        damaged.recovery = data.recovery;
      }
    }
    return { damaged, count, hasSnapshot: data.recovery !== undefined };
  }
  async function emptyTrash(input: unknown) {
    const ids = new Set(z.array(z.string().uuid()).parse(input));
    const { notes } = await read();
    const keys = notes
      .filter((n) => n.trash && ids.has(n.id))
      .map((n) => "n:" + n.id);
    if (keys.length) await db.remove(keys);
  }
  return { read, write, configure, save, restore, diagnostics, emptyTrash };
}
