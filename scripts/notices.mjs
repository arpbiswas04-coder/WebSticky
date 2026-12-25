import { readFileSync, writeFileSync, readdirSync } from "node:fs";
const read = (path) => readFileSync(path, "utf8");
const entries = [read("LICENSE")];
for (const [dir, p] of Object.entries(
  JSON.parse(read("package-lock.json")).packages,
)) {
  if (!dir || p.dev) continue;
  const licenses = readdirSync(dir, { withFileTypes: true }).filter(
    (f) => f.isFile() && /^licen[sc]e/i.test(f.name),
  );
  if (!licenses.length) throw Error("Missing license for " + dir);
  entries.push(
    dir.split("node_modules/").pop() + " " + p.version + " · " + p.license,
    ...licenses.map((f) => read(dir + "/" + f.name)),
  );
}
writeFileSync(".output/chrome-mv3/NOTICES.txt", entries.join("\n\n"));
