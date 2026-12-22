import { Schema, type DOMOutputSpec, type Node } from "prosemirror-model";
import {
  NodeSelection,
  TextSelection,
  EditorState,
  type Command,
} from "prosemirror-state";
import { EditorView } from "prosemirror-view";
import { undo, redo, history } from "prosemirror-history";
import { keymap } from "prosemirror-keymap";
import { baseKeymap, setBlockType, toggleMark } from "prosemirror-commands";
import type { Block, Run } from "./data";
import { https, posterKey, videoUrl } from "./media";

function embedDOM(b: Block): DOMOutputSpec {
  if (b.type === "divider") return ["hr"];
  const src = b.image
    ? b.image + "-480.webp"
    : videoUrl(b.url)
      ? posterKey(b.url!)
      : "";
  const label =
    b.type === "download" ? "Download" : b.type === "video" ? "Reel" : b.type;
  const children: DOMOutputSpec[] = [["small", label + " · Edit"]];
  if (src) children.push(["img", { src, alt: b.alt || b.text }]);
  if (b.text) children.push(["strong", b.text]);
  if (b.detail) children.push(["div", b.detail]);
  return ["figure", { class: "embed", title: "Edit " + label }, ...children];
}
const schema = new Schema({
  nodes: {
    doc: { content: "block+" },
    paragraph: {
      group: "block",
      content: "text*",
      toDOM: () => ["p", 0],
      parseDOM: [{ tag: "p" }],
    },
    heading: {
      group: "block",
      content: "text*",
      toDOM: () => ["h2", 0],
      parseDOM: [{ tag: "h2" }],
    },
    bullet: {
      group: "block",
      content: "text*",
      toDOM: () => ["div", { class: "bullet" }, 0],
      parseDOM: [{ tag: "li" }, { tag: "div.bullet" }],
    },
    embed: {
      group: "block",
      atom: true,
      draggable: true,
      attrs: { block: {} },
      toDOM: (n) => embedDOM(n.attrs.block),
    },
    text: { group: "inline" },
  },
  marks: {
    bold: {
      toDOM: () => ["strong", 0],
      parseDOM: [{ tag: "strong" }, { tag: "b" }],
    },
    italic: { toDOM: () => ["em", 0], parseDOM: [{ tag: "em" }, { tag: "i" }] },
    link: {
      attrs: { href: {} },
      inclusive: false,
      toDOM: (m) => ["a", { href: m.attrs.href }, 0],
      parseDOM: [
        {
          tag: "a[href]",
          getAttrs: (el) => {
            const href = https(el.getAttribute("href") || "");
            return href ? { href } : false;
          },
        },
      ],
    },
  },
});
const { nodes, marks } = schema;
function read(b: Block) {
  if (!["paragraph", "heading", "bullet"].includes(b.type))
    return nodes.embed.create({ block: b });
  const runs: Run[] = b.runs || [{ text: b.text }];
  return schema.node(
    b.type,
    null,
    runs
      .filter((r) => r.text)
      .map((r) => {
        const style = [];
        if (r.bold) style.push(marks.bold.create());
        if (r.italic) style.push(marks.italic.create());
        if (r.href && https(r.href))
          style.push(marks.link.create({ href: r.href }));
        return schema.text(r.text, style);
      }),
  );
}
function write(doc: Node) {
  const blocks: Block[] = [];
  doc.forEach((n) => {
    if (n.type === nodes.embed) return blocks.push(n.attrs.block);
    const block: Block = { type: n.type.name, text: n.textContent };
    const runs: Run[] = [];
    n.forEach((child) => {
      const run: Run = { text: child.textContent };
      for (const m of child.marks) {
        if (m.type === marks.bold) run.bold = true;
        if (m.type === marks.italic) run.italic = true;
        if (m.type === marks.link) run.href = m.attrs.href;
      }
      runs.push(run);
    });
    if (runs.some((r) => r.bold || r.italic || r.href)) block.runs = runs;
    blocks.push(block);
  });
  return blocks;
}
export function compose(
  host: HTMLElement,
  blocks: Block[],
  change: (blocks: Block[]) => void,
  edit: (block: Block, pos: number) => void,
) {
  const bold = toggleMark(marks.bold),
    italic = toggleMark(marks.italic);
  const view = new EditorView(host, {
    state: EditorState.create({
      doc: schema.node(
        "doc",
        null,
        blocks.length ? blocks.map(read) : [nodes.paragraph.create()],
      ),
      plugins: [
        history(),
        keymap({
          "Mod-z": undo,
          "Shift-Mod-z": redo,
          "Mod-y": redo,
          "Mod-b": bold,
          "Mod-i": italic,
          Enter: (state, dispatch) => {
            const { $from } = state.selection;
            if ($from.parent.type !== nodes.bullet || $from.parent.content.size)
              return false;
            return setBlockType(nodes.paragraph)(state, dispatch);
          },
        }),
        keymap(baseKeymap),
      ],
    }),
    attributes: {
      role: "textbox",
      "aria-multiline": "true",
      "aria-label": "Article body",
    },
    handleClickOn(_view, _pos, node, nodePos) {
      if (node.type !== nodes.embed) return false;
      edit(node.attrs.block, nodePos);
      return true;
    },
    dispatchTransaction(tr) {
      view.updateState(view.state.apply(tr));
      if (tr.docChanged) change(write(view.state.doc));
      const { selection, storedMarks } = view.state;
      for (const key of ["bold", "italic", "heading", "bullet"]) {
        const on =
          key === "bold" || key === "italic"
            ? !!marks[key].isInSet(storedMarks || selection.$from.marks())
            : selection.$from.parent.type.name === key;
        document.getElementById(key)?.setAttribute("aria-pressed", String(on));
      }
    },
  });
  const run = (fn: Command) => {
    fn(view.state, view.dispatch);
    view.focus();
  };
  const toggle = (type: "heading" | "bullet") =>
    run(
      setBlockType(
        view.state.selection.$from.parent.type === nodes[type]
          ? nodes.paragraph
          : nodes[type],
      ),
    );
  return {
    destroy: () => view.destroy(),
    embeds(type: string) {
      const matches: { block: Block; pos: number }[] = [];
      view.state.doc.forEach((node, pos) => {
        if (node.type === nodes.embed && node.attrs.block.type === type)
          matches.push({ block: node.attrs.block, pos });
      });
      return matches;
    },
    commands: {
      bold: () => run(bold),
      italic: () => run(italic),
      heading: () => toggle("heading"),
      bullet: () => toggle("bullet"),
      undo: () => run(undo),
      redo: () => run(redo),
      link: () => {
        const { from, to } = view.state.selection;
        const value = prompt("HTTPS link (leave empty to remove)", "https://");
        if (value === null) return;
        if (!value)
          view.dispatch(view.state.tr.removeMark(from, to, marks.link));
        else {
          const href = https(value.trim());
          if (!href) return alert("Use a valid HTTPS link.");
          const mark = marks.link.create({ href });
          view.dispatch(
            from === to
              ? view.state.tr.replaceSelectionWith(
                  schema.text(href, [mark]),
                  false,
                )
              : view.state.tr.addMark(from, to, mark),
          );
        }
        view.focus();
      },
    },
    insert(b: Block, pos?: number, append = false) {
      const tr = view.state.tr;
      const node = read(b);
      if (pos !== undefined) tr.replaceWith(pos, pos + 1, node);
      else if (append) tr.insert(tr.doc.content.size, node);
      else if (tr.selection instanceof NodeSelection)
        tr.insert(tr.selection.to, node);
      else tr.replaceSelectionWith(node);
      if (!tr.doc.lastChild?.isTextblock)
        tr.insert(tr.doc.content.size, nodes.paragraph.create());
      if (pos === undefined) {
        // A block inserted at the end may leave a node selection on the
        // attachment. Place the caret after it for the next insert.
        let after = 0;
        tr.doc.forEach((child, offset) => {
          if (child === node) after = offset + child.nodeSize;
        });
        if (after) {
          const cursor = TextSelection.findFrom(tr.doc.resolve(after), 1, true);
          if (cursor) tr.setSelection(cursor);
        }
      }
      view.dispatch(tr.scrollIntoView());
      view.focus();
    },
    remove(pos: number) {
      view.dispatch(view.state.tr.delete(pos, pos + 1));
      view.focus();
    },
  };
}
