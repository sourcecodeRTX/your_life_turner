import {
  Fragment,
  Schema,
  Slice,
  type DOMOutputSpec,
  type Node,
} from "prosemirror-model";
import {
  NodeSelection,
  TextSelection,
  EditorState,
  type Command,
} from "prosemirror-state";
import { EditorView } from "prosemirror-view";
import { undo, redo, history } from "prosemirror-history";
import { keymap } from "prosemirror-keymap";
import {
  baseKeymap,
  setBlockType,
  splitBlockAs,
  toggleMark,
} from "prosemirror-commands";
import type { Block, Run } from "./data";
import { https, posterKey, videoUrl } from "./media";

function embedDOM(b: Block): DOMOutputSpec {
  if (b.type === "divider") return ["hr"];
  const src =
    b.type === "image" && b.image
      ? b.image + "-480.webp"
      : videoUrl(b.url)
        ? posterKey(b.url!)
        : "";
  const children: DOMOutputSpec[] = [];
  if (src) children.push(["img", { src, alt: b.alt || b.text }]);
  if (b.text) children.push(["strong", b.text]);
  if (b.detail) children.push(["div", b.detail]);
  return ["figure", { class: "embed" }, ...children];
}

function alignAttr(el: HTMLElement | string) {
  if (typeof el === "string") return { align: null };
  return {
    align:
      el.classList.contains("justify") || el.style.textAlign === "justify"
        ? "justify"
        : null,
  };
}

const schema = new Schema({
  nodes: {
    doc: { content: "block+" },
    paragraph: {
      group: "block",
      content: "text*",
      attrs: { align: { default: null } },
      toDOM: (n) => [
        "p",
        n.attrs.align === "justify" ? { class: "justify" } : {},
        0,
      ],
      parseDOM: [{ tag: "p", getAttrs: alignAttr }],
    },
    heading: {
      group: "block",
      content: "text*",
      toDOM: () => ["h2", 0],
      parseDOM: [{ tag: "h1" }, { tag: "h2" }, { tag: "h3" }, { tag: "h4" }],
    },
    bullet: {
      group: "block",
      content: "text*",
      attrs: { align: { default: null } },
      toDOM: (n) => [
        "div",
        {
          class: n.attrs.align === "justify" ? "bullet justify" : "bullet",
        },
        0,
      ],
      parseDOM: [
        { tag: "li", getAttrs: alignAttr },
        { tag: "div.bullet", getAttrs: alignAttr },
      ],
    },
    prompt: {
      group: "block",
      content: "text*",
      marks: "",
      toDOM: () => ["pre", 0],
      parseDOM: [{ tag: "pre" }],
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
      parseDOM: [
        { tag: "strong" },
        {
          tag: "b",
          getAttrs: (el) =>
            typeof el !== "string" &&
            (el.style.fontWeight === "normal" || el.style.fontWeight === "400")
              ? false
              : null,
        },
      ],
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
            if (typeof el === "string") return false;
            const href = https(el.getAttribute("href") || "");
            return href ? { href } : false;
          },
        },
      ],
    },
  },
});
const { nodes, marks } = schema;

const plainBulletLine = /^[\s\u00a0]*(?:[•◦▪‣⁃]|[-*])[\s\u00a0]+(.+)$/;
const htmlBulletGlyph = /^[\s\u00a0]*(?:[•◦▪‣⁃·]|[-*][\s\u00a0]+)[\s\u00a0]*/;
const standaloneBulletGlyph = /^[\s\u00a0]*[•◦▪‣⁃·][\s\u00a0]*$/;

