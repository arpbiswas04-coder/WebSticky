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
import { colorOrder, colorNames, palette, type Note } from "./model";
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
  return purify.sanitize(html, {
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
    ALLOWED_URI_REGEXP: /^https?:\/\//i,
  });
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
  n,
  close,
  move,
  resize,
  pinPosition,
  attach,
}: {
  n: Note;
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
    timer = useRef<number>(0);
  function flush() {
    clearTimeout(timer.current);
    const patch = pending.current;
    if (!Object.keys(patch).length) return;
    pending.current = {};
    save(n, patch).then(
      () => status("Saved"),
      () => {
        pending.current = { ...patch, ...pending.current };
        status("Save failed • Retry");
      },
    );
  }
  function update(p: Partial<Note>, fast = false) {
    Object.assign(pending.current, p);
    status("Saving…");
    clearTimeout(timer.current);
    if (fast) flush();
    else timer.current = window.setTimeout(flush, 280);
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
      attributes: { "aria-label": "Note body", role: "textbox" },
      transformPastedHTML: safe,
      handleClick: (_, _pos, e) => {
        const link = (e.target as Element).closest("a");
        if (link && /^https?:\/\//i.test(link.href)) {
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
    if (
      !pending.current.html &&
      editor &&
      !editor.isFocused &&
      editor.getHTML() !== n.html
    )
      editor.commands.setContent(safe(n.html), { emitUpdate: false });
    if (pending.current.title === undefined) setTitle(n.title);
  }, [n.html, n.title, editor]);
  useEffect(() => {
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", flush);
    return () => {
      flush();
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
          } else close?.();
        }
      }}
      onBlur={flush}
    >
      <div className="row head">
        {move && (
          <button
            title="Move with arrow keys"
            aria-label="Move"
            className="grip"
            onPointerDown={move}
            onKeyDown={(e) => {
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
          aria-pressed={menu}
          onClick={() => {
            setPanel(menu ? "write" : "details");
          }}
        >
          <Ellipsis />
        </button>
        <button
          title={close ? "Close" : "Minimize"}
          aria-label={close ? "Close" : "Minimize"}
          onClick={() => (close ? close() : update({ mini: true }, true))}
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
            if (!/^https?:\/\//i.test(href) || !URL.canParse(href)) return;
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
              {[
                ["Modern", "Serif", "Mono", "Handwritten"],
                ["Small", "Medium", "Large"],
                ["Plain", "Ruled", "Dots", "Grid"],
              ][i]!.map((value, j) => (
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
          <select
            aria-label="Reminder"
            value={n.alarm?.kind || ""}
            onChange={(e) =>
              update(
                {
                  alarm: e.target.value
                    ? {
                        kind: e.target.value as "time",
                        at: Date.now() + 3600000,
                        done: false,
                      }
                    : null,
                },
                true,
              )
            }
          >
            <option value="">No reminder</option>
            <option value="time">At time</option>
            <option value="visit">Next website visit</option>
            <option value="startup">Browser opens after</option>
          </select>
          {n.alarm && (
            <>
              {n.alarm.kind !== "visit" && (
                <input
                  type="datetime-local"
                  aria-label="When"
                  value={new Date(
                    n.alarm.at -
                      new Date(n.alarm.at).getTimezoneOffset() * 60000,
                  )
                    .toISOString()
                    .slice(0, 16)}
                  onChange={(e) => {
                    if (e.target.value)
                      update(
                        {
                          alarm: {
                            ...n.alarm!,
                            at: new Date(e.target.value).getTime(),
                            done: false,
                          },
                        },
                        true,
                      );
                  }}
                />
              )}
              <button
                onClick={() =>
                  update({ alarm: { ...n.alarm!, done: !n.alarm!.done } }, true)
                }
              >
                {n.alarm.done ? "Reopen" : "Complete"}
              </button>
              <button
                onClick={() =>
                  update(
                    {
                      alarm: {
                        kind: "time",
                        at: Date.now() + 600000,
                        done: false,
                      },
                    },
                    true,
                  )
                }
              >
                Snooze 10 min
              </button>
            </>
          )}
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
              close?.();
            }}
          >
            Archive
          </button>
          <button
            onClick={() => {
              if (confirm("Move to trash?")) {
                update({ trash: Date.now() }, true);
                close?.();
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
              onClick={() => setPanel("style")}
            >
              <Palette />
            </button>
          </>
        )}
        <button onClick={flush} role="status" title={state}>
          {state === "Saved" ? (
            <>
              <Check /> Saved
            </>
          ) : (
            state
          )}
        </button>
        {resize && (
          <button
            title="Resize with arrow keys"
            aria-label="Resize"
            onPointerDown={resize}
            className="resize"
            onKeyDown={(e) => {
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
