<script lang="ts">
  import { onMount } from 'svelte';
  import LevelsDashboard from './components/levels/LevelsDashboard.svelte';
  import LevelTracksView from './components/levels/LevelTracksView.svelte';
  import StudioLayout from './components/studio/StudioLayout.svelte';
  import CurriculumExplorer from './components/explorer/CurriculumExplorer.svelte';
  import KeyboardShortcutsModal from './components/common/KeyboardShortcutsModal.svelte';
  import LessonSearchModal from './components/common/LessonSearchModal.svelte';
  import WindowControls from './components/common/WindowControls.svelte';
  import { getCompletedCount } from './lib/storage';
  import { getTrackLocation } from './lib/curriculum';
  import { installButtonSoundListener } from './lib/sound';
  import {
    isTauriDesktop,
    checkForAppUpdate,
    installAppUpdate,
    dismissBetaVersion,
    isBetaVersionDismissed,
    type AppUpdateInfo
  } from './lib/updater';
  import { CheckCircle2, Map, LayoutGrid, Terminal, Settings, Search, Code2 } from '@lucide/svelte';

  type ViewState = 'explorer' | 'levels' | 'tracks' | 'studio' | 'playground';

  let currentView: ViewState = $state('explorer');
  let activeLevelId: string = $state('level_1_html_craftsperson');
  let activeTrackId: string = $state('');
  let activeLessonId: string = $state('');
  let isDevInspectorOpen: boolean = $state(false);
  let isSettingsOpen: boolean = $state(false);
  let isSearchOpen: boolean = $state(false);
  let pendingUpdate: AppUpdateInfo | null = $state(null);
  let showUpdatePrompt = $state(false);
  let isInstallingPromptUpdate = $state(false);

  let completedCount = $state(0);
  let progressVersion = $state(0);

  function refreshCompleted() {
    completedCount = getCompletedCount();
    progressVersion++;
  }

  function handleSelectLevel(levelId: string) {
    activeLevelId = levelId;
    activeTrackId = '';
    currentView = 'tracks';
  }

  function handleSelectLesson(trackId: string, lessonId: string) {
    activeTrackId = trackId;
    activeLessonId = lessonId;
    const loc = getTrackLocation(trackId);

    if (loc?.levelId) {
      activeLevelId = loc.levelId;
    }

    currentView = 'studio';
  }

  function handleBackFromTracks() {
    currentView = 'explorer';
    refreshCompleted();
  }

  function handleBackFromStudio() {
    if (activeTrackId) {
      const loc = getTrackLocation(activeTrackId);

      if (loc?.levelId) {
        activeLevelId = loc.levelId;
      }
    }

    currentView = 'tracks';
    refreshCompleted();
  }

  onMount(() => {
    const uninstallButtonSounds = installButtonSoundListener();
    document.documentElement.classList.remove('dark');
    document.documentElement.removeAttribute('data-theme');
    document.body.classList.remove('dark');
    document.body.removeAttribute('data-theme');
    refreshCompleted();

    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      // Ctrl+Shift+D or Cmd+Shift+D toggles Curriculum Inspector
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'D' || e.key === 'd')) {
        e.preventDefault();
        isDevInspectorOpen = !isDevInspectorOpen;
      } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'U' || e.key === 'u')) {
        e.preventDefault();
        isSettingsOpen = true;
      } else if ((e.ctrlKey || e.metaKey) && !e.shiftKey && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        isSearchOpen = !isSearchOpen;
      }
    };

    if (isTauriDesktop()) {
      checkForAppUpdate(true)
        .then((res) => {
          if (res.available) {
            pendingUpdate = res;

            if (res.channel === 'stable' || (res.version && !isBetaVersionDismissed(res.version))) {
              showUpdatePrompt = true;
            }
          }
        })
        .catch(() => {});
    }

    window.addEventListener('keydown', handleGlobalKeyDown);

    return () => {
      uninstallButtonSounds();
      window.removeEventListener('keydown', handleGlobalKeyDown);
    };
  });
</script>