function cleanPastedHTML(raw: string) {
  const doc = new window.DOMParser().parseFromString(raw, "text/html");
  for (const bad of doc.querySelectorAll("script,style,meta,link")) bad.remove();

  // Convert Docs/Word pseudo-list paragraphs into semantic <li> before normalizing.
  for (const el of doc.querySelectorAll(
    '[role="listitem"], p[class*="MsoListParagraph"], div[class*="MsoListParagraph"]',
  )) {
    const li = doc.createElement("li");
    while (el.firstChild) li.appendChild(el.firstChild);
    el.replaceWith(li);
  }

  // Flatten nested lists in document order so nested items never split parent bullets.
  let nested = doc.querySelector("li ul, li ol");
  while (nested) {
    const parentLi = nested.closest("li");
    const hostList = parentLi?.parentElement;
    if (!parentLi || !hostList) break;
    const items = [...nested.children].filter((c) => c.tagName === "LI");
    nested.remove();
    let anchor: ChildNode = parentLi;
    for (const item of items) {
      hostList.insertBefore(item, anchor.nextSibling);
      anchor = item;
    }
    nested = doc.querySelector("li ul, li ol");
  }

  // Unwrap <p>/<div>/<h*> inside <li> so DOMParser doesn't emit an empty bullet above a paragraph.
  for (const li of [...doc.querySelectorAll("li")]) {
    for (const wrap of [
      ...li.querySelectorAll("p, div, h1, h2, h3, h4, h5, h6, blockquote"),
    ]) {
      const parent = wrap.parentNode;
      if (!parent) continue;
      const prev = wrap.previousSibling;
      const hasPrev =
        prev &&
        ((prev.nodeType === 3 && !!prev.nodeValue?.trim()) ||
          (prev.nodeType === 1 && !(prev as Element).matches("br")));
      if (hasPrev && wrap.textContent?.trim()) {
        parent.insertBefore(doc.createTextNode(" "), wrap);
      }
      while (wrap.firstChild) parent.insertBefore(wrap.firstChild, wrap);
      wrap.remove();
    }

    const walker = doc.createTreeWalker(li, NodeFilter.SHOW_TEXT);
    const first = walker.nextNode() as Text | null;
    if (first?.nodeValue) {
      if (standaloneBulletGlyph.test(first.nodeValue)) {
        const next = walker.nextNode() as Text | null;
        first.remove();
        if (next?.nodeValue) {
          next.nodeValue = next.nodeValue.replace(/^[\s\u00a0]+/, "");
        }
      } else {
        first.nodeValue = first.nodeValue.replace(htmlBulletGlyph, "");
      }
    }
    if (!li.textContent?.replace(/[\s\u00a0]+/g, "")) li.remove();
  }

  for (const list of doc.querySelectorAll("ul, ol")) {
    for (const child of [...list.childNodes]) {
      if (child.nodeType === 3 && !child.nodeValue?.trim()) child.remove();
    }
  }
  return doc.body.innerHTML;
}

