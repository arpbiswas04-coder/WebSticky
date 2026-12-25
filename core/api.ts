import type { Note, Settings } from "./model";
export type State = { damagedCount?: number; notes: Note[]; s: Settings };
export async function call<T = State>(op: string, data?: unknown): Promise<T> {
  const result = await chrome.runtime.sendMessage({ op, data });
  if (!result || result.error) throw Error(result?.error || "Reload the page");
  return result;
}
export const save = (
  note: Note,
  patch?: Partial<Note>,
  base: Partial<Note> = note,
) =>
  call(
    "save",
    patch
      ? {
          id: note.id,
          patch,
          base: Object.fromEntries(
            Object.keys(patch).map((k) => [k, base[k as keyof Note]]),
          ),
        }
      : { note },
  );
export const configure = (patch: Partial<Settings>) => call("settings", patch);
export const dashboard = (hash = "") =>
  chrome.tabs.create({
    url: chrome.runtime.getURL("dashboard.html") + "#" + hash,
  });
export function pattern(url: string) {
  const { protocol, hostname } = new URL(url);
  if (!["http:", "https:"].includes(protocol) || hostname.includes("*"))
    throw Error("Unsupported site");
  return protocol + "//" + hostname + "/*";
}

export function savedHosts(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [
    ...new Set(
      value.filter((item): item is string => {
        if (typeof item !== "string" || item.indexOf("*") !== item.length - 1)
          return false;
        try {
          return pattern(item) === item;
        } catch {
          return false;
        }
      }),
    ),
  ];
}
