import { describe, it, expect } from 'vitest';
import { EditorSelection, EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import {
  extractOpenTagName,
  shouldAutoCloseTag,
  wrapSelectionWithTag,
  wrapJsSelection,
  colorSwatchPlugin
} from '../src/lib/editorEnhancements';

describe('Smart HTML Auto-Close & Tag Wrapping', () => {
  it('extracts opening tag names while ignoring closing, self-closing, and void tags', () => {
    expect(extractOpenTagName('<strong')).toBe('strong');
    expect(extractOpenTagName('  <div class="card"')).toBe('div');
    expect(extractOpenTagName('</strong')).toBeNull();
    expect(extractOpenTagName('<img src="a.png" /')).toBeNull();
    expect(extractOpenTagName('<br')).toBeNull();
  });

  it('skips auto-closing when cursor is directly before existing text', () => {
    expect(shouldAutoCloseTag('hello world')).toBe(false);
    expect(shouldAutoCloseTag('text')).toBe(false);
    expect(shouldAutoCloseTag('')).toBe(true);
    expect(shouldAutoCloseTag('   ')).toBe(true);
    expect(shouldAutoCloseTag('</div>')).toBe(true);
  });

  it('wraps selected text in <span>...</span> with synchronized multi-cursor tag selection', () => {
    const state = EditorState.create({
      doc: 'hello world',
      selection: EditorSelection.range(0, 5),
      extensions: [EditorState.allowMultipleSelections.of(true)]
    });

    const view = new EditorView({ state });
    const handled = wrapSelectionWithTag(view);

    expect(handled).toBe(true);
    expect(view.state.doc.toString()).toBe('<span>hello</span> world');
    expect(view.state.selection.ranges).toHaveLength(2);

    // Typing "strong" replaces both opening and closing "span" simultaneously
    view.dispatch(view.state.replaceSelection('strong'));
    expect(view.state.doc.toString()).toBe('<strong>hello</strong> world');

    view.destroy();
  });

  it('wraps single-line JS selection in console.log() and multi-line in try/catch', () => {
    const single = new EditorView({
      state: EditorState.create({
        doc: 'user.name',
        selection: EditorSelection.range(0, 9)
      })
    });

    expect(wrapJsSelection(single)).toBe(true);
    expect(single.state.doc.toString()).toBe('console.log(user.name)');
    single.destroy();

    const multi = new EditorView({
      state: EditorState.create({
        doc: 'const a = 1;\nfetchData();',
        selection: EditorSelection.range(0, 25)
      })
    });

    expect(wrapJsSelection(multi)).toBe(true);
    expect(multi.state.doc.toString()).toContain('try {');
    expect(multi.state.doc.toString()).toContain('catch (err)');
    multi.destroy();
  });

  it('decorates CSS color literals with inline swatch widgets', () => {
    const view = new EditorView({
      state: EditorState.create({
        doc: '.btn { color: #E34F26; background: rgb(15, 23, 42); }',
        extensions: [colorSwatchPlugin]
      })
    });

    const decos = view.plugin(colorSwatchPlugin)?.decorations;
    expect(decos?.size).toBe(2);
    view.destroy();
  });
});