function read(b: Block) {
  if (!["paragraph", "heading", "bullet", "prompt"].includes(b.type))
    return nodes.embed.create({ block: b });
  const runs: Run[] = b.runs || [{ text: b.text }];
  const attrs =
    b.type === "paragraph" || b.type === "bullet"
      ? { align: b.align === "justify" ? "justify" : null }
      : null;
  return schema.node(
    b.type,
    attrs,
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
    if (
      (n.type === nodes.paragraph || n.type === nodes.bullet) &&
      n.attrs.align === "justify"
    ) {
      block.align = "justify";
    }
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

function blockAlignTargets(doc: Node, from: number, to: number) {
  const targets: Array<{ pos: number; node: Node }> = [];
  doc.nodesBetween(from, to, (node, pos) => {
    if (node.type === nodes.paragraph || node.type === nodes.bullet) {
      targets.push({ pos, node });
      return false;
    }
    return node.type === nodes.doc;
  });
  return targets;
}

export function compose(
  host: HTMLElement,
  blocks: Block[],
  change: (blocks: Block[]) => void,
) {
  const bold = toggleMark(marks.bold),
    italic = toggleMark(marks.italic);

  function syncToolbar(state: EditorState) {
    const { selection, storedMarks, doc } = state;
    for (const key of ["bold", "italic", "heading", "bullet", "prompt"]) {
      const on =
        key === "bold" || key === "italic"
          ? !!marks[key].isInSet(storedMarks || selection.$from.marks())
          : selection.$from.parent.type.name === key;
      document.getElementById(key)?.setAttribute("aria-pressed", String(on));
    }
    const selTargets = blockAlignTargets(doc, selection.from, selection.to);
    const allTargets = blockAlignTargets(doc, 0, doc.content.size);
    document
      .getElementById("justify")
      ?.setAttribute(
        "aria-pressed",
        String(
          selTargets.length > 0 &&
            selTargets.every((t) => t.node.attrs.align === "justify"),
        ),
      );
    document
      .getElementById("justifyAll")
      ?.setAttribute(
        "aria-pressed",
        String(
          allTargets.length > 0 &&
            allTargets.every((t) => t.node.attrs.align === "justify"),
        ),
      );
  }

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
            if ($from.parent.type === nodes.bullet && !$from.parent.content.size) {
              return setBlockType(nodes.paragraph, {
                align: $from.parent.attrs.align ?? null,
              })(state, dispatch);
            }
            if (
              $from.parent.type === nodes.bullet ||
              $from.parent.type === nodes.paragraph
            ) {
              return splitBlockAs((node) => ({
                type: node.type,
                attrs: { align: node.attrs.align ?? null },
              }))(state, dispatch);
            }
            return false;
          },
          Backspace: (state, dispatch) => {
            const { $from, empty } = state.selection;
            if (
              empty &&
              $from.parent.type === nodes.bullet &&
              $from.parentOffset === 0 &&
              !$from.parent.content.size
            ) {
              return setBlockType(nodes.paragraph, {
                align: $from.parent.attrs.align ?? null,
              })(state, dispatch);
            }
            return false;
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
    transformPastedHTML: (html) => cleanPastedHTML(html),
    clipboardTextParser: (text, $context) => {
      const lines = text.replace(/\r\n?/g, "\n").split("\n");
      const activeMarks = $context.marks();
      const align =
        $context.parent.attrs.align === "justify" ? "justify" : null;
      if (lines.length === 1) {
        const line = lines[0];
        if (!line) return Slice.empty;
        const bulletMatch =
          $context.parent.content.size === 0 && plainBulletLine.exec(line);
        if (bulletMatch) {
          return new Slice(
            Fragment.from(
              nodes.bullet.create(
                { align },
                schema.text(bulletMatch[1].trimStart(), activeMarks),
              ),
            ),
            0,
            0,
          );
        }
        return new Slice(
          Fragment.from(
            nodes.paragraph.create({ align }, schema.text(line, activeMarks)),
          ),
          1,
          1,
        );
      }
      const parsedBlocks: Node[] = [];
      for (const line of lines) {
        if (!line.trim()) continue;
        const h = /^#{1,4}\s+(.+)$/.exec(line.trim());
        const m = plainBulletLine.exec(line);
        if (h) {
          parsedBlocks.push(
            nodes.heading.create(null, schema.text(h[1].trim(), activeMarks)),
          );
        } else if (m) {
          parsedBlocks.push(
            nodes.bullet.create(
              { align },
              schema.text(m[1].trimStart(), activeMarks),
            ),
          );
        } else {
          parsedBlocks.push(
            nodes.paragraph.create({ align }, schema.text(line, activeMarks)),
          );
        }
      }
      if (!parsedBlocks.length) return Slice.empty;
      const openStart = parsedBlocks[0].type === nodes.paragraph ? 1 : 0;
      const openEnd =
        parsedBlocks.at(-1)!.type === nodes.paragraph ? 1 : 0;
      return new Slice(Fragment.from(parsedBlocks), openStart, openEnd);
    },
    handlePaste(view, _event, slice) {
      const { state } = view;
      const { $from, $to } = state.selection;
      const first = slice.content.firstChild;
      if (!first || !$from.sameParent($to)) return false;

      const emptyCurrent =
        $from.parent.content.size === 0 &&
        ($from.parent.type === nodes.paragraph ||
          $from.parent.type === nodes.bullet);
      const inheritAlign =
        $from.parent.attrs.align === "justify" ? "justify" : null;

      let content = slice.content;
      if (emptyCurrent && inheritAlign) {
        const mapped: Node[] = [];
        content.forEach((child) => {
          if (
            (child.type === nodes.paragraph || child.type === nodes.bullet) &&
            !child.attrs.align
          ) {
            mapped.push(
              child.type.create(
                { ...child.attrs, align: inheritAlign },
                child.content,
                child.marks,
              ),
            );
          } else {
            mapped.push(child);
          }
        });
        content = Fragment.from(mapped);
      }

      if (
        emptyCurrent &&
        (first.type === nodes.bullet ||
          first.type === nodes.heading ||
          content.childCount > 1)
      ) {
        const tr = state.tr.replaceRange(
          $from.before(),
          $from.after(),
          new Slice(content, 0, 0),
        );
        view.dispatch(tr.scrollIntoView());
        return true;
      }

      if (
        first.type === nodes.bullet &&
        slice.content.childCount > 1 &&
        ($from.parent.type === nodes.paragraph ||
          $from.parent.type === nodes.bullet) &&
        $from.parentOffset === $from.parent.content.size
      ) {
        const tr = state.tr.insert($from.after(), content);
        const endPos = $from.after() + content.size;
        tr.setSelection(TextSelection.near(tr.doc.resolve(endPos), -1));
        view.dispatch(tr.scrollIntoView());
        return true;
      }
      return false;
    },
    dispatchTransaction(tr) {
      view.updateState(view.state.apply(tr));
      if (tr.docChanged) change(write(view.state.doc));
      syncToolbar(view.state);
    },
  });

  syncToolbar(view.state);

  const run = (fn: Command) => {
    fn(view.state, view.dispatch);
    view.focus();
  };
  const toggle = (type: "heading" | "bullet" | "prompt") => {
    const { $from } = view.state.selection;
    const target =
      $from.parent.type === nodes[type] ? nodes.paragraph : nodes[type];
    const attrs =
      target === nodes.paragraph || target === nodes.bullet
        ? { align: $from.parent.attrs.align ?? null }
        : null;
    run(setBlockType(target, attrs));
  };
  const toggleJustify = (all: boolean) => {
    const { state, dispatch } = view;
    const { from, to } = state.selection;
    const targets = all
      ? blockAlignTargets(state.doc, 0, state.doc.content.size)
      : blockAlignTargets(state.doc, from, to);
    if (!targets.length) {
      view.focus();
      return;
    }
    const nextAlign = targets.every((t) => t.node.attrs.align === "justify")
      ? null
      : "justify";
    const tr = state.tr;
    for (const t of targets) {
      if (t.node.attrs.align !== nextAlign) {
        tr.setNodeMarkup(t.pos, undefined, {
          ...t.node.attrs,
          align: nextAlign,
        });
      }
    }
    if (tr.steps.length) dispatch(tr);
    view.focus();
  };

  return {
    destroy: () => view.destroy(),
    commands: {
      bold: () => run(bold),
      italic: () => run(italic),
      heading: () => toggle("heading"),
      bullet: () => toggle("bullet"),
      prompt: () => toggle("prompt"),
      justify: () => toggleJustify(false),
      justifyAll: () => toggleJustify(true),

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
    insert(b: Block) {
      const tr = view.state.tr;
      const node = read(b);
      if (tr.selection instanceof NodeSelection)
        tr.insert(tr.selection.to, node);
      else tr.replaceSelectionWith(node);
      if (!tr.doc.lastChild?.isTextblock)
        tr.insert(tr.doc.content.size, nodes.paragraph.create());
      // Move the caret past the image so writing can continue.
      let after = 0;
      tr.doc.forEach((child, offset) => {
        if (child === node) after = offset + child.nodeSize;
      });
      if (after) {
        const cursor = TextSelection.findFrom(tr.doc.resolve(after), 1, true);
        if (cursor) tr.setSelection(cursor);
      }
      view.dispatch(tr.scrollIntoView());
      view.focus();
    },
  };
}
