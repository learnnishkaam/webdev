<script lang="ts">
  import { onMount } from 'svelte';
  import { Keyboard, X, Download, RefreshCw, Volume2, VolumeX } from '@lucide/svelte';
  import { isSoundEnabled, setSoundEnabled, playSound } from '../../lib/sound';
  import {
    isTauriDesktop,
    checkForAppUpdate,
    installAppUpdate,
    dismissBetaVersion,
    type AppUpdateInfo
  } from '../../lib/updater';

  interface ShortcutsModalProps {
    isOpen?: boolean;
    onClose?: () => void;
    availableUpdate?: AppUpdateInfo | null;
  }

  let { isOpen = false, onClose = () => {}, availableUpdate = null }: ShortcutsModalProps = $props();

  let updateState = $state<'idle' | 'checking' | 'available' | 'up-to-date' | 'installing' | 'error'>('idle');
  let updateInfo = $state<AppUpdateInfo | null>(null);
  let updateError = $state('');
  let soundEnabled = $state(isSoundEnabled());

  function toggleSoundEffects() {
    const next = !soundEnabled;
    soundEnabled = next;
    setSoundEnabled(next);

    if (next) {
      playSound('tick');
    }
  }

  $effect(() => {
    if (availableUpdate?.available) {
      updateInfo = availableUpdate;
      updateState = 'available';
    }
  });

  async function handleCheckUpdate() {
    updateState = 'checking';
    updateError = '';

    try {
      const res = await checkForAppUpdate();

      if (res.available) {
        updateInfo = res;
        updateState = 'available';
      } else {
        updateState = 'up-to-date';
      }
    } catch (e) {
      updateState = 'error';
      updateError = e instanceof Error ? e.message : 'Unable to check for updates';
    }
  }

  async function handleInstallUpdate() {
    if (!updateInfo?.channel) return;

    updateState = 'installing';

    try {
      await installAppUpdate(updateInfo.channel);
    } catch (e) {
      updateState = 'error';
      updateError = e instanceof Error ? e.message : 'Update installation failed';
    }
  }

  function handleWaitForStable() {
    if (updateInfo?.version) {
      dismissBetaVersion(updateInfo.version);
    }

    updateState = 'up-to-date';
    updateInfo = null;
  }

  const STUDIO_SHORTCUTS = [
    { keys: ['Ctrl', 'Enter'], desc: 'Run tests & verify solution (Mac: ⌘ + Enter)' },
    { keys: ['Shift', 'Enter'], desc: 'Quick update live preview sandbox' },
    { keys: ['Alt', 'H'], desc: 'Toggle solution hint' },
    { keys: ['Alt', '→'], desc: 'Next lesson in track' },
    { keys: ['Alt', '←'], desc: 'Previous lesson in track' },
    { keys: ['Ctrl', 'Shift', 'D'], desc: 'Toggle Curriculum Inspector' },
    { keys: ['Ctrl', 'Shift', 'U'], desc: 'Check for desktop app updates' },
    { keys: ['Esc'], desc: 'Close dialogs or solution modals' },
    { keys: ['?'], desc: 'Toggle keyboard shortcuts guide' },
  ];

  function handleKeydown(e: KeyboardEvent) {
    if (e.key === 'Escape' && isOpen) {
      onClose();
    }
  }

  onMount(() => {
    window.addEventListener('keydown', handleKeydown);

    return () => window.removeEventListener('keydown', handleKeydown);
  });
</script>