<div class="h-screen bg-canvas text-ink flex flex-col font-sans overflow-hidden">
  {#if currentView !== 'studio'}
    <!-- Global Header -->
    <header
      data-tauri-drag-region
      class="h-16 bg-surface border-b-2 border-slate-200 px-4 sm:px-8 flex items-center justify-between shrink-0 transition-colors duration-200"
    >
      <div class="flex items-center gap-6">
        <!-- Brand Logo -->
        <button
          type="button"
          onclick={() => (currentView = 'explorer')}
          class="flex items-center gap-2.5 text-left cursor-pointer group"
        >
          <img
            src={`${import.meta.env.BASE_URL}logo.svg`}
            alt="WebDev"
            class="w-9 h-9 rounded-xl shadow-xs transition-transform group-hover:scale-105"
          />
          <div>
            <h1 class="text-lg font-black font-display text-ink tracking-tight leading-none group-hover:text-tech-html transition-colors">
              WebDev
            </h1>
          </div>
        </button>

        <!-- View Switcher (Visible on explorer, levels, and playground views) -->
        {#if currentView === 'explorer' || currentView === 'levels' || currentView === 'playground'}
          <nav class="hidden md:flex items-center gap-1.5 p-1 bg-slate-100 rounded-2xl border-2 border-slate-200">
            <button
              type="button"
              onclick={() => (currentView = 'explorer')}
              class={`px-3 py-1 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all ${
                currentView === 'explorer'
                  ? 'bg-white text-ink border-2 border-b-4 border-slate-300 shadow-xs'
                  : 'text-slate-600 hover:text-ink'
              }`}
            >
              <Map size={14} />
              <span>Master Roadmap</span>
            </button>
            <button
              type="button"
              onclick={() => (currentView = 'levels')}
              class={`px-3 py-1 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all ${
                currentView === 'levels'
                  ? 'bg-white text-ink border-2 border-b-4 border-slate-300 shadow-xs'
                  : 'text-slate-600 hover:text-ink'
              }`}
            >
              <LayoutGrid size={14} />
              <span>Level Cards</span>
            </button>
            <button
              type="button"
              onclick={() => (currentView = 'playground')}
              class={`px-3 py-1 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all ${
                currentView === 'playground'
                  ? 'bg-white text-ink border-2 border-b-4 border-slate-300 shadow-xs'
                  : 'text-slate-600 hover:text-ink'
              }`}
            >
              <Code2 size={14} />
              <span>Playground</span>
            </button>
          </nav>
        {/if}
      </div>

      <!-- Right Header Actions -->
      <div class="flex items-center gap-3">
        <!-- Quick Search Button (Ctrl+K) -->
        <button
          type="button"
          onclick={() => (isSearchOpen = true)}
          class="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 border-2 border-slate-200 text-xs font-mono font-bold text-slate-700 transition-all cursor-pointer"
          title="Quick Jump to Lesson (Ctrl+K)"
        >
          <Search size={14} />
          <span class="hidden sm:inline">Search</span>
          <kbd class="hidden md:inline text-[10px] text-slate-400 font-sans ml-0.5">Ctrl+K</kbd>
        </button>

        <!-- Settings / Shortcuts Button -->
        <button
          type="button"
          onclick={() => (isSettingsOpen = true)}
          class="relative flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 border-2 border-slate-200 text-xs font-mono font-bold text-slate-700 transition-all cursor-pointer"
          title="Settings &amp; Keyboard Shortcuts"
        >
          <Settings size={14} />
          <span class="hidden sm:inline">Settings</span>
          {#if pendingUpdate?.available}
            <span class="w-2 h-2 rounded-full bg-emerald-500" title="Update available"></span>
          {/if}
        </button>

        <!-- Inspector Toggle Button -->
        <button
          type="button"
          onclick={() => (isDevInspectorOpen = true)}
          class="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 hover:border-indigo-300 border-2 border-slate-200 text-xs font-mono font-bold text-slate-600 transition-all cursor-pointer"
          title="Curriculum & Exercise Inspector (Ctrl+Shift+D)"
        >
          <Terminal size={14} />
          <span class="hidden sm:inline">Inspector</span>
        </button>

        <!-- Progress badge -->
        <div class="hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border-2 border-emerald-300 text-xs font-mono font-bold text-emerald-800">
          <CheckCircle2 size={14} class="text-emerald-600" />
          <span>{completedCount} solved</span>
        </div>

        <WindowControls />
      </div>
    </header>
  {/if}

  <!-- Active View Body -->
  <div class="flex-1 min-h-0 overflow-hidden">
    {#key progressVersion}
      {#if currentView === 'explorer'}
        <CurriculumExplorer
          onSelectLevel={handleSelectLevel}
          onSelectLesson={handleSelectLesson}
        />
      {:else if currentView === 'levels'}
        <div class="h-full overflow-y-auto scrollbar-themed">
          <LevelsDashboard onSelectLevel={handleSelectLevel} onSelectLesson={handleSelectLesson} />
        </div>
      {:else if currentView === 'tracks'}
        <LevelTracksView
          levelId={activeLevelId}
          currentTrackId={activeTrackId}
          onBack={handleBackFromTracks}
          onSelectLesson={handleSelectLesson}
        />
      {:else if currentView === 'playground'}
        {#await import('./components/playground/PlaygroundView.svelte') then { default: PlaygroundView }}
          <PlaygroundView />
        {/await}
      {:else if currentView === 'studio'}
        <StudioLayout
          trackId={activeTrackId}
          lessonId={activeLessonId}
          onBack={handleBackFromStudio}
          onNavigateLesson={(tId: string, lId: string) => {
            activeTrackId = tId;
            activeLessonId = lId;
            const loc = getTrackLocation(tId);
            if (loc?.levelId) {
              activeLevelId = loc.levelId;
            }
          }}
        />
      {/if}
    {/key}
  </div>

  <!-- Curriculum & Exercise Inspector (lazy-loaded on demand) -->
  {#if isDevInspectorOpen}
    {#await import('./components/dev/CurriculumDevInspector.svelte') then { default: CurriculumDevInspector }}
      <CurriculumDevInspector
        isOpen={isDevInspectorOpen}
        onClose={() => (isDevInspectorOpen = false)}
        onSelectLesson={handleSelectLesson}
      />
    {/await}
  {/if}

  <!-- Settings & Shortcuts Modal -->
  <KeyboardShortcutsModal
    isOpen={isSettingsOpen}
    onClose={() => (isSettingsOpen = false)}
    availableUpdate={pendingUpdate}
    onProgressImported={refreshCompleted}
  />

  <!-- Lesson Search & Quick Jump (Ctrl+K) -->
  <LessonSearchModal
    isOpen={isSearchOpen}
    onClose={() => (isSearchOpen = false)}
    onSelectLesson={handleSelectLesson}
  />

  <!-- Beta / Stable Update Choice Prompt (Tauri Desktop) -->
  {#if showUpdatePrompt && pendingUpdate?.available}
    <div class="fixed bottom-4 right-4 z-50 max-w-sm bg-white border-2 border-b-4 border-slate-300 rounded-2xl p-4 shadow-xl">
      <div class="text-xs font-black uppercase tracking-wider {pendingUpdate.channel === 'beta' ? 'text-amber-700' : 'text-emerald-700'} mb-1">
        {pendingUpdate.channel === 'beta' ? 'Beta Update Available' : 'Update Available'}
      </div>
      <p class="text-xs text-slate-700 font-medium mb-3">
        {#if pendingUpdate.channel === 'beta'}
          {#if pendingUpdate.hasStableRelease}
            Version <span class="font-mono font-bold">{pendingUpdate.version}</span> (beta) is available. Would you like to install the beta update or wait for the stable release? Your progress stays saved.
          {:else}
            Version <span class="font-mono font-bold">{pendingUpdate.version}</span> (beta) is ready to install. Your progress stays saved.
          {/if}
        {:else}
          Version <span class="font-mono font-bold">{pendingUpdate.version}</span> is ready to install. Your progress stays saved.
        {/if}
      </p>
      <div class="flex items-center justify-end gap-2">
        <button
          type="button"
          onclick={() => {
            if (pendingUpdate?.channel === 'beta' && pendingUpdate.version) {
              dismissBetaVersion(pendingUpdate.version);
            }
            showUpdatePrompt = false;
          }}
          class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer transition-colors"
        >
          {pendingUpdate.channel === 'beta' && pendingUpdate.hasStableRelease ? 'Wait for Stable' : 'Later'}
        </button>
        <button
          type="button"
          disabled={isInstallingPromptUpdate}
          onclick={async () => {
            if (!pendingUpdate?.channel) return;
            isInstallingPromptUpdate = true;
            try {
              await installAppUpdate(pendingUpdate.channel);
            } finally {
              isInstallingPromptUpdate = false;
            }
          }}
          class="px-3 py-1.5 rounded-xl {pendingUpdate.channel === 'beta' ? 'bg-amber-600 hover:bg-amber-700' : 'bg-emerald-600 hover:bg-emerald-700'} text-white text-xs font-bold cursor-pointer transition-colors"
        >
          {isInstallingPromptUpdate ? 'Installing...' : pendingUpdate.channel === 'beta' ? 'Install Beta Update' : 'Update & Restart'}
        </button>
      </div>
    </div>
  {/if}
</div>
