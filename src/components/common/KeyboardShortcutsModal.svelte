<script lang="ts">
  import { onMount } from 'svelte';
  import { Keyboard, X, Download, Upload, Trash2, RefreshCw, Volume2, VolumeX } from '@lucide/svelte';
  import { isSoundEnabled, setSoundEnabled, playSound } from '../../lib/sound';
  import { exportProgress, importProgress, resetAllProgress } from '../../lib/storage';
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
    onProgressImported?: () => void;
  }

  let { isOpen = false, onClose = () => {}, availableUpdate = null, onProgressImported = () => {} }: ShortcutsModalProps = $props();

  let updateState = $state<'idle' | 'checking' | 'available' | 'up-to-date' | 'installing' | 'error'>('idle');
  let updateInfo = $state<AppUpdateInfo | null>(null);
  let updateError = $state('');
  let soundEnabled = $state(isSoundEnabled());
  let backupStatus = $state<{ type: 'idle' | 'success' | 'error'; message: string }>({ type: 'idle', message: '' });
  let confirmReset = $state(false);
  let importInputEl: HTMLInputElement | undefined = $state();

  function handleResetProgress() {
    resetAllProgress();
    confirmReset = false;
    backupStatus = { type: 'success', message: 'All progress and drafts cleared.' };
    playSound('tick');
    onProgressImported();
  }

  function handleExportProgress() {
    const json = exportProgress();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `webdev-progress-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    playSound('pop');
    backupStatus = { type: 'success', message: 'Progress exported as JSON.' };
  }

  async function handleImportFile(e: Event) {
    const input = e.currentTarget;

    if (!(input instanceof HTMLInputElement)) return;

    const file = input.files?.[0];

    if (!file) return;

    try {
      const text = await file.text();
      const ok = importProgress(text);

      if (ok) {
        playSound('success');
        backupStatus = { type: 'success', message: 'Progress imported successfully.' };
        onProgressImported();
      } else {
        playSound('error');
        backupStatus = { type: 'error', message: 'Invalid progress backup file.' };
      }
    } catch {
      playSound('error');
      backupStatus = { type: 'error', message: 'Failed to read backup file.' };
    } finally {
      input.value = '';
    }
  }

  function toggleSoundEffects() {
    const next = !soundEnabled;
    soundEnabled = next;
    setSoundEnabled(next);

    if (next) {
      playSound('pop');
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
      updateInfo = res;

      if (res.available) {
        updateState = 'available';
      } else {
        updateState = 'up-to-date';
      }
    } catch (e) {
      updateState = 'error';
      updateError = e instanceof Error ? e.message : 'Unable to check for updates';
    }
  }

  async function handleInstallUpdate(channel?: 'stable' | 'beta') {
    const targetChannel = channel ?? updateInfo?.channel;

    if (!targetChannel) return;

    updateState = 'installing';

    try {
      await installAppUpdate(targetChannel);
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
    { keys: ['Alt', 'W'], desc: 'Wrap selection (HTML tag or JS log / try-catch)' },
    { keys: ['Alt', '/'], desc: 'Toggle line comment' },
    { keys: ['Alt', '↑ / ↓'], desc: 'Move current line up or down' },
    { keys: ['Shift', 'Alt', '↓'], desc: 'Duplicate current line' },
    { keys: ['Tab', 'Shift+Tab'], desc: 'Indent / outdent selection' },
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
    class="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
  >
    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <div
      tabindex="-1"
      onclick={(e) => e.stopPropagation()}
      class="shortcuts-modal-panel w-full max-w-md max-h-[88vh] flex flex-col bg-white card-lingo rounded-3xl overflow-hidden shadow-2xl border-2 border-b-6 border-slate-300 outline-none"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-dialog-title"
    >
      <!-- Header -->
      <div class="shrink-0 flex items-center justify-between px-5 py-3.5 bg-[#F7DF1E] border-b-2 border-[#C9B50C]">
        <div class="flex items-center gap-2 font-black text-sm uppercase tracking-wider text-[#1c1917]" id="shortcuts-dialog-title">
          <Keyboard size={18} />
          <span>Editor Shortcuts</span>
        </div>
        <button
          type="button"
          data-sound="tick"
          onclick={onClose}
          class="w-7 h-7 rounded-full bg-white/80 hover:bg-white text-ink flex items-center justify-center border border-ink/20 cursor-pointer transition-colors"
          aria-label="Close shortcuts dialog"
        >
          <X size={15} />
        </button>
      </div>

      <!-- Scrollable Body -->
      <div class="flex-1 min-h-0 overflow-y-auto">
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
                {#if updateInfo.stableUpdate && updateInfo.betaUpdate}
                  Stable {updateInfo.stableUpdate.version} &amp; Beta {updateInfo.betaUpdate.version} available
                {:else if updateInfo.channel === 'beta'}
                  {updateInfo.hasStableRelease
                    ? `Beta ${updateInfo.version} available — install beta or wait for stable?`
                    : `Beta ${updateInfo.version} is available — progress stays saved`}
                {:else}
                  Stable {updateInfo.version} is ready — progress stays saved
                {/if}
              </div>
            {:else if updateState === 'up-to-date'}
              <div class="text-[11px] text-slate-500">
                {updateInfo?.hasStableRelease
                  ? 'You are on the latest stable release'
                  : 'You are on the latest beta release'}
              </div>
            {:else if updateState === 'error'}
              <div class="text-[11px] text-red-600 truncate" title={updateError}>{updateError}</div>
            {:else}
              <div class="text-[11px] text-slate-500">Updates keep your progress, logo &amp; shortcuts</div>
            {/if}
          </div>

          {#if updateState === 'available' && updateInfo}
            <div class="flex items-center gap-1.5 shrink-0">
              {#if updateInfo.stableUpdate && updateInfo.betaUpdate}
                <button
                  type="button"
                  onclick={() => handleInstallUpdate('stable')}
                  class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer transition-colors"
                >
                  <Download size={12} />
                  Stable
                </button>
                <button
                  type="button"
                  onclick={() => handleInstallUpdate('beta')}
                  class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer transition-colors"
                >
                  <Download size={12} />
                  Beta
                </button>
              {:else}
                {#if updateInfo.channel === 'beta' && updateInfo.hasStableRelease}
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
                  onclick={() => handleInstallUpdate()}
                  class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl {updateInfo.channel === 'beta' ? 'bg-amber-600 hover:bg-amber-700' : 'bg-emerald-600 hover:bg-emerald-700'} text-white text-xs font-bold cursor-pointer transition-colors"
                >
                  <Download size={13} />
                  {updateInfo.channel === 'beta' ? 'Install Beta' : 'Update & Restart'}
                </button>
              {/if}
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

      <!-- Progress & Backup -->
      <div class="px-5 py-3.5 bg-slate-50 border-t-2 border-slate-100 space-y-2.5">
        <div class="min-w-0">
          <div class="text-xs font-bold text-slate-800">Progress &amp; Backup</div>
          {#if backupStatus.type === 'success'}
            <div class="text-[11px] text-emerald-700 font-semibold">{backupStatus.message}</div>
          {:else if backupStatus.type === 'error'}
            <div class="text-[11px] text-red-600 font-semibold">{backupStatus.message}</div>
          {:else}
            <div class="text-[11px] text-slate-500">Export, restore, or reset completed lessons &amp; drafts</div>
          {/if}
        </div>

        <input
          bind:this={importInputEl}
          type="file"
          accept=".json,application/json"
          onchange={handleImportFile}
          class="hidden"
        />

        {#if confirmReset}
          <div class="flex items-center justify-between gap-2 p-2 rounded-xl bg-red-50 border border-red-200">
            <span class="text-[11px] font-bold text-red-800">Erase all saved progress?</span>
            <div class="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                data-sound="tick"
                onclick={() => (confirmReset = false)}
                class="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                data-sound="none"
                onclick={handleResetProgress}
                class="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer transition-colors"
              >
                Yes, Reset
              </button>
            </div>
          </div>
        {:else}
          <div class="grid grid-cols-3 gap-2">
            <button
              type="button"
              onclick={() => importInputEl?.click()}
              class="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-bold cursor-pointer transition-colors"
            >
              <Upload size={13} />
              Import
            </button>
            <button
              type="button"
              onclick={handleExportProgress}
              class="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer transition-colors"
            >
              <Download size={13} />
              Export
            </button>
            <button
              type="button"
              onclick={() => (confirmReset = true)}
              class="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-red-50 border border-red-200 text-red-700 text-xs font-bold cursor-pointer transition-colors"
            >
              <Trash2 size={13} />
              Reset
            </button>
          </div>
        {/if}
      </div>
      </div>

      <!-- Footer -->
      <div class="shrink-0 px-5 py-3 bg-slate-50 border-t-2 border-slate-100 flex items-center justify-between">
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
