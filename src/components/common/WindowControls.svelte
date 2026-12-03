<script lang="ts">
  import { Minus, Square, X } from '@lucide/svelte';

  const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

  interface TauriWindow extends Window {
    __TAURI_INTERNALS__?: {
      invoke: (c: string, args: { label: string }) => Promise<void>;
    };
  }

  function invokeWindow(cmd: string) {
    // SAFETY: Tauri injects __TAURI_INTERNALS__ on the browser window in desktop builds.
    const internals = (window as TauriWindow).__TAURI_INTERNALS__;

    internals?.invoke(`plugin:window|${cmd}`, { label: 'main' }).catch(() => {});
  }
</script>

{#if isTauri}
  <div class="flex items-center gap-1 ml-2 pl-2 border-l-2 border-slate-200 shrink-0">
    <button
      type="button"
      onclick={() => invokeWindow('minimize')}
      class="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
      title="Minimize"
      aria-label="Minimize window"
    >
      <Minus size={14} />
    </button>
    <button
      type="button"
      onclick={() => invokeWindow('toggle_maximize')}
      class="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
      title="Maximize / Restore"
      aria-label="Maximize or restore window"
    >
      <Square size={12} />
    </button>
    <button
      type="button"
      data-sound="tick"
      onclick={() => invokeWindow('close')}
      class="w-7 h-7 rounded-lg bg-slate-100 hover:bg-red-500 hover:text-white text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
      title="Close"
      aria-label="Close window"
    >
      <X size={14} />
    </button>
  </div>
{/if}
