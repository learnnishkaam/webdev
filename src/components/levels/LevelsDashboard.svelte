<script lang="ts">
  import { getLevels, getNextUnsolvedLessonInLevel, type Level } from '../../lib/curriculum';
  import { isCompleted } from '../../lib/storage';
  import { ArrowRight, Play } from '@lucide/svelte';

  interface LevelsDashboardProps {
    onSelectLevel?: (levelId: string) => void;
    onSelectLesson?: (trackId: string, lessonId: string) => void;
  }

  let {
    onSelectLevel = (_levelId: string) => {},
    onSelectLesson = (_trackId: string, _lessonId: string) => {}
  }: LevelsDashboardProps = $props();

  async function handleStartPractice(e: MouseEvent, levelId: string) {
    e.stopPropagation();

    const next = await getNextUnsolvedLessonInLevel(levelId, isCompleted);

    if (next) {
      onSelectLesson(next.trackId, next.lessonId);
    } else {
      onSelectLevel(levelId);
    }
  }

  const levels: Level[] = getLevels();

  function getTechStyle(folder: string) {
    if (folder.includes('html')) return {
      name: 'HTML5',
      badgeBg: 'bg-[#E34F26]',
      badgeBorder: 'border-[#B83510]',
      textColor: 'text-white',
      accentColor: '#E34F26',
      btnClass: 'btn-lingo-html'
    };

    if (folder.includes('css') || folder.includes('animations')) return {
      name: 'CSS3',
      badgeBg: 'bg-[#1572B6]',
      badgeBorder: 'border-[#0E5080]',
      textColor: 'text-white',
      accentColor: '#1572B6',
      btnClass: 'btn-lingo-css'
    };

    if (folder.includes('tailwind')) return {
      name: 'Tailwind',
      badgeBg: 'bg-[#06B6D4]',
      badgeBorder: 'border-[#0891B2]',
      textColor: 'text-ink',
      accentColor: '#06B6D4',
      btnClass: 'btn-lingo-neutral'
    };

    if (folder.includes('javascript') || folder.includes('dom') || folder.includes('es6')) return {
      name: 'JavaScript',
      badgeBg: 'bg-[#F7DF1E]',
      badgeBorder: 'border-[#C9B50C]',
      textColor: 'text-ink',
      accentColor: '#F7DF1E',
      btnClass: 'btn-lingo-js'
    };

    if (folder.includes('typescript')) return {
      name: 'TypeScript',
      badgeBg: 'bg-[#3178C6]',
      badgeBorder: 'border-[#235A96]',
      textColor: 'text-white',
      accentColor: '#3178C6',
      btnClass: 'btn-lingo-ts'
    };

    if (folder.includes('svelte')) return {
      name: 'Svelte 5',
      badgeBg: 'bg-[#FF3E00]',
      badgeBorder: 'border-[#CC3200]',
      textColor: 'text-white',
      accentColor: '#FF3E00',
      btnClass: 'btn-lingo-svelte'
    };

    if (folder.includes('tauri')) return {
      name: 'Tauri 2',
      badgeBg: 'bg-[#24C8D8]',
      badgeBorder: 'border-[#18939F]',
      textColor: 'text-ink',
      accentColor: '#24C8D8',
      btnClass: 'btn-lingo-neutral'
    };

    return {
      name: 'Web Core',
      badgeBg: 'bg-slate-800',
      badgeBorder: 'border-slate-900',
      textColor: 'text-white',
      accentColor: '#1f2937',
      btnClass: 'btn-lingo-neutral'
    };
  }

  function getLevelStats(lvl: Level) {
    const totalLessons = lvl.tracks.reduce((sum, t) => sum + (t.lessonCount || 0), 0);
    const totalTests = lvl.tracks.reduce((sum, t) => sum + (t.testCount || 0), 0);

    return { totalLessons, totalTests };
  }
</script>

