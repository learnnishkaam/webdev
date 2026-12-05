import { EditorSelection, RangeSetBuilder } from '@codemirror/state';
import { Decoration, EditorView, ViewPlugin, WidgetType, type DecorationSet, type ViewUpdate } from '@codemirror/view';

const VOID_HTML_TAGS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input',
  'link', 'meta', 'param', 'source', 'track', 'wbr'
]);

/**
 * Extracts the opening tag name if the text before cursor ends with an unclosed `<tag ...`
 * (excluding closing tags `</...` and void/self-closing tags).
 */
export function extractOpenTagName(textBeforeCursor: string): string | null {
  const match = textBeforeCursor.match(/<([a-zA-Z][a-zA-Z0-9-]*)(?:\s[^<>]*)?$/);

  if (!match) return null;

  const full = match[0];

  if (full.endsWith('/')) return null;

  const tagName = match[1];

  if (VOID_HTML_TAGS.has(tagName.toLowerCase())) return null;

  return tagName;
}

/**
 * Only auto-insert `</tag>` when the cursor is followed by whitespace, `<`, or end-of-line.
 * When placed immediately before existing text (e.g. `<strong>hello`), skip auto-closing
 * so the user can enclose the existing text without deleting a premature closing tag.
 */
export function shouldAutoCloseTag(textAfterCursor: string): boolean {
  if (!textAfterCursor || textAfterCursor.length === 0) return true;

  const nextChar = textAfterCursor[0];

  return /\s/.test(nextChar) || nextChar === '<';
}

/**
 * Smart HTML auto-close input handler: inserts `</tag>` on `>` only when not directly
 * preceding existing text.
 */
export const smartAutoCloseTags = EditorView.inputHandler.of((view, from, to, text) => {
  if (text !== '>' || from !== to) return false;

  const doc = view.state.doc;
  const line = doc.lineAt(from);
  const before = line.text.slice(0, from - line.from);
  const after = line.text.slice(from - line.from);

  const tagName = extractOpenTagName(before);

  if (!tagName || !shouldAutoCloseTag(after)) {
    return false;
  }

  const closeTag = `</${tagName}>`;

  view.dispatch({
    changes: { from, to, insert: `>${closeTag}` },
    selection: EditorSelection.cursor(from + 1)
  });

  return true;
});

/**
 * Wraps the current selection (or word at cursor) in `<span>...</span>` and selects both
 * opening and closing tag names with multi-cursor so typing renames both simultaneously.
 */
export function wrapSelectionWithTag(view: EditorView): boolean {
  const main = view.state.selection.main;
  let from = main.from;
  let to = main.to;

  if (from === to) {
    const word = view.state.wordAt(from);

    if (word) {
      from = word.from;
      to = word.to;
    }
  }

  const selectedText = view.state.sliceDoc(from, to);
  const defaultTag = 'span';
  const openTag = `<${defaultTag}>`;
  const closeTag = `</${defaultTag}>`;
  const wrapped = `${openTag}${selectedText}${closeTag}`;

  const openNameStart = from + 1;
  const openNameEnd = openNameStart + defaultTag.length;
  const closeNameStart = from + openTag.length + selectedText.length + 2;
  const closeNameEnd = closeNameStart + defaultTag.length;

  view.dispatch({
    changes: { from, to, insert: wrapped },
    selection: EditorSelection.create([
      EditorSelection.range(openNameStart, openNameEnd),
      EditorSelection.range(closeNameStart, closeNameEnd)
    ])
  });

  return true;
}

/**
 * Wraps the selected JS/TS expression in `console.log(...)` (single-line) or
 * `try { ... } catch (err) { ... }` (multi-line) on Alt+W.
 */
export function wrapJsSelection(view: EditorView): boolean {
  const main = view.state.selection.main;
  let from = main.from;
  let to = main.to;

  if (from === to) {
    const word = view.state.wordAt(from);

    if (!word) return false;

    from = word.from;
    to = word.to;
  }

  const selected = view.state.sliceDoc(from, to);

  if (selected.includes('\n')) {
    const wrapped = `try {\n  ${selected.replace(/\n/g, '\n  ')}\n} catch (err) {\n  console.error(err);\n}`;
    view.dispatch({
      changes: { from, to, insert: wrapped },
      selection: EditorSelection.cursor(from + wrapped.length)
    });

    return true;
  }

  const wrapped = `console.log(${selected})`;
  view.dispatch({
    changes: { from, to, insert: wrapped },
    selection: EditorSelection.cursor(from + wrapped.length)
  });

  return true;
}

class ColorSwatchWidget extends WidgetType {
  readonly color: string;

  constructor(color: string) {
    super();
    this.color = color;
  }

  eq(other: ColorSwatchWidget): boolean {
    return other.color === this.color;
  }

  toDOM(): HTMLElement {
    const span = document.createElement('span');
    span.style.display = 'inline-block';
    span.style.width = '10px';
    span.style.height = '10px';
    span.style.borderRadius = '2px';
    span.style.marginRight = '4px';
    span.style.verticalAlign = 'middle';
    span.style.border = '1px solid rgba(15, 23, 42, 0.3)';
    span.style.backgroundColor = this.color;
    span.setAttribute('aria-hidden', 'true');

    return span;
  }
}

const COLOR_LITERAL_RE = /#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b|rgba?\([^)]+\)|hsla?\([^)]+\)/g;

function buildColorDecorations(view: EditorView): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>();

  for (const { from, to } of view.visibleRanges) {
    const text = view.state.sliceDoc(from, to);
    COLOR_LITERAL_RE.lastIndex = 0;
    let match: RegExpExecArray | null = COLOR_LITERAL_RE.exec(text);

    while (match !== null) {
      const pos = from + match.index;
      builder.add(pos, pos, Decoration.widget({ widget: new ColorSwatchWidget(match[0]), side: -1 }));
      match = COLOR_LITERAL_RE.exec(text);
    }
  }

  return builder.finish();
}

/**
 * Renders inline color preview swatches next to hex, rgb(), and hsl() literals in CSS/HTML.
 */
export const colorSwatchPlugin = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;

    constructor(view: EditorView) {
      this.decorations = buildColorDecorations(view);
    }

    update(update: ViewUpdate) {
      if (update.docChanged || update.viewportChanged) {
        this.decorations = buildColorDecorations(update.view);
      }
    }
  },
  {
    decorations: (v) => v.decorations
  }
);
