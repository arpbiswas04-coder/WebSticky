import { z } from "zod";
// Preserve the original seven color IDs in stored notes and exports.
export const palette = [
  "#FFCA73",
  "#A8E5C5",
  "#00CDE8",
  "#F5AFCC",
  "#B692F6",
  "#FF9B73",
  "#F1EEE5",
  "#E1EF91",
  "#FFD4B8",
];
export const colorNames = [
  "Marigold",
  "Mint",
  "Sky",
  "Rose",
  "Lavender",
  "Coral",
  "Paper",
  "Lime",
  "Peach",
];
export const colorOrder = [0, 5, 7, 4, 2, 3, 1, 8, 6];
export function clean(raw: string, fragment = true) {
  const u = new URL(raw);
  if (!["http:", "https:", "chrome-extension:"].includes(u.protocol))
    throw Error("Unsupported page");
  u.username = u.password = "";
  for (const key of [...u.searchParams.keys()])
    if (
      /^(utm_|gclid$|fbclid$)|token|secret|password|auth|session|^code$|api.key|signature/i.test(
        key,
      )
    )
      u.searchParams.delete(key);
  if (!fragment || /token|password|secret|code=|auth=/i.test(u.hash))
    u.hash = "";
  u.pathname = u.pathname.replace(/\/+$/, "");
  return u.href;
}
const str = z.string().max(8192),
  num = z.number().finite(),
  date = num.int().min(0).max(8640000000000000);
