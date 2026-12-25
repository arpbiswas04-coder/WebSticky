import { it, expect } from "vitest";
import { create } from "../core/model";
import { repository, decodeRecords } from "../core/repository";
const n = create("https://example.org/", "Example"),
  key = "n:" + n.id;
function fixture(data: Record<string, unknown> = { [key]: n }, fail = "") {
  const writes: string[][] = [];
  const db = {
    async get(k: string | null) {
      return k ? { [k]: data[k] } : { ...data };
    },
    async set(v: Record<string, unknown>) {
      if (fail === "quota") throw Error("QUOTA_BYTES");
      writes.push(Object.keys(v));
      Object.assign(data, v);
    },
    async remove(keys: string[]) {
      if (fail === "cleanup") throw Error("interrupted");
      for (const k of keys) delete data[k];
    },
  };
  return {
    data,
    writes,
    ...repository(db as unknown as chrome.storage.StorageArea),
  };
}
const permit = () => true;
it("updates only one record, merging unrelated edits and rejecting stale writes", async () => {
  const db = fixture();
  await db.save({ id: n.id, base: n, patch: { title: "A" } }, permit);
  await db.save({ id: n.id, base: n, patch: { tags: ["B"] } }, permit);
  await expect(
    db.save({ id: n.id, base: n, patch: { title: "C" } }, permit),
  ).rejects.toThrow(/conflict/);
  expect(db.writes).toEqual([[key], [key]]);
  expect((await db.read()).notes[0]).toMatchObject({ title: "A", tags: ["B"] });
});
it("never drops valid notes on invalid backup, duplicate or quota failure", async () => {
  const db = fixture(undefined, "quota");
  for (const notes of [
    [n, n],
    [n, { bad: true }],
    [{ ...n, url: "javascript:alert(1)" }],
    [{ ...n, origin: "https://other.test" }],
  ])
    await expect(
      db.restore({ file: { version: 1, notes }, replace: true }),
    ).rejects.toThrow();
  await expect(
    db.restore({ file: { version: 1, notes: [] }, replace: true }),
  ).rejects.toThrow("Storage full");
  expect(db.data).toEqual({ [key]: n });
});
it("undo survives interrupted cleanup and preserves both sets", async () => {
  const db = fixture(undefined, "cleanup");
  const other = create("https://example.org/b", "Other");
  await db.restore({ file: { version: 1, notes: [other] }, replace: true });
  expect((await db.read()).notes).toEqual([other]);
  await db.restore(null, true);
  expect((await db.read()).notes).toEqual([n]);
  await db.restore(null, true);
  expect((await db.read()).notes).toEqual([other]);
});
it("keeps damaged records during merge and isolates originals when repairing", async () => {
  const corrupted = { ...n, color: 900 };
  const db = fixture({ [key]: corrupted });
  const file = { version: 1, notes: [n] };
  expect((await db.restore({ file, replace: false })).duplicates).toBe(1);
  expect(db.data[key]).toEqual(corrupted);
  await db.restore({ file, replace: true });
  expect(Object.values((await db.diagnostics()).damaged)).toContainEqual(
    corrupted,
  );
  expect((await db.read()).notes).toEqual([n]);
});
it("fails closed on broken preferences and excludes wrong keys", () => {
  const state = decodeRecords({ settings: {}, "n:wrong": n });
  expect(state.s.private).toBe(true);
  expect(state.notes).toHaveLength(0);
  expect(Object.keys(state.damaged)).toHaveLength(2);
});
it("only purges selected notes still in trash", async () => {
  const other = { ...n, id: crypto.randomUUID(), trash: 5 };
  const db = fixture({ [key]: n, ["n:" + other.id]: other });
  await db.emptyTrash([n.id, other.id]);
  expect(db.data).toEqual({ [key]: n });
});
it("preserves invalid preferences during repair and rejects unsafe exclusions", async () => {
  const db = fixture({ settings: { bad: "value" } });
  await expect(
    db.configure({ excluded: ["javascript:alert(1)"] }),
  ).rejects.toThrow();
  await db.configure({ theme: "dark" });
  expect((await db.read()).s.private).toBe(true);
  expect(Object.values((await db.diagnostics()).damaged)).toContainEqual({
    bad: "value",
  });
});

it("rejects changes to an existing record's page identity", async () => {
  const db = fixture();
  await expect(
    db.save({ id: n.id, patch: { url: "https://example.org/other" } }, permit),
  ).rejects.toThrow();
  expect(db.writes).toHaveLength(0);
});