<div class="max-w-6xl mx-auto px-4 py-8 bg-canvas text-ink transition-colors duration-200">
  <!-- Hero Section -->
  <div class="dashboard-hero mb-10 p-6 sm:p-8 bg-surface card-lingo rounded-3xl flex flex-col sm:flex-row items-center justify-between gap-6 border-2 border-slate-200">
    <div>
      <div class="inline-flex items-center gap-2 px-3 py-1 bg-tech-js border-2 border-b-4 border-tech-js-border rounded-full text-xs font-black uppercase tracking-wider mb-3 shadow-xs">
        Client-Side Learning Studio
      </div>
      <h1 class="text-3xl sm:text-4xl font-black font-display tracking-tight text-ink">
        Modern Web & Native Desktop Engineering
      </h1>
      <p class="text-ink-muted text-sm sm:text-base mt-2 max-w-2xl font-medium">
        13 comprehensive levels from zero-framework HTML craft to Svelte 5 runes and Tauri 2 desktop apps. Zero server lag, instant in-browser test validation, and 100% offline persistence.
      </p>
    </div>
    <div class="shrink-0 flex sm:flex-col gap-3">
      <div class="border-2 border-b-4 border-slate-200 rounded-2xl px-5 py-3 bg-white text-center shadow-xs">
        <div class="text-2xl font-black font-mono text-ink">13</div>
        <div class="text-[11px] font-bold text-ink-muted uppercase">Levels</div>
      </div>
      <div class="border-2 border-b-4 border-slate-200 rounded-2xl px-5 py-3 bg-white text-center shadow-xs">
        <div class="text-2xl font-black font-mono text-ink">53</div>
        <div class="text-[11px] font-bold text-ink-muted uppercase">Tracks</div>
      </div>
    </div>
  </div>

  <!-- Levels Grid -->
  <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
    {#each levels as lvl, index (lvl.id)}
      {@const style = getTechStyle(lvl.folder)}
      {@const stats = getLevelStats(lvl)}
      
      <!-- Level Card -->
      <!-- svelte-ignore a11y_click_events_have_key_events -->
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div
        data-sound="click"
        onclick={() => onSelectLevel(lvl.id)}
        class="dashboard-level-card card-lingo p-6 flex flex-col justify-between hover:-translate-y-1 cursor-pointer transition-all relative overflow-hidden bg-surface border-2 border-slate-200"
      >
        <!-- Top Row -->
        <div>
          <div class="flex items-center justify-between mb-3">
            <span class="text-xs font-mono font-bold text-ink-subtle uppercase tracking-wider">
              Level {index + 1}
            </span>
            <span class={`px-3 py-1 text-xs font-black rounded-full border-2 border-b-4 ${style.badgeBg} ${style.badgeBorder} ${style.textColor} shadow-xs`}>
              {style.name}
            </span>
          </div>

          <h3 class="text-xl font-black font-display text-ink leading-snug mb-2">
            {lvl.title.replace(/^Level \d+:\s*/, '')}
          </h3>
          <p class="text-xs sm:text-sm text-ink-muted line-clamp-2 mb-5 font-medium">
            {lvl.tagline}
          </p>
        </div>

        <!-- Meta & CTA -->
        <div class="pt-4 border-t-2 border-slate-100 space-y-3">
          <div class="text-xs font-mono text-ink-subtle flex items-center gap-2 font-bold whitespace-nowrap">
            <span>{lvl.tracks.length} {lvl.tracks.length === 1 ? 'track' : 'tracks'}</span>
            <span>•</span>
            <span>{stats.totalLessons} lessons</span>
          </div>
          <div class="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onclick={(e) => handleStartPractice(e, lvl.id)}
              class="w-full py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 border-2 border-emerald-700 border-b-4 border-b-emerald-800 active:translate-y-[2px] active:border-b-2 transition-all cursor-pointer"
            >
              <Play size={12} class="fill-current" />
              <span>Practice</span>
            </button>
            <button
              type="button"
              class="w-full py-2 px-3 rounded-xl bg-ink text-white text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 border-2 border-slate-900 border-b-4 border-b-slate-950 active:translate-y-[2px] active:border-b-2 transition-transform cursor-pointer"
            >
              <span>Explore</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </div>
    {/each}
  </div>
</div>
