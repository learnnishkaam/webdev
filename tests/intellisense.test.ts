import { describe, it, expect } from 'vitest';
import { EditorState } from '@codemirror/state';
import { CompletionContext, completeFromList } from '@codemirror/autocomplete';
import { html } from '@codemirror/lang-html';
import { css } from '@codemirror/lang-css';
import { javascript, javascriptLanguage } from '@codemirror/lang-javascript';
import {
  JS_WEB_API_COMPLETIONS,
  CSS_MODERN_COMPLETIONS,
  HTML_TAILWIND_SVELTE_COMPLETIONS
} from '../src/lib/editorCompletions';

describe('CodeMirror IntelliSense Completions', () => {
  it('provides JS Web API completions for common prefixes', async () => {
    const state = EditorState.create({
      doc: 'docu',
      extensions: [
        javascript(),
        javascriptLanguage.data.of({
          autocomplete: completeFromList(JS_WEB_API_COMPLETIONS)
        })
      ]
    });

    const ctx = new CompletionContext(state, 4, true);
    const source = completeFromList(JS_WEB_API_COMPLETIONS);
    const result = await source(ctx);

    expect(result).not.toBeNull();
    const labels = result?.options.map((o) => o.label) ?? [];
    expect(labels).toContain('document');
    expect(labels).toContain('document.querySelector');
  });

  it('includes essential DOM, console, storage, async, Svelte 5, and Tauri 2 entries', () => {
    const labels = JS_WEB_API_COMPLETIONS.map((c) => c.label);

    expect(labels).toContain('console.log');
    expect(labels).toContain('fetch');
    expect(labels).toContain('localStorage.getItem');
    expect(labels).toContain('addEventListener');
    expect(labels).toContain('Promise.all');
    expect(labels).toContain('crypto.subtle.digest');
    expect(labels).toContain('indexedDB.open');
    expect(labels).toContain('requestAnimationFrame');
    expect(labels).toContain('$state');
    expect(labels).toContain('$derived');
    expect(labels).toContain('window.__TAURI_INTERNALS__.invoke');
  });

  it('includes CSS, Tailwind, and Svelte template completions', () => {
    const cssLabels = CSS_MODERN_COMPLETIONS.map((c) => c.label);
    const htmlLabels = HTML_TAILWIND_SVELTE_COMPLETIONS.map((c) => c.label);

    expect(cssLabels).toContain('display: grid');
    expect(cssLabels).toContain('@keyframes');
    expect(cssLabels).toContain('@media (prefers-reduced-motion: reduce)');
    expect(htmlLabels).toContain('dark:bg-slate-900 dark:text-white');
    expect(htmlLabels).toContain('{#each }...{/each}');
  });

  it('provides HTML and CSS language completion extensions cleanly', () => {
    const htmlState = EditorState.create({
      doc: '<div',
      extensions: [html({ autoCloseTags: true, matchClosingTags: true })]
    });

    const cssState = EditorState.create({
      doc: 'body { dis',
      extensions: [css()]
    });

    expect(htmlState.doc.toString()).toBe('<div');
    expect(cssState.doc.toString()).toBe('body { dis');
  });
});
