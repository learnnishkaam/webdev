<script lang="ts">
  import { X, Sparkles, Code2, Keyboard } from '@lucide/svelte';

  interface EditorFeaturesModalProps {
    isOpen?: boolean;
    onClose?: () => void;
  }

  let { isOpen = false, onClose = () => {} }: EditorFeaturesModalProps = $props();

  const editingItems = [
    { keys: ['Alt', 'W'], title: 'Smart Wrap', desc: 'HTML: wraps in <span> with multi-cursor rename. JS/TS: wraps in console.log() or try/catch.' },
    { keys: ['>'], title: 'Smart Auto-Close', desc: 'Closes HTML tags automatically unless typing directly before existing text.' },
    { keys: ['Alt', '/'], title: 'Toggle Comment', desc: 'Comment or uncomment the current line or selection.' },
    { keys: ['Tab'], title: 'Indent / Outdent', desc: 'Indent lines with Tab or outdent with Shift + Tab.' }
  ];

  const navigationItems = [
    { keys: ['Alt', '↑ / ↓'], title: 'Move Line', desc: 'Shift the active line or selection up or down.' },
    { keys: ['Shift', 'Alt', '↓'], title: 'Duplicate Line', desc: 'Copy the current line directly below.' },
    { keys: ['Ctrl', 'F'], title: 'Find & Replace', desc: 'Search and replace within the active file (⌘ + F on macOS).' },
    { keys: ['Ctrl', 'Enter'], title: 'Run Code', desc: 'Execute code / run exercise verification tests.' }
  ];

  const smartFeatures = [
    { name: 'Multi-Domain IntelliSense', detail: 'Completions for HTML, CSS, Tailwind, JS/TS, Web Crypto, IndexedDB, Svelte 5 Runes, and Tauri 2 IPC.' },
    { name: 'Inline Color Swatches', detail: 'Live color preview boxes rendered beside hex, rgb(), and hsl() values.' },
    { name: 'Selection Highlight', detail: 'Selecting a variable or tag highlights all matching occurrences.' }
  ];

  function handleKeyDown(e: KeyboardEvent) {
    if (isOpen && e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  }
</script>

<svelte:window onkeydown={handleKeyDown} />

{#if isOpen}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    onclick={onClose}
    class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
  >
    <div
      tabindex="-1"
      onclick={(e) => e.stopPropagation()}
      class="w-full max-w-lg bg-white border-2 border-b-4 border-slate-300 rounded-2xl shadow-2xl overflow-hidden outline-none"
      role="dialog"
      aria-modal="true"
      aria-labelledby="editor-features-title"
    >
      <!-- Header -->
      <div class="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between">
        <div class="flex items-center gap-2 text-xs font-mono font-black uppercase tracking-wider" id="editor-features-title">
          <Code2 size={16} class="text-amber-400" />
          <span>Code Editor Features &amp; Shortcuts</span>
        </div>
        <button
          type="button"
          data-sound="tick"
          onclick={onClose}
          class="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
          aria-label="Close editor features"
        >
          <X size={15} />
        </button>
      </div>

      <!-- Body -->
      <div class="p-5 space-y-5 max-h-[75vh] overflow-y-auto">
        <!-- Editing & Smart Shortcuts -->
        <div>
          <div class="flex items-center gap-1.5 text-[11px] font-mono font-black uppercase tracking-wider text-slate-500 mb-2">
            <Keyboard size={13} />
            <span>Editing &amp; Wrapping</span>
          </div>
          <div class="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
            {#each editingItems as item (item.title)}
              <div class="px-3.5 py-2.5 flex items-start justify-between gap-3 bg-white">
                <div class="min-w-0">
                  <div class="text-xs font-bold text-slate-900">{item.title}</div>
                  <div class="text-[11px] text-slate-500 leading-snug mt-0.5">{item.desc}</div>
                </div>
                <div class="flex items-center gap-1 shrink-0 mt-0.5">
                  {#each item.keys as k}
                    <kbd class="px-1.5 py-0.5 rounded border border-slate-300 bg-slate-100 text-[10px] font-mono font-bold text-slate-800">{k}</kbd>
                  {/each}
                </div>
              </div>
            {/each}
          </div>
        </div>

        <!-- Line Navigation -->
        <div>
          <div class="text-[11px] font-mono font-black uppercase tracking-wider text-slate-500 mb-2">
            Navigation &amp; Execution
          </div>
          <div class="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
            {#each navigationItems as item (item.title)}
              <div class="px-3.5 py-2 flex items-center justify-between gap-3 bg-white">
                <div class="min-w-0">
                  <div class="text-xs font-bold text-slate-900">{item.title}</div>
                  <div class="text-[11px] text-slate-500">{item.desc}</div>
                </div>
                <div class="flex items-center gap-1 shrink-0">
                  {#each item.keys as k}
                    <kbd class="px-1.5 py-0.5 rounded border border-slate-300 bg-slate-100 text-[10px] font-mono font-bold text-slate-800">{k}</kbd>
                  {/each}
                </div>
              </div>
            {/each}
          </div>
        </div>

        <!-- Built-in Capabilities -->
        <div>
          <div class="flex items-center gap-1.5 text-[11px] font-mono font-black uppercase tracking-wider text-slate-500 mb-2">
            <Sparkles size={13} class="text-amber-500" />
            <span>Built-in Intelligence</span>
          </div>
          <div class="space-y-2">
            {#each smartFeatures as feat (feat.name)}
              <div class="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200">
                <div class="text-xs font-bold text-slate-900">{feat.name}</div>
                <div class="text-[11px] text-slate-600 mt-0.5">{feat.detail}</div>
              </div>
            {/each}
          </div>
        </div>
      </div>

      <!-- Footer -->
      <div class="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end">
        <button
          type="button"
          onclick={onClose}
          class="px-4 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer transition-colors"
        >
          Close
        </button>
      </div>
    </div>
  </div>
{/if}
