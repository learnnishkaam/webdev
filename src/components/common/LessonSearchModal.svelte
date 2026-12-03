<script lang="ts">
  import { Search, X, CheckCircle2, ArrowRight } from '@lucide/svelte';
  import { getLevels, getTrack } from '../../lib/curriculum';
  import { isCompleted } from '../../lib/storage';

  interface LessonSearchModalProps {
    isOpen?: boolean;
    onClose?: () => void;
    onSelectLesson?: (trackId: string, lessonId: string) => void;
  }

  let {
    isOpen = false,
    onClose = () => {},
    onSelectLesson = () => {}
  }: LessonSearchModalProps = $props();

  interface SearchItem {
    levelTitle: string;
    trackId: string;
    trackTitle: string;
    lessonId: string;
    lessonTitle: string;
    searchText: string;
  }

  let query = $state('');
  let selectedIndex = $state(0);
  let inputEl: HTMLInputElement | undefined = $state();
  let allItems = $state<SearchItem[]>([]);
  let isLoading = $state(false);
  let hasLoaded = false;

  async function ensureLoaded() {
    if (hasLoaded || isLoading) return;

    isLoading = true;

    try {
      const levels = getLevels();
      const loaded: SearchItem[] = [];

      await Promise.all(
        levels.flatMap((level) =>
          level.tracks.map(async (trackMeta) => {
            const track = await getTrack(trackMeta.id);

            if (!track) return;

            for (const lesson of track.lessons) {
              loaded.push({
                levelTitle: level.title,
                trackId: track.id,
                trackTitle: track.title,
                lessonId: lesson.id,
                lessonTitle: lesson.title,
                searchText: `${lesson.title} ${track.title} ${level.title}`.toLowerCase()
              });
            }
          })
        )
      );

      allItems = loaded;
      hasLoaded = true;
    } finally {
      isLoading = false;
    }
  }

  let results = $derived.by(() => {
    const q = query.trim().toLowerCase();

    if (!q) return allItems.slice(0, 30);

    const terms = q.split(/\s+/);

    return allItems
      .filter((item) => terms.every((t) => item.searchText.includes(t)))
      .slice(0, 50);
  });

  $effect(() => {
    if (isOpen) {
      query = '';
      selectedIndex = 0;
      void ensureLoaded();
      setTimeout(() => inputEl?.focus(), 0);
    }
  });

  $effect(() => {
    if (selectedIndex >= results.length) {
      selectedIndex = Math.max(0, results.length - 1);
    }
  });

  function selectItem(item: SearchItem) {
    onSelectLesson(item.trackId, item.lessonId);
    onClose();
  }

  function handleKeyDown(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();

      if (results.length > 0) {
        selectedIndex = (selectedIndex + 1) % results.length;
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();

      if (results.length > 0) {
        selectedIndex = (selectedIndex - 1 + results.length) % results.length;
      }
    } else if (e.key === 'Enter' && results[selectedIndex]) {
      e.preventDefault();
      selectItem(results[selectedIndex]);
    }
  }
</script>

{#if isOpen}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    class="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] bg-slate-900/50 backdrop-blur-xs p-4"
    onclick={onClose}
  >
    <div
      class="w-full max-w-xl bg-white border-2 border-b-4 border-slate-300 rounded-2xl shadow-2xl overflow-hidden"
      onclick={(e) => e.stopPropagation()}
      onkeydown={handleKeyDown}
    >
      <!-- Search Input -->
      <div class="flex items-center gap-3 px-4 py-3 border-b-2 border-slate-100">
        <Search size={18} class="text-slate-400 shrink-0" />
        <input
          bind:this={inputEl}
          bind:value={query}
          type="text"
          placeholder="Search 1,129 lessons, tracks, or levels..."
          class="flex-1 text-sm font-medium text-slate-900 placeholder-slate-400 focus:outline-none bg-transparent"
        />
        <button
          type="button"
          data-sound="tick"
          onclick={onClose}
          class="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          aria-label="Close search"
        >
          <X size={16} />
        </button>
      </div>

      <!-- Results -->
      <div class="max-h-80 overflow-y-auto divide-y divide-slate-100">
        {#if isLoading && allItems.length === 0}
          <div class="px-4 py-8 text-center text-sm text-slate-500">
            Loading lessons...
          </div>
        {:else if results.length === 0}
          <div class="px-4 py-8 text-center text-sm text-slate-500">
            No lessons match "{query}".
          </div>
        {:else}
          {#each results as item, idx (item.trackId + ':' + item.lessonId)}
            <button
              type="button"
              onclick={() => selectItem(item)}
              onmouseenter={() => (selectedIndex = idx)}
              class={`w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                idx === selectedIndex ? 'bg-indigo-50' : 'hover:bg-slate-50'
              }`}
            >
              <div class="min-w-0">
                <div class="text-sm font-bold text-slate-900 truncate flex items-center gap-2">
                  {#if isCompleted(item.lessonId)}
                    <CheckCircle2 size={14} class="text-emerald-600 shrink-0" />
                  {/if}
                  <span class="truncate">{item.lessonTitle}</span>
                </div>
                <div class="text-[11px] font-medium text-slate-500 truncate">
                  {item.levelTitle} · {item.trackTitle}
                </div>
              </div>
              <ArrowRight size={14} class={`shrink-0 ${idx === selectedIndex ? 'text-indigo-600' : 'text-slate-300'}`} />
            </button>
          {/each}
        {/if}
      </div>

      <!-- Footer -->
      <div class="px-4 py-2 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500 font-medium">
        <span>↑↓ to navigate · Enter to jump</span>
        <span>Esc to close</span>
      </div>
    </div>
  </div>
{/if}
