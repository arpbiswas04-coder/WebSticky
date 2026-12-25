import { safeLink } from "./url";
import { ReminderControls } from "./ReminderControls";
import { download } from "./download";
import React, { useState, useEffect, useRef } from "react";
import { useEditor, useEditorState, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { TaskList, TaskItem } from "@tiptap/extension-list";
import purify from "dompurify";
import {
  Palette,
  Check,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  List,
  ListOrdered,
  ListChecks,
  Link,
  Undo,
  Redo,
  Pin,
  Minus,
  Ellipsis,
  GripHorizontal,
  X,
} from "lucide-react";
import { save } from "./api";
import {
  colorOrder,
  colorNames,
  palette,
  styles,
  type Settings,
  type Note,
} from "./model";
export function Colors({
  value,
  set,
}: {
  value: number;
  set: (i: number) => void;
}) {
  return (
    <div className="row">
      {colorOrder.map((i) => (
        <button
          key={i}
          title={colorNames[i]}
          aria-label={colorNames[i]}
          aria-pressed={value === i}
          className="dot"
          style={{
            background: palette[i],
            outline: value === i ? "2px solid currentColor" : "",
          }}
          onClick={() => set(i)}
        />
      ))}
    </div>
  );
}
export function safe(html: string) {
  const fragment = purify.sanitize(html, {
    RETURN_DOM_FRAGMENT: true,
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
    ALLOWED_TAGS: [
      "p",
      "strong",
      "em",
      "u",
      "s",
      "ul",
      "li",
      "ol",
      "a",
      "br",
      "label",
      "span",
      "div",
      "input",
      "code",
      "pre",
      "blockquote",
      "h1",
      "h2",
      "h3",
    ],
    ALLOWED_ATTR: ["href", "type", "checked", "data-type", "data-checked"],
  });
  if (!fragment) return "";
  for (const a of fragment.querySelectorAll("a[href]"))
    if (!safeLink(a.getAttribute("href")!)) a.removeAttribute("href");
  for (const input of fragment.querySelectorAll("input"))
    if (input.type !== "checkbox") input.remove();
  const box = document.createElement("div");
  box.append(fragment);
  return box.innerHTML;
}
const tools = [
  { icon: Bold, label: "Bold", mark: "bold", command: "toggleBold" },
  { icon: Italic, label: "Italic", mark: "italic", command: "toggleItalic" },
  {
    icon: Underline,
    label: "Underline",
    mark: "underline",
    command: "toggleUnderline",
  },
  {
    icon: Strikethrough,
    label: "Strike",
    mark: "strike",
    command: "toggleStrike",
  },
  {
    icon: List,
    label: "Bullets",
    mark: "bulletList",
    command: "toggleBulletList",
  },
  {
    icon: ListOrdered,
    label: "Numbered",
    mark: "orderedList",
    command: "toggleOrderedList",
  },
  {
    icon: ListChecks,
    label: "Checklist",
    mark: "taskList",
    command: "toggleTaskList",
  },
  { icon: Link, label: "Link", mark: "link", command: "link" },
  { icon: Undo, label: "Undo", mark: null, command: "undo" },
  { icon: Redo, label: "Redo", mark: null, command: "redo" },
] as const;
export function Editor({
  settings,
  n,
  close,
  move,
  resize,
  pinPosition,
  attach,
}: {
  n: Note;
  settings: Settings;
  close?: () => void;
  move?: (e: React.PointerEvent) => void;
  resize?: (e: React.PointerEvent) => void;
  pinPosition?: (pin: boolean) => Pick<Note, "x" | "y">;
  attach?: () => void;
}) {
  const [state, status] = useState("Saved"),
    [panel, setPanel] = useState<
      "write" | "style" | "details" | "format" | "link"
    >("write"),
    [address, setAddress] = useState(""),
    [title, setTitle] = useState(n.title);
  const pending = useRef<Partial<Note>>({}),
    timer = useRef(0),
    baseline = useRef(n),
    busy = useRef<Promise<boolean> | null>(null),
    failure = useRef(""),
    latest = useRef(n);
  latest.current = n;
  async function flush(): Promise<boolean> {
    clearTimeout(timer.current);
    if (busy.current) return busy.current;
    if (failure.current) return false;
    if (!Object.keys(pending.current).length) return true;
    const run = async () => {
      while (Object.keys(pending.current).length) {
        const patch = pending.current;
        pending.current = {};
        try {
          await save(baseline.current, patch);
          baseline.current = { ...baseline.current, ...patch };
        } catch (error) {
          pending.current = { ...patch, ...pending.current };
          failure.current = String(error);
          status(
            failure.current.toLowerCase().includes("conflict")
              ? "Conflict · Copy"
              : failure.current.includes("Storage full")
                ? "Full · Retry"
                : "Failed · Retry",
          );
          return false;
        }
      }
      status("Saved");
      return true;
    };
    busy.current = run().finally(() => {
      busy.current = null;
    });
    return busy.current;
  }
  async function retry() {
    if (!failure.current.toLowerCase().includes("conflict")) {
      failure.current = "";
      await flush();
      return;
    }
    if (
      !confirm(
        "Another editor changed this note. Save your draft as a separate note and keep the other version?",
      )
    )
      return;
    const draft = { ...baseline.current, ...pending.current };
    const now = Date.now();
    try {
      await save({
        ...draft,
        id: crypto.randomUUID(),
        title: ("Copy · " + draft.title).slice(0, 8192),
        created: now,
        updated: now,
        alarm: null,
        archive: 0,
        trash: 0,
        mini: false,
      });
      pending.current = {};
      failure.current = "";
      baseline.current = latest.current;
      setTitle(latest.current.title);
      editor?.commands.setContent(safe(latest.current.html), {
        emitUpdate: false,
      });
      status("Saved");
      close?.();
    } catch (error) {
      alert(String(error));
    }
  }
  function update(p: Partial<Note>, fast = false) {
    Object.assign(pending.current, p);
    if (failure.current) return;
    status("Saving…");
    clearTimeout(timer.current);
    if (fast) void flush();
    else timer.current = window.setTimeout(flush, 280);
  }
  function finish() {
    void flush().then((ok) => {
      if (ok) close?.();
    });
  }
  const editor = useEditor({
    injectCSS: false,
    extensions: [
      StarterKit.configure({
        link: { openOnClick: false, autolink: false, linkOnPaste: false },
      }),
      TaskList,
      TaskItem,
    ],
    content: safe(n.html),
    editorProps: {
      attributes: {
        "aria-label": "Note body",
        role: "textbox",
        "aria-multiline": "true",
      },
      transformPastedHTML: safe,
      handleClick: (_, _pos, e) => {
        const link = (e.target as Element).closest("a");
        if (link && safeLink(link.href)) {
          window.open(link.href, "_blank", "noopener,noreferrer");
          return true;
        }
        return false;
      },
    },
    onUpdate: ({ editor }) =>
      update({ html: editor.getHTML(), plain: editor.getText() }),
  });
  useEffect(() => {
    if (busy.current || Object.keys(pending.current).length) return;
    const held = editor?.isFocused;
    baseline.current = held
      ? { ...n, html: baseline.current.html, plain: baseline.current.plain }
      : n;
    if (editor && !editor.isFocused && editor.getHTML() !== n.html)
      editor.commands.setContent(safe(n.html), { emitUpdate: false });
    if (pending.current.title === undefined) setTitle(n.title);
  }, [n, editor]);
  useEffect(() => {
    const before = (e: BeforeUnloadEvent) => {
      if (
        failure.current ||
        busy.current ||
        Object.keys(pending.current).length
      ) {
        void flush();
        e.preventDefault();
        e.returnValue = true;
      }
    };
    window.addEventListener("beforeunload", before);
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", flush);
    return () => {
      flush();
      window.removeEventListener("beforeunload", before);
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", flush);
    };
  }, []);
  const active = useEditorState({
    editor,
    selector: ({ editor: e }) =>
      tools.map(({ mark }) => (mark ? !!e?.isActive(mark) : undefined)),
  });
  const menu = panel === "details",
    styling = panel === "style";
  function resume() {
    setPanel("write");
    editor?.commands.focus();
  }
  function format(command: (typeof tools)[number]["command"]) {
    if (!editor) return;
    if (command === "link") {
      setAddress(editor.getAttributes("link").href || "");
      setPanel("link");
      return;
    }
    editor.chain().focus()[command]().run();
  }
  return (
    <div
      className="paper"
      data-face={n.face}
      data-size={n.size}
      data-sheet={n.sheet}
      style={{ background: palette[n.color] }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          if (panel !== "write") {
            e.preventDefault();
            resume();
          } else if (close) {
            e.preventDefault();
            finish();
          }
        }
      }}
      onBlur={flush}
    >
      <div className="row head">
        {move && (
          <button
            title="Move with arrow keys"
            aria-label="Move"
            aria-description="Use arrow keys to move by 10 pixels"
            className="grip"
            onPointerDown={move}
            onKeyDown={(e) => {
              if (e.key.startsWith("Arrow")) e.preventDefault();
              if (e.key.startsWith("Arrow"))
                update(
                  {
                    x:
                      n.x +
                      Number(e.key === "ArrowRight") * 10 -
                      Number(e.key === "ArrowLeft") * 10,
                    y:
                      n.y +
                      Number(e.key === "ArrowDown") * 10 -
                      Number(e.key === "ArrowUp") * 10,
                  },
                  true,
                );
            }}
          >
            <GripHorizontal />
          </button>
        )}
        <input
          placeholder="Title"
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.nativeEvent.isComposing) {
              e.preventDefault();
              setPanel("write");
              editor?.commands.focus("start");
            }
          }}
          aria-label="Title"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            update({ title: e.target.value });
          }}
        />
        <button
          title={n.pin ? "Unpin" : "Pin"}
          aria-label="Pin"
          aria-pressed={n.pin}
          onClick={() =>
            update(
              {
                pin: !n.pin,
                ...pinPosition?.(!n.pin),
              },
              true,
            )
          }
        >
          <Pin />
        </button>
        <button
          title="Note details and actions"
          aria-label="More"
          aria-expanded={menu}
          onClick={() => {
            setPanel(menu ? "write" : "details");
          }}
        >
          <Ellipsis />
        </button>
        <button
          title={close ? "Close" : "Minimize"}
          aria-label={close ? "Close" : "Minimize"}
          onClick={() => (close ? finish() : update({ mini: true }, true))}
        >
          {close ? <X /> : <Minus />}
        </button>
      </div>
      {panel === "format" && (
        <div className="row tools">
          {tools.map(({ icon: I, label, command }, i) => (
            <button
              key={i}
              title={label}
              aria-label={label}
              aria-pressed={active?.[i]}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => format(command)}
            >
              <I />
            </button>
          ))}
        </div>
      )}
      {panel === "link" && (
        <form
          className="row linkForm"
          onSubmit={(e) => {
            e.preventDefault();
            if (!editor) return;
            const href = address.trim();
            if (!safeLink(href)) return;
            const chain = editor.chain().focus().extendMarkRange("link");
            if (editor.state.selection.empty && !editor.isActive("link"))
              chain
                .insertContent({
                  type: "text",
                  text: href,
                  marks: [{ type: "link", attrs: { href } }],
                })
                .run();
            else {
              chain.setLink({ href }).run();
              // Leave the cursor in the linked paragraph, even after Select All.
              editor.commands.setTextSelection(editor.state.selection.to);
            }
            resume();
          }}
        >
          <input
            type="url"
            required
            autoFocus
            aria-label="Link URL"
            placeholder="https://"
            pattern="https?://.+"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
          />
          <button title="Apply link">
            <Check />
          </button>
          {editor?.isActive("link") && (
            <button
              type="button"
              onClick={() => {
                editor
                  ?.chain()
                  .focus()
                  .extendMarkRange("link")
                  .unsetLink()
                  .run();
                resume();
              }}
            >
              Unlink
            </button>
          )}
          <button type="button" title="Cancel" onClick={resume}>
            <X />
          </button>
        </form>
      )}
      <EditorContent
        hidden={menu || styling}
        className="scroll writing"
        editor={editor}
      />
      {styling && (
        <div className="scroll styles">
          <Colors value={n.color} set={(color) => update({ color }, true)} />
          {(["face", "size", "sheet"] as const).map((key, i) => (
            <div
              className="choices"
              role="group"
              aria-label={["Typeface", "Text size", "Paper"][i]}
              key={key}
            >
              {styles[key].map((value, j) => (
                <button
                  key={value}
                  title={value}
                  aria-label={value}
                  data-choice={value}
                  aria-pressed={
                    (n[key] ?? ["Modern", "Medium", "Plain"][i]) === value
                  }
                  onClick={() => update({ [key]: value }, true)}
                >
                  {key === "face"
                    ? ["Sans", "Serif", "Mono", "Script"][j]
                    : key === "size"
                      ? "Aa"
                      : value}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
      {menu && (
        <div className="scroll fields">
          <label>
            Tags
            <input
              placeholder="Separate with commas"
              defaultValue={n.tags.join(", ")}
              onChange={(e) =>
                update({
                  tags: e.target.value
                    .split(",")
                    .map((t) => t.trim())
                    .filter(Boolean),
                })
              }
            />
          </label>
          <label>
            Collection
            <input
              defaultValue={n.collection}
              onChange={(e) => update({ collection: e.target.value })}
            />
          </label>
          {!n.anchor && close && (
            <select
              aria-label="Scope"
              value={n.scope}
              onChange={(e) =>
                update({ scope: e.target.value as Note["scope"] }, true)
              }
            >
              <option value="page">Page</option>
              <option value="site">Website</option>
              <option value="global">Global</option>
            </select>
          )}
          <ReminderControls
            note={n}
            settings={settings}
            change={(alarm) => update({ alarm }, true)}
          />
          {n.anchor && (
            <>
              <blockquote>{n.quote?.exact || n.anchor.text}</blockquote>
              {attach && <button onClick={attach}>Reattach</button>}
              <button
                onClick={() =>
                  update(
                    {
                      anchor: null,
                      quote: null,
                      highlight: false,
                      status: "Attached",
                      x: 60 + (move && !n.pin ? scrollX : 0),
                      y: 100 + (move && !n.pin ? scrollY : 0),
                    },
                    true,
                  )
                }
              >
                Float
              </button>
            </>
          )}
          <button
            onClick={() =>
              save({
                ...n,
                id: crypto.randomUUID(),
                created: Date.now(),
                updated: Date.now(),
                x: n.x + 28,
                y: n.y + 28,
              })
            }
          >
            Duplicate
          </button>
          <button
            onClick={() => {
              update({ archive: Date.now() }, true);
              finish();
            }}
          >
            Archive
          </button>
          <button
            onClick={() => {
              if (confirm("Move to trash?")) {
                update({ trash: Date.now() }, true);
                finish();
              }
            }}
          >
            Delete
          </button>
        </div>
      )}
      <div className="row foot">
        {menu || styling ? (
          <button className="done" onClick={resume}>
            <Check />
            Back to writing
          </button>
        ) : (
          <>
            <button
              className="formatButton"
              title="Format text"
              aria-label="Format text"
              aria-expanded={panel === "format"}
              aria-pressed={panel === "format"}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setPanel(panel === "format" ? "write" : "format")}
            >
              Aa
            </button>
            <button
              title="Checklist"
              aria-label="Toggle checklist"
              aria-pressed={editor?.isActive("taskList")}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => format("toggleTaskList")}
            >
              <ListChecks />
            </button>
            <button
              title="Note style"
              aria-label="Note style"
              aria-expanded={styling}
              onClick={() => setPanel("style")}
            >
              <Palette />
            </button>
          </>
        )}
        {failure.current && (
          <button
            title="Export draft as JSON"
            aria-label="Export draft"
            onClick={() =>
              download([
                {
                  ...baseline.current,
                  ...pending.current,
                  id: crypto.randomUUID(),
                  archive: 0,
                  trash: 0,
                  alarm: null,
                  updated: Date.now(),
                },
              ])
            }
          >
            Export draft
          </button>
        )}
        <button
          onClick={retry}
          className="saveState"
          title={failure.current || state}
        >
          <span role="status">
            {state === "Saved" ? (
              <>
                <Check /> Saved
              </>
            ) : (
              state
            )}
          </span>
        </button>
        {resize && (
          <button
            title="Resize with arrow keys"
            aria-label="Resize"
            aria-description="Use arrow keys to resize by 10 pixels"
            onPointerDown={resize}
            className="resize"
            onKeyDown={(e) => {
              if (e.key.startsWith("Arrow")) e.preventDefault();
              if (e.key.startsWith("Arrow"))
                update(
                  {
                    width: Math.min(
                      800,
                      Math.max(
                        260,
                        n.width +
                          (e.key === "ArrowLeft"
                            ? -10
                            : e.key === "ArrowRight"
                              ? 10
                              : 0),
                      ),
                    ),
                    height: Math.min(
                      900,
                      Math.max(
                        185,
                        n.height +
                          (e.key === "ArrowUp"
                            ? -10
                            : e.key === "ArrowDown"
                              ? 10
                              : 0),
                      ),
                    ),
                  },
                  true,
                );
            }}
          >
            ◢
          </button>
        )}
      </div>
    </div>
  );
}
