<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import { EditorView, basicSetup } from 'codemirror';
  import { keymap } from '@codemirror/view';
  import { EditorState, Prec } from '@codemirror/state';
  import { indentWithTab, moveLineUp, moveLineDown, copyLineDown, toggleComment } from '@codemirror/commands';
  import { highlightSelectionMatches } from '@codemirror/search';
  import { html, htmlLanguage } from '@codemirror/lang-html';
  import { css, cssLanguage } from '@codemirror/lang-css';
  import { javascript, javascriptLanguage } from '@codemirror/lang-javascript';
  import { autocompletion, completeFromList } from '@codemirror/autocomplete';
  import {
    JS_WEB_API_COMPLETIONS,
    CSS_MODERN_COMPLETIONS,
    HTML_TAILWIND_SVELTE_COMPLETIONS
  } from '../../lib/editorCompletions';
  import {
    smartAutoCloseTags,
    wrapSelectionWithTag,
    wrapJsSelection,
    colorSwatchPlugin
  } from '../../lib/editorEnhancements';

  interface CodeMirrorEditorProps {
    code: string;
    language: 'html' | 'css' | 'js' | 'ts';
    onChange?: (val: string) => void;
    onRun?: () => void;
    onPreview?: () => void;
    onHint?: () => void;
    onNext?: () => void;
    onPrev?: () => void;
    onShortcuts?: () => void;
  }

  let {
    code = '',
    language = 'html',
    onChange = (_val: string) => {},
    onRun = () => {},
    onPreview = () => {},
    onHint = () => {},
    onNext = () => {},
    onPrev = () => {},
    onShortcuts = () => {}
  }: CodeMirrorEditorProps = $props();

  let editorElement: HTMLDivElement | null = $state(null);
  let view: EditorView | null = null;

  function getLangExtension(lang: string) {
    if (lang === 'css') {
      return [
        css(),
        cssLanguage.data.of({
          autocomplete: completeFromList(CSS_MODERN_COMPLETIONS)
        }),
        colorSwatchPlugin
      ];
    }

    if (lang === 'js' || lang === 'ts') {
      return [
        javascript({ typescript: lang === 'ts' }),
        javascriptLanguage.data.of({
          autocomplete: completeFromList(JS_WEB_API_COMPLETIONS)
        })
      ];
    }

    return [
      html({ autoCloseTags: false, matchClosingTags: true }),
      htmlLanguage.data.of({
        autocomplete: completeFromList(HTML_TAILWIND_SVELTE_COMPLETIONS)
      }),
      smartAutoCloseTags,
      colorSwatchPlugin
    ];
  }

  function createEditor() {
    if (!editorElement) return;

    if (view) {
      view.destroy();
      view = null;
    }

    const customTheme = EditorView.theme({
      '&': {
        height: '100%',
        fontSize: 'inherit',
        fontFamily: "'JetBrains Mono', monospace",
      },
      '.cm-scroller': {
        overflow: 'auto',
      },
      '.cm-content': {
        padding: '12px 0',
      },
      '&.cm-focused': {
        outline: 'none',
      },
    });

    const updateListener = EditorView.updateListener.of((update) => {
      if (update.docChanged) {
        const val = update.state.doc.toString();
        onChange(val);
      }
    });

    // Custom studio keymap that works inside the editor
    const studioKeymap = Prec.highest(keymap.of([
      {
        key: 'Mod-Enter',
        run: () => {
          onRun();

          return true;
        }
      },
      {
        key: 'Shift-Enter',
        run: () => {
          onPreview();

          return true;
        }
      },
      {
        key: 'Alt-h',
        run: () => {
          onHint();

          return true;
        }
      },
      {
        key: 'Alt-H',
        run: () => {
          onHint();

          return true;
        }
      },
      {
        key: 'Alt-ArrowRight',
        run: () => {
          onNext();

          return true;
        }
      },
      {
        key: 'Alt-ArrowLeft',
        run: () => {
          onPrev();

          return true;
        }
      },
      {
        key: 'F1',
        run: () => {
          onShortcuts();

          return true;
        }
      },
      {
        key: 'Mod-/',
        run: () => {
          onShortcuts();

          return true;
        }
      },
      {
        key: 'Alt-w',
        run: (cmView) =>
          language === 'html'
            ? wrapSelectionWithTag(cmView)
            : language === 'js' || language === 'ts'
              ? wrapJsSelection(cmView)
              : false
      },
      {
        key: 'Alt-W',
        run: (cmView) =>
          language === 'html'
            ? wrapSelectionWithTag(cmView)
            : language === 'js' || language === 'ts'
              ? wrapJsSelection(cmView)
              : false
      },
      {
        key: 'Alt-/',
        run: toggleComment
      },
      {
        key: 'Alt-ArrowUp',
        run: moveLineUp
      },
      {
        key: 'Alt-ArrowDown',
        run: moveLineDown
      },
      {
        key: 'Shift-Alt-ArrowDown',
        run: copyLineDown
      },
      {
        key: 'Escape',
        run: (cmView) => {
          cmView.contentDOM.blur();

          return true;
        }
      }
    ]));

    const extensions = [
      studioKeymap,
      keymap.of([indentWithTab]),
      basicSetup,
      highlightSelectionMatches(),
      autocompletion({ activateOnTyping: true, maxRenderedOptions: 20 }),
      getLangExtension(language),
      customTheme,
      updateListener,
      EditorView.lineWrapping,
    ];

    const state = EditorState.create({
      doc: code,
      extensions,
    });

    view = new EditorView({
      state,
      parent: editorElement,
    });
  }

  let lastLanguage = $state<string>('');

  $effect(() => {
    const targetCode = code ?? '';
    const targetLang = language;

    if (!editorElement) return;

    if (!view || lastLanguage !== targetLang) {
      lastLanguage = targetLang;
      createEditor();

      return;
    }

    const currentDoc = view.state.doc.toString();

    if (currentDoc !== targetCode) {
      view.dispatch({
        changes: { from: 0, to: currentDoc.length, insert: targetCode }
      });
    }
  });

  onMount(() => {
    createEditor();
  });

  onDestroy(() => {
    if (view) {
      view.destroy();
      view = null;
    }
  });
</script>

<div bind:this={editorElement} class="w-full h-full min-h-[280px] bg-white border-2 border-ink shadow-brutal-sm overflow-hidden"></div>