export const fingerprint = z.object({
  id: str,
  css: str,
  path: str,
  tag: str,
  classes: str,
  text: str,
  parent: str,
  near: str,
  attr: str,
  name: str.optional(),
  heading: str.optional(),
  ancestry: str.optional(),
  identity: str.optional(),
  aria: str.optional(),
  resource: str.optional(),
  geometry: z
    .object({
      width: num.nonnegative(),
      height: num.nonnegative(),
      position: num.min(0).max(1),
    })
    .optional(),
  x: num,
  y: num,
});
export const quote = z.object({
  exact: str.min(1),
  before: str,
  after: str,
  start: num,
  end: num,
});
export const reminder = z.object({
  kind: z.enum(["time", "visit", "startup"]),
  at: date,
  done: z.boolean(),
  notifiedAt: date.optional(),
  retryAt: date.optional(),
});
// Names are the identifiers in version 1 backups. Empty collection means unfiled.
export const tag = z.string().max(8192);
export const collection = z.string().max(8192);
export const websiteExclusion = str.refine((value) => {
  try {
    const url = new URL(value);
    return /^https?:$/.test(url.protocol) && url.origin === value;
  } catch {
    return false;
  }
});
export const styles = {
  face: ["Modern", "Serif", "Mono", "Handwritten"],
  size: ["Small", "Medium", "Large"],
  sheet: ["Plain", "Ruled", "Dots", "Grid"],
} as const;
const appearance = {
  face: z.enum(styles.face).optional(),
  size: z.enum(styles.size).optional(),
  sheet: z.enum(styles.sheet).optional(),
};
export const settings = z.object({
  ...appearance,
  snooze: z.number().int().min(1).max(1440).optional(),
  lead: z.number().int().min(1).max(10080).optional(),
  autoShow: z.boolean().optional(),
  theme: z.enum(["system", "light", "dark"]),
  color: z
    .number()
    .int()
    .min(0)
    .max(palette.length - 1),
  width: num.min(260).max(800),
  height: num.min(185).max(900),
  pin: z.boolean(),
  mode: z.enum(["full", "markers", "hidden"]),
  private: z.boolean(),
  toolbar: z.boolean(),
  notify: z.boolean(),
  fragment: z.boolean(),
  excluded: z.array(websiteExclusion),
  hidden: z.array(str),
  global: z.boolean(),
  anchorThreshold: z.number().min(0.6).max(0.95).optional(),
});
export const defaults: z.infer<typeof settings> = {
  theme: "system",
  color: 0,
  width: 304,
  height: 246,
  pin: false,
  mode: "full",
  private: false,
  toolbar: true,
  notify: true,
  fragment: true,
  excluded: [],
  hidden: [],
  global: false,
  anchorThreshold: 0.66,
};
export type Settings = typeof defaults;
export const schema = z.object({
  version: z.literal(1),
  id: z.string().uuid(),
  title: str,
  html: z.string().max(250000),
  plain: z.string().max(250000),
  scope: z.enum(["page", "site", "global"]),
  url: str.refine((x) => {
    try {
      return clean(x) === x;
    } catch {
      return false;
    }
  }),
  origin: str,
  page: str,
  color: settings.shape.color,
  ...appearance,
  x: num,
  y: num,
  width: settings.shape.width,
  height: settings.shape.height,
  pin: z.boolean(),
  mini: z.boolean(),
  anchor: fingerprint.nullable(),
  quote: quote.nullable(),
  highlight: z.boolean(),
  unmarked: z.boolean().optional(),
  status: z.enum(["Attached", "Recovered", "Ambiguous", "Detached", "Waiting"]),
  tags: z.array(tag),
  collection,
  alarm: reminder.nullable(),
  created: date,
  updated: date,
  archive: date,
  trash: date,
});
export type Note = z.infer<typeof schema>;
export function create(
  raw: string,
  page: string,
  s = defaults,
  scope: Note["scope"] = "page",
): Note {
  const url = clean(raw),
    now = Date.now();
  return schema.parse({
    version: 1,
    id: crypto.randomUUID(),
    url,
    page,
    origin: new URL(url).origin,
    scope,
    title: "",
    html: "",
    plain: "",
    color: s.color,
    face: s.face,
    size: s.size,
    sheet: s.sheet,
    x: 42,
    y: 80,
    width: s.width,
    height: s.height,
    pin: s.pin,
    mini: false,
    anchor: null,
    quote: null,
    highlight: false,
    status: "Attached",
    tags: [],
    collection: "",
    alarm: null,
    created: now,
    updated: now,
    archive: 0,
    trash: 0,
  });
}
export function matches(n: Note, url: string, s = defaults) {
  return n.scope === "global"
    ? s.global
    : n.scope === "site"
      ? n.origin === new URL(url).origin
      : clean(n.url, s.fragment) === clean(url, s.fragment);
}
function normalizeSearch(text: string) {
  return text
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}
export function search(n: Note, q: string) {
  if (!q.trim()) return true;
  let url = n.url;
  try {
    url = decodeURI(url);
  } catch {
    /* Keep malformed escape sequences searchable. */
  }
  const text = normalizeSearch(
    [
      n.title,
      n.plain,
      n.page,
      n.url,
      url,
      n.collection,
      ...n.tags.map((t) => "#" + t),
      n.quote?.exact,
      n.anchor?.text,
    ].join(" "),
  );
  return normalizeSearch(q)
    .split(" ")
    .every((term) => text.includes(term));
}
export function groupSites(notes: Note[]) {
  const groups = new Map<string, Note[]>();
  for (const n of notes) {
    if (
      n.scope === "global" ||
      n.trash ||
      n.archive ||
      !/^https?:\/\//.test(n.origin)
    )
      continue;
    const group = groups.get(n.origin);
    if (group) group.push(n);
    else groups.set(n.origin, [n]);
  }
  return [...groups];
}
export function migrate(value: unknown) {
  const old = schema
    .extend({ version: z.literal(0), collection: str.optional() })
    .safeParse(value);
  return schema.parse(
    old.success
      ? { ...old.data, collection: old.data.collection ?? "", version: 1 }
      : value,
  );
}
export function backup(input: unknown) {
  const data = z
    .object({ version: z.literal(1), notes: z.array(z.unknown()) })
    .parse(input);
  const notes = data.notes.map(migrate);
  if (notes.some((n) => n.origin !== new URL(n.url).origin))
    throw Error("Origin mismatch");
  if (new Set(notes.map((n) => n.id)).size !== notes.length)
    throw Error("Duplicate IDs in file");
  return notes;
}
export function due(n: Note, event: string, now = Date.now()) {
  const a = n.alarm;
  return (
    !!a &&
    !a.done &&
    !a.notifiedAt &&
    !n.archive &&
    !n.trash &&
    (a.retryAt
      ? a.retryAt <= now
      : a.kind === "visit"
        ? event === n.origin
        : a.at <= now && (a.kind === "time" || event === "startup"))
  );
}
export const clamp = (x: number, max: number) => Math.max(0, Math.min(max, x));