{#if isOpen}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    onclick={onClose}
    class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
  >
    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <div
      tabindex="-1"
      onclick={(e) => e.stopPropagation()}
      class="shortcuts-modal-panel w-full max-w-md bg-white card-lingo rounded-3xl overflow-hidden shadow-2xl border-2 border-b-6 border-slate-300 outline-none"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-dialog-title"
    >
      <!-- Header -->
      <div class="flex items-center justify-between px-5 py-3.5 bg-[#F7DF1E] border-b-2 border-[#C9B50C]">
        <div class="flex items-center gap-2 font-black text-sm uppercase tracking-wider text-[#1c1917]" id="shortcuts-dialog-title">
          <Keyboard size={18} />
          <span>Editor Shortcuts</span>
        </div>
        <button
          type="button"
          onclick={onClose}
          class="w-7 h-7 rounded-full bg-white/80 hover:bg-white text-ink flex items-center justify-center border border-ink/20 cursor-pointer transition-colors"
          aria-label="Close shortcuts dialog"
        >
          <X size={15} />
        </button>
      </div>

      <!-- Shortcuts list -->
      <div class="p-5 space-y-2.5 divide-y divide-slate-100 text-xs">
        {#each STUDIO_SHORTCUTS as item, idx (idx)}
          <div class="flex items-center justify-between pt-2.5 first:pt-0">
            <span class="text-slate-700 font-bold">{item.desc}</span>
            <div class="flex items-center gap-1.5 shrink-0 ml-3">
              {#each item.keys as k}
                <kbd class="kbd-lingo text-[11px]">
                  {k}
                </kbd>
              {/each}
            </div>
          </div>
        {/each}
      </div>

      <!-- Sound Effects Toggle -->
      <div class="px-5 py-3 bg-slate-50 border-t-2 border-slate-100 flex items-center justify-between gap-3">
        <div class="text-xs">
          <div class="font-bold text-slate-800">Sound Effects</div>
          <div class="text-[11px] text-slate-500">Audio feedback for test results and navigation</div>
        </div>
        <button
          type="button"
          data-sound="none"
          onclick={toggleSoundEffects}
          class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl {soundEnabled ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200' : 'bg-slate-200 text-slate-700 hover:bg-slate-300'} text-xs font-bold cursor-pointer transition-colors shrink-0"
        >
          {#if soundEnabled}
            <Volume2 size={14} />
            On
          {:else}
            <VolumeX size={14} />
            Off
          {/if}
        </button>
      </div>

      <!-- Desktop Auto-Updater (Tauri) -->
      {#if isTauriDesktop()}
        <div class="px-5 py-3.5 bg-slate-50 border-t-2 border-slate-100 flex items-center justify-between gap-3">
          <div class="text-xs min-w-0">
            <div class="font-bold text-slate-800">Desktop Updates (v1.0.0)</div>
            {#if updateState === 'available' && updateInfo}
              <div class="text-[11px] {updateInfo.channel === 'beta' ? 'text-amber-700' : 'text-emerald-700'} font-semibold truncate">
                {updateInfo.channel === 'beta'
                  ? `Beta ${updateInfo.version} available — install beta or wait for stable?`
                  : `Stable ${updateInfo.version} is ready — progress stays saved`}
              </div>
            {:else if updateState === 'up-to-date'}
              <div class="text-[11px] text-slate-500">You are on the latest stable release</div>
            {:else if updateState === 'error'}
              <div class="text-[11px] text-red-600 truncate" title={updateError}>{updateError}</div>
            {:else}
              <div class="text-[11px] text-slate-500">Updates keep your progress, logo &amp; shortcuts</div>
            {/if}
          </div>

          {#if updateState === 'available' && updateInfo}
            <div class="flex items-center gap-1.5 shrink-0">
              {#if updateInfo.channel === 'beta'}
                <button
                  type="button"
                  onclick={handleWaitForStable}
                  class="px-2.5 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-bold cursor-pointer transition-colors"
                >
                  Wait for Stable
                </button>
              {/if}
              <button
                type="button"
                onclick={handleInstallUpdate}
                class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl {updateInfo.channel === 'beta' ? 'bg-amber-600 hover:bg-amber-700' : 'bg-emerald-600 hover:bg-emerald-700'} text-white text-xs font-bold cursor-pointer transition-colors"
              >
                <Download size={13} />
                {updateInfo.channel === 'beta' ? 'Install Beta' : 'Update & Restart'}
              </button>
            </div>
          {:else}
            <button
              type="button"
              disabled={updateState === 'checking' || updateState === 'installing'}
              onclick={handleCheckUpdate}
              class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 disabled:opacity-60 text-slate-700 text-xs font-bold cursor-pointer transition-colors shrink-0"
            >
              <RefreshCw size={13} class={updateState === 'checking' || updateState === 'installing' ? 'animate-spin' : ''} />
              {updateState === 'installing' ? 'Installing...' : updateState === 'checking' ? 'Checking...' : 'Check Updates'}
            </button>
          {/if}
        </div>
      {/if}

      <!-- Footer -->
      <div class="px-5 py-3 bg-slate-50 border-t-2 border-slate-100 flex items-center justify-between">
        <span class="text-xs text-slate-500 font-medium">
          Press <kbd class="kbd-lingo text-[11px]">?</kbd> to toggle
        </span>
        <button
          type="button"
          onclick={onClose}
          class="btn-lingo-neutral text-xs py-1.5 px-4"
        >
          Got It
        </button>
      </div>
    </div>
  </div>
{/if}
