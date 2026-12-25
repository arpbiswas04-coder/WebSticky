import type { Note } from "./model";
export function download(notes: Note[], markdown = false) {
  const text = markdown
    ? notes
        .map(
          (n) =>
            "## " +
            n.title +
            "\n\n" +
            n.plain +
            "\n\n" +
            (n.quote?.exact || "") +
            "\n\n" +
            n.url,
        )
        .join("\n\n")
    : JSON.stringify({ version: 1, notes }, null, 2);
  fileDownload(text, "WebSticky." + (markdown ? "md" : "json"));
}
export function fileDownload(text: string, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
