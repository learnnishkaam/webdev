<script lang="ts">
  import { onMount } from 'svelte';
  import { profileCurriculum, type ExerciseProfile, type CurriculumAuditStats } from '../../lib/curriculumInspector';
  import {
    Search,
    X,
    CheckCircle2,
    AlertCircle,
    ExternalLink,
    Code2,
    FileText,
    HelpCircle,
    Tv,
    RefreshCw
  } from '@lucide/svelte';

  interface Props {
    isOpen: boolean;
    onClose: () => void;
    onSelectLesson: (trackId: string, lessonId: string) => void;
  }

  let { isOpen, onClose, onSelectLesson }: Props = $props();

  let search = $state('');
  let activeFilter: 'all' | 'svg' | 'broken' | 'no-hints' | 'multi-hints' | 'task-only' | 'iframes' | 'images' | 'with-solution' | 'missing-solution' = $state('all');
  let selectedLevel = $state<string>('all');

  let profiles = $state<ExerciseProfile[]>([]);
  let stats = $state<CurriculumAuditStats | null>(null);
  let selectedProfile = $state<ExerciseProfile | null>(null);
  let isLoading = $state(true);

  function loadProfiles() {
    isLoading = true;

    try {
      const result = profileCurriculum();
      profiles = result.profiles;
      stats = result.stats;

      if (profiles.length > 0 && !selectedProfile) {
        selectedProfile = profiles[0];
      }
    } catch (e) {
      console.error('Failed to profile curriculum:', e);
    } finally {
      isLoading = false;
    }
  }

  onMount(() => {
    loadProfiles();
  });

  // Filtered exercises
  let filteredProfiles = $derived(() => {
    let list = profiles;

    // Filter by type
    if (activeFilter === 'svg') {
      list = list.filter(p => p.hasInlineSvg || p.hasSvgAssets);
    } else if (activeFilter === 'broken') {
      list = list.filter(p => p.svgHealth === 'warning');
    } else if (activeFilter === 'no-hints') {
      list = list.filter(p => p.hasNoHints);
    } else if (activeFilter === 'multi-hints') {
      list = list.filter(p => p.hasMultipleHints);
    } else if (activeFilter === 'task-only') {
      list = list.filter(p => p.isTaskOnly);
    } else if (activeFilter === 'iframes') {
      list = list.filter(p => p.hasIframe);
    } else if (activeFilter === 'images') {
      list = list.filter(p => p.hasImages);
    } else if (activeFilter === 'with-solution') {
      list = list.filter(p => p.hasSolution);
    } else if (activeFilter === 'missing-solution') {
      list = list.filter(p => !p.hasSolution);
    }

    // Filter by level
    if (selectedLevel !== 'all') {
      list = list.filter(p => p.levelId === selectedLevel);
    }

    // Filter by search
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(p =>
        p.lessonTitle.toLowerCase().includes(q) ||
        p.lessonId.toLowerCase().includes(q) ||
        p.trackTitle.toLowerCase().includes(q) ||
        p.taskSnippet.toLowerCase().includes(q)
      );
    }

    return list;
  });

  // Unique levels
  let uniqueLevels = $derived(() => {
    const map = new Map<string, string>();
    profiles.forEach(p => {
      if (!map.has(p.levelId)) {
        map.set(p.levelId, `L${p.levelNumber}: ${p.levelTitle}`);
      }
    });

    return Array.from(map.entries());
  });

  function handleKeyDown(e: KeyboardEvent) {
    if (e.key === 'Escape' && isOpen) {
      onClose();
    }
  }
</script>

<svelte:window onkeydown={handleKeyDown} />

