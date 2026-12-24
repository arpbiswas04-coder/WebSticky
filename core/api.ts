import type { Note, Settings } from "./model";
export type State = { notes: Note[]; s: Settings };
export async function call(op: string, data?: unknown): Promise<State> {
  const result = await chrome.runtime.sendMessage({ op, data });
  if (!result || result.error) throw Error(result?.error || "Reload the page");
  return result;
}
export const save = (note: Note, patch?: Partial<Note>) =>
  call("save", patch ? { id: note.id, patch } : { note });
export const configure = (patch: Partial<Settings>) => call("settings", patch);
export const dashboard = (hash = "") =>
  chrome.tabs.create({
    url: chrome.runtime.getURL("dashboard.html") + "#" + hash,
  });
export function pattern(url: string) {
  return new URL(url).protocol + "//" + new URL(url).hostname + "/*";
}