{#if isOpen}
  <!-- Overlay Backdrop -->
  <div
    class="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-6 animate-fade-in"
    role="dialog"
    aria-modal="true"
  >
    <!-- Modal Window -->
    <div class="bg-white w-full max-w-6xl h-[92vh] rounded-2xl border border-slate-200/90 shadow-2xl flex flex-col overflow-hidden text-slate-900">
      
      <!-- Modal Header -->
      <div class="px-5 py-3.5 bg-slate-50/80 border-b border-slate-200 flex items-center justify-between shrink-0">
        <div class="flex items-center gap-3">
          <Code2 size={18} class="text-slate-700 shrink-0" />
          <div>
            <div class="flex items-center gap-2">
              <h2 class="text-sm font-bold tracking-tight text-slate-900">Curriculum & Exercise Inspector</h2>
              <span class="px-1.5 py-0.5 rounded bg-slate-200/80 text-slate-700 text-[10px] font-mono font-semibold uppercase tracking-wider">DEV</span>
            </div>
            <p class="text-[11px] text-slate-500">Audit SVGs, iframes, hints, tests, and theory across {stats ? stats.totalLessons.toLocaleString() : 'all'} exercises</p>
          </div>
        </div>

        <div class="flex items-center gap-1.5">
          <button
            type="button"
            onclick={loadProfiles}
            class="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 border border-transparent hover:border-slate-200 transition-colors cursor-pointer"
            title="Refresh Scan"
          >
            <RefreshCw size={15} class={isLoading ? 'animate-spin' : ''} />
          </button>
          <button
            type="button"
            data-sound="tick"
            onclick={onClose}
            class="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 border border-transparent hover:border-slate-200 transition-colors cursor-pointer"
            title="Close (Esc)"
            aria-label="Close inspector"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      <!-- Quick Metrics Strip -->
      {#if stats}
        <div class="bg-white border-b border-slate-200 px-5 py-2 flex items-center gap-1.5 overflow-x-auto text-[11px] font-mono shrink-0">
          <span class="text-slate-400 font-sans font-medium mr-1">Summary</span>
          <span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 font-semibold">
            {stats.totalLessons} Lessons
          </span>
          <button
            type="button"
            onclick={() => activeFilter = 'with-solution'}
            class="px-2 py-0.5 rounded-md border cursor-pointer transition-colors flex items-center gap-1.5 {activeFilter === 'with-solution' ? 'bg-slate-900 border-slate-900 text-white' : 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'}"
          >
            <span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
            {stats.withSolutionCount}/{stats.totalLessons} Solutions
          </button>
          <button
            type="button"
            onclick={() => activeFilter = 'missing-solution'}
            class="px-2 py-0.5 rounded-md border cursor-pointer transition-colors flex items-center gap-1.5 {stats.missingSolutionCount > 0 ? 'bg-red-50 border-red-300 text-red-700' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'}"
          >
            <span class="w-1.5 h-1.5 rounded-full {stats.missingSolutionCount > 0 ? 'bg-red-500' : 'bg-emerald-500'}"></span>
            {stats.missingSolutionCount} Missing Sol
          </button>
          <button
            type="button"
            onclick={() => activeFilter = 'svg'}
            class="px-2 py-0.5 rounded-md border cursor-pointer transition-colors {activeFilter === 'svg' ? 'bg-slate-900 border-slate-900 text-white' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'}"
          >
            {stats.withAnySvg} SVG ({stats.withInlineSvg} inline, {stats.withSvgAssets} assets)
          </button>
          <button
            type="button"
            onclick={() => activeFilter = 'broken'}
            class="px-2 py-0.5 rounded-md border cursor-pointer transition-colors flex items-center gap-1.5 {stats.brokenSvgCount > 0 ? 'bg-red-50 border-red-300 text-red-700' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'}"
          >
            <span class="w-1.5 h-1.5 rounded-full {stats.brokenSvgCount > 0 ? 'bg-red-500' : 'bg-emerald-500'}"></span>
            {stats.brokenSvgCount} Broken SVGs
          </button>
          <button
            type="button"
            onclick={() => activeFilter = 'no-hints'}
            class="px-2 py-0.5 rounded-md border cursor-pointer transition-colors {activeFilter === 'no-hints' ? 'bg-slate-900 border-slate-900 text-white' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'}"
          >
            {stats.noHintsCount} No Hints
          </button>
          <button
            type="button"
            onclick={() => activeFilter = 'multi-hints'}
            class="px-2 py-0.5 rounded-md border cursor-pointer transition-colors {activeFilter === 'multi-hints' ? 'bg-slate-900 border-slate-900 text-white' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'}"
          >
            {stats.multipleHintsCount} Multi Hints
          </button>
          <button
            type="button"
            onclick={() => activeFilter = 'task-only'}
            class="px-2 py-0.5 rounded-md border cursor-pointer transition-colors {activeFilter === 'task-only' ? 'bg-slate-900 border-slate-900 text-white' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'}"
          >
            {stats.taskOnlyCount} Task-Only
          </button>
          <button
            type="button"
            onclick={() => activeFilter = 'iframes'}
            class="px-2 py-0.5 rounded-md border cursor-pointer transition-colors {activeFilter === 'iframes' ? 'bg-slate-900 border-slate-900 text-white' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'}"
          >
            {stats.withIframes} Iframes
          </button>
        </div>
      {/if}

      <!-- Filter Controls Bar -->
      <div class="px-5 py-2.5 bg-slate-50/50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
        <!-- Search Input -->
        <div class="relative flex-1 min-w-[240px]">
          <Search size={14} class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <input
            type="text"
            bind:value={search}
            placeholder="Search exercises by title, ID, or snippet..."
            class="w-full pl-8 pr-4 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:border-slate-400 outline-hidden font-medium text-slate-800 placeholder:text-slate-400"
          />
          {#if search}
            <button
              type="button"
              data-sound="tick"
              onclick={() => search = ''}
              class="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              aria-label="Clear search"
            >
              <X size={13} />
            </button>
          {/if}
        </div>

        <!-- Level Selector -->
        <div class="flex items-center gap-1.5">
          <select
            bind:value={selectedLevel}
            class="py-1.5 px-2.5 text-xs font-medium bg-white border border-slate-200 rounded-lg outline-hidden focus:border-slate-400 cursor-pointer text-slate-700"
          >
            <option value="all">All Levels ({profiles.length})</option>
            {#each uniqueLevels() as [lId, lLabel]}
              <option value={lId}>{lLabel}</option>
            {/each}
          </select>
        </div>

        <!-- Filter Pills -->
        <div class="flex items-center gap-1 overflow-x-auto text-xs font-medium">
          <button
            type="button"
            onclick={() => activeFilter = 'all'}
            class="px-2.5 py-1 rounded-lg transition-colors cursor-pointer {activeFilter === 'all' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-200/70'}"
          >
            All
          </button>
          <button
            type="button"
            onclick={() => activeFilter = 'svg'}
            class="px-3 py-1 rounded-xl transition-all cursor-pointer {activeFilter === 'svg' ? 'bg-amber-500 text-white shadow-xs' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}"
          >
            SVGs ({stats?.withAnySvg || 0})
          </button>
          <button
            type="button"
            onclick={() => activeFilter = 'broken'}
            class="px-3 py-1 rounded-xl transition-all cursor-pointer {activeFilter === 'broken' ? 'bg-red-600 text-white shadow-xs' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}"
          >
            Issues ({stats?.brokenSvgCount || 0})
          </button>
          <button
            type="button"
            onclick={() => activeFilter = 'no-hints'}
            class="px-3 py-1 rounded-xl transition-all cursor-pointer {activeFilter === 'no-hints' ? 'bg-purple-600 text-white shadow-xs' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}"
          >
            0 Hints ({stats?.noHintsCount || 0})
          </button>
          <button
            type="button"
            onclick={() => activeFilter = 'multi-hints'}
            class="px-3 py-1 rounded-xl transition-all cursor-pointer {activeFilter === 'multi-hints' ? 'bg-blue-600 text-white shadow-xs' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}"
          >
            2+ Hints ({stats?.multipleHintsCount || 0})
          </button>
          <button
            type="button"
            onclick={() => activeFilter = 'task-only'}
            class="px-3 py-1 rounded-xl transition-all cursor-pointer {activeFilter === 'task-only' ? 'bg-amber-600 text-white shadow-xs' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}"
          >
            Task-Only ({stats?.taskOnlyCount || 0})
          </button>
          <button
            type="button"
            onclick={() => activeFilter = 'iframes'}
            class="px-3 py-1 rounded-xl transition-all cursor-pointer {activeFilter === 'iframes' ? 'bg-rose-600 text-white shadow-xs' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}"
          >
            Iframes ({stats?.withIframes || 0})
          </button>
        </div>
      </div>

      <!-- Main Inspector Layout: List (Left) + Detail & Preview (Right) -->
      <div class="flex-1 min-h-0 flex overflow-hidden">
        
        <!-- Left: Exercise Master List -->
        <div class="w-1/2 border-r-2 border-slate-200 flex flex-col min-h-0 bg-slate-50/50">
          <div class="px-4 py-2 bg-slate-100/80 border-b border-slate-200 text-xs font-mono font-bold text-slate-500 flex justify-between items-center">
            <span>Showing {filteredProfiles().length} exercises</span>
            <span class="text-[11px] text-slate-400">Click to inspect</span>
          </div>

          <div class="flex-1 overflow-y-auto divide-y divide-slate-200">
            {#each filteredProfiles() as p}
              <button
                type="button"
                onclick={() => selectedProfile = p}
                class="w-full text-left p-3.5 transition-colors cursor-pointer flex flex-col gap-1.5 {selectedProfile?.lessonId === p.lessonId ? 'bg-indigo-50/80 border-l-4 border-indigo-600' : 'hover:bg-slate-100'}"
              >
                <div class="flex items-center justify-between gap-2">
                  <div class="flex items-center gap-2 min-w-0">
                    <span class="px-1.5 py-0.5 rounded-md bg-slate-200 text-slate-700 text-[10px] font-mono font-bold shrink-0">
                      L{p.levelNumber}
                    </span>
                    <span class="font-bold text-sm text-ink truncate">{p.lessonTitle}</span>
                  </div>
                  <span class="text-[11px] font-mono text-slate-400 shrink-0">{p.lessonId}</span>
                </div>

                <div class="text-xs text-slate-500 truncate">
                  <span class="font-semibold text-slate-600">{p.trackTitle}</span>
                </div>

                <!-- Feature Badges -->
                <div class="flex flex-wrap items-center gap-1.5 pt-1 text-[10px] font-mono font-bold">
                  {#if p.hasInlineSvg}
                    <span class="px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-900 border border-amber-300">
                      inline-svg
                    </span>
                  {/if}
                  {#if p.hasSvgAssets}
                    <span class="px-1.5 py-0.5 rounded-md bg-teal-100 text-teal-900 border border-teal-300">
                      asset-svg ({p.svgAssetPaths.length})
                    </span>
                  {/if}
                  {#if p.hasIframe}
                    <span class="px-1.5 py-0.5 rounded-md bg-rose-100 text-rose-900 border border-rose-300">
                      iframe
                    </span>
                  {/if}
                  {#if p.hasImages}
                    <span class="px-1.5 py-0.5 rounded-md bg-sky-100 text-sky-900 border border-sky-300">
                      image
                    </span>
                  {/if}
                  {#if p.isTaskOnly}
                    <span class="px-1.5 py-0.5 rounded-md bg-orange-100 text-orange-900 border border-orange-300">
                      task-only
                    </span>
                  {/if}
                  {#if p.hintCount === 0}
                    <span class="px-1.5 py-0.5 rounded-md bg-slate-200 text-slate-600">
                      0 hints
                    </span>
                  {:else if p.hintCount > 1}
                    <span class="px-1.5 py-0.5 rounded-md bg-blue-100 text-blue-900 border border-blue-300">
                      {p.hintCount} hints
                    </span>
                  {/if}
                  <span class="text-slate-400 ml-auto">
                    {p.testCount} {p.testCount === 1 ? 'test' : 'tests'}
                  </span>
                </div>
              </button>
            {/each}

            {#if filteredProfiles().length === 0}
              <div class="p-8 text-center text-slate-400">
                <p class="font-bold">No exercises match current filters</p>
                <p class="text-xs mt-1">Try resetting the filter pills or search query.</p>
              </div>
            {/if}
          </div>
        </div>

        <!-- Right: Detail & Live Preview Drawer -->
        <div class="w-1/2 flex flex-col min-h-0 bg-white overflow-y-auto">
          {#if selectedProfile}
            <!-- Selected Exercise Header -->
            <div class="p-5 border-b-2 border-slate-200 bg-slate-50/70 shrink-0">
              <div class="flex items-start justify-between gap-4">
                <div>
                  <div class="flex items-center gap-2 mb-1">
                    <span class="px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-800 text-xs font-mono font-bold">
                      Level {selectedProfile.levelNumber}: {selectedProfile.levelTitle}
                    </span>
                    <span class="text-xs font-mono text-slate-400">#{selectedProfile.lessonId}</span>
                  </div>
                  <h3 class="text-xl font-black font-display text-ink">{selectedProfile.lessonTitle}</h3>
                  <p class="text-xs text-slate-600 font-medium mt-0.5">Track: {selectedProfile.trackTitle}</p>
                </div>

                <!-- Jump to Studio Action -->
                <button
                  type="button"
                  onclick={() => {
                    if (selectedProfile) {
                      onSelectLesson(selectedProfile.trackId, selectedProfile.lessonId);
                      onClose();
                    }
                  }}
                  class="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition-all cursor-pointer active:scale-95 shrink-0"
                >
                  <ExternalLink size={14} />
                  <span>Open in Studio</span>
                </button>
              </div>
            </div>

            <!-- Detail Sections -->
            <div class="p-5 space-y-6">

              <!-- SVG & Media Health Section -->
              <div class="p-4 rounded-2xl border-2 {(selectedProfile.hasInlineSvg || selectedProfile.hasSvgAssets) ? 'border-amber-300 bg-amber-50/40' : 'border-slate-200 bg-slate-50/50'}">
                <div class="flex items-center justify-between mb-2">
                  <h4 class="text-xs font-bold font-mono tracking-wider text-slate-700 uppercase flex items-center gap-1.5">
                    ✦ Media & SVG Profile
                  </h4>
                  {#if selectedProfile.svgHealth === 'healthy'}
                    <span class="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-emerald-700">
                      <CheckCircle2 size={13} /> SVG Valid & Healthy
                    </span>
                  {:else if selectedProfile.svgHealth === 'warning'}
                    <span class="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-red-700">
                      <AlertCircle size={13} /> SVG Health Issue
                    </span>
                  {:else}
                    <span class="text-[11px] font-mono text-slate-400">No SVGs in this exercise</span>
                  {/if}
                </div>

                {#if selectedProfile.svgIssues.length > 0}
                  <div class="mb-3 p-3 rounded-xl bg-red-100 border border-red-300 text-red-900 text-xs">
                    <p class="font-bold">Detected SVG Issues:</p>
                    <ul class="list-disc list-inside mt-1 space-y-0.5">
                      {#each selectedProfile.svgIssues as issue}
                        <li>{issue}</li>
                      {/each}
                    </ul>
                  </div>
                {/if}

                {#if selectedProfile.svgAssetPaths.length > 0}
                  <div class="mb-3">
                    <p class="text-xs font-bold text-slate-600 mb-1">Referenced Asset SVGs:</p>
                    <div class="flex flex-wrap gap-2">
                      {#each selectedProfile.svgAssetPaths as asset}
                        <div class="flex items-center gap-2 p-2 rounded-xl bg-white border border-slate-200 shadow-2xs">
                          <img src={asset} alt="SVG Preview" class="w-8 h-8 object-contain rounded bg-slate-100 p-0.5" />
                          <div class="text-[11px] font-mono">
                            <span class="font-bold text-slate-800">{asset}</span>
                          </div>
                        </div>
                      {/each}
                    </div>
                  </div>
                {/if}

                {#if selectedProfile.inlineSvgMatches.length > 0}
                  <div>
                    <p class="text-xs font-bold text-slate-600 mb-1">Inline SVG Live Render ({selectedProfile.inlineSvgMatches.length}):</p>
                    <div class="flex flex-wrap gap-3">
                      {#each selectedProfile.inlineSvgMatches as inlineSvg}
                        <div class="p-3 bg-white rounded-xl border border-slate-200 flex flex-col items-center justify-center max-w-[200px] shadow-2xs">
                          <div class="max-w-[160px] max-h-[120px] overflow-hidden flex items-center justify-center">
                            {@html inlineSvg}
                          </div>
                        </div>
                      {/each}
                    </div>
                  </div>
                {/if}

                {#if selectedProfile.hasIframe}
                  <div class="mt-3 p-3 bg-white rounded-xl border border-slate-200 text-xs">
                    <p class="font-bold text-rose-700 flex items-center gap-1.5">
                      <Tv size={14} /> Iframe / Video Player Reference
                    </p>
                    {#each selectedProfile.iframeSrcs as src}
                      <p class="font-mono text-[11px] text-slate-600 mt-0.5">{src}</p>
                    {/each}
                  </div>
                {/if}
              </div>

              <!-- Pedagogical Structure: Theory vs Task -->
              <div class="space-y-4">
                <!-- Theory Body -->
                <div>
                  <div class="flex items-center justify-between mb-1.5">
                    <span class="text-xs font-mono font-bold text-slate-700 flex items-center gap-1.5">
                      <FileText size={14} class="text-indigo-600" />
                      Theory / Explanation Body
                    </span>
                    <span class="text-[11px] font-mono {selectedProfile.hasBody ? 'text-slate-500' : 'text-amber-600 font-bold'}">
                      {selectedProfile.hasBody ? `${selectedProfile.bodyLength} characters` : 'None (Task-Only)'}
                    </span>
                  </div>
                  {#if selectedProfile.hasBody}
                    <div class="p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-700 font-sans leading-relaxed max-h-48 overflow-y-auto">
                      {selectedProfile.bodySnippet}
                      {#if selectedProfile.bodyLength > 160}...{/if}
                    </div>
                  {:else}
                    <div class="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800">
                      This is a direct hands-on practice challenge with no introductory reading body.
                    </div>
                  {/if}
                </div>

                <!-- Task Description -->
                <div>
                  <div class="flex items-center justify-between mb-1.5">
                    <span class="text-xs font-mono font-bold text-slate-700 flex items-center gap-1.5">
                      <CheckCircle2 size={14} class="text-emerald-600" />
                      Exercise Task
                    </span>
                    <span class="text-[11px] font-mono text-slate-500">
                      {selectedProfile.taskLength} characters
                    </span>
                  </div>
                  <div class="p-3.5 bg-emerald-50/50 rounded-xl border border-emerald-200 text-xs text-slate-700 font-sans leading-relaxed max-h-48 overflow-y-auto">
                    {selectedProfile.taskSnippet}
                    {#if selectedProfile.taskLength > 160}...{/if}
                  </div>
                </div>

                <!-- Hints -->
                <div>
                  <div class="flex items-center justify-between mb-1.5">
                    <span class="text-xs font-mono font-bold text-slate-700 flex items-center gap-1.5">
                      <HelpCircle size={14} class="text-purple-600" />
                      Hints Breakdown
                    </span>
                    <span class="text-[11px] font-mono font-bold {selectedProfile.hintCount > 0 ? 'text-purple-700' : 'text-slate-400'}">
                      {selectedProfile.hintCount} {selectedProfile.hintCount === 1 ? 'hint' : 'hints'}
                    </span>
                  </div>
                  {#if selectedProfile.hints.length > 0}
                    <div class="space-y-2">
                      {#each selectedProfile.hints as hint, hIdx}
                        <div class="p-3 bg-purple-50/50 border border-purple-200 rounded-xl text-xs text-slate-700">
                          <span class="font-bold font-mono text-purple-900 block mb-0.5">Hint #{hIdx + 1}:</span>
                          {hint}
                        </div>
                      {/each}
                    </div>
                  {:else}
                    <div class="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-400">
                      No hints provided for this exercise.
                    </div>
                  {/if}
                </div>

                <!-- Validation Tests -->
                <div>
                  <div class="flex items-center justify-between mb-1.5">
                    <span class="text-xs font-mono font-bold text-slate-700 flex items-center gap-1.5">
                      <Code2 size={14} class="text-sky-600" />
                      Automated Tests
                    </span>
                    <span class="text-[11px] font-mono font-bold text-slate-600">
                      {selectedProfile.testCount} tests
                    </span>
                  </div>
                  <div class="p-3 bg-slate-50 border border-slate-200 rounded-xl divide-y divide-slate-200 max-h-44 overflow-y-auto">
                    {#each selectedProfile.testDescriptions as testDesc, tIdx}
                      <div class="py-1.5 first:pt-0 last:pb-0 text-xs font-mono text-slate-700 flex items-center gap-2">
                        <span class="text-slate-400 text-[10px]">#{tIdx + 1}</span>
                        <span>{testDesc}</span>
                      </div>
                    {/each}
                  </div>
                </div>

              </div>

            </div>
          {:else}
            <div class="flex-1 flex items-center justify-center text-slate-400 p-8 text-center">
              <p>Select an exercise from the list to inspect details.</p>
            </div>
          {/if}
        </div>

      </div>

      <!-- Footer Bar -->
      <div class="px-6 py-2.5 bg-slate-100 border-t-2 border-slate-200 flex items-center justify-between text-xs text-slate-500 font-mono shrink-0">
        <div class="flex items-center gap-4">
          <span>Shortcuts: <kbd class="px-1.5 py-0.5 bg-white rounded border border-slate-300 font-bold">Ctrl+Shift+D</kbd> toggles inspector</span>
          <span>Terminal CLI: <code class="px-1.5 py-0.5 bg-white rounded border border-slate-300 font-bold">npm run audit</code></span>
        </div>
        <div>
          <span>LearnNishkaam Developer Suite</span>
        </div>
      </div>

    </div>
  </div>
{/if}

<style>
  @keyframes fadeIn {
    from { opacity: 0; transform: scale(0.98); }
    to { opacity: 1; transform: scale(1); }
  }
  .animate-fade-in {
    animation: fadeIn 0.15s ease-out forwards;
  }
</style>
