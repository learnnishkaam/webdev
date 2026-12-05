<script lang="ts">
  import { onMount } from 'svelte';
  import confetti from 'canvas-confetti';
  import {
    X,
    ArrowRight,
    ArrowDown,
    BookOpen,
    Check
  } from '@lucide/svelte';
  import { getLevelCompletion, isCompleted } from '../../lib/storage';
  import { getNextUnsolvedLessonInLevel } from '../../lib/curriculum';
  import { SNAKE_LEVELS, type SnakeLevelItem } from '../../data/snake_levels';

  interface CurriculumExplorerProps {
    onSelectLevel?: (levelId: string) => void;
    onSelectLesson?: (trackId: string, lessonId: string) => void;
  }

  let {
    onSelectLevel = (_levelId: string) => {},
    onSelectLesson = (_trackId: string, _lessonId: string) => {}
  }: CurriculumExplorerProps = $props();

  const totalLevels = SNAKE_LEVELS.length;
  const totalTracks = SNAKE_LEVELS.reduce((sum, l) => sum + l.trackCount, 0);
  const totalLessons = SNAKE_LEVELS.reduce((sum, l) => sum + l.lessonCount, 0);

  interface SnakeSegment {
    d: string;
    percent: number;
    color: string;
  }

  let activeModalLevel: SnakeLevelItem | null = $state(null);
  let canvasEl = $state<HTMLDivElement | null>(null);
  let canvasBox = $state({ width: 1000, height: 600 });
  let snakePathD = $state('');
  let snakeSegments = $state<SnakeSegment[]>([]);

  const levelProgressMap = $derived.by(() => {
    const map: Record<string, ReturnType<typeof getLevelCompletion>> = {};

    for (const lvl of SNAKE_LEVELS) {
      map[lvl.id] = getLevelCompletion(lvl.id, lvl.lessonCount);
    }

    return map;
  });

  const firstIncompleteLevelNum = $derived(
    SNAKE_LEVELS.find((l) => {
      const p = levelProgressMap[l.id];

      return !p || p.percent < 100;
    })?.levelNumber ?? 1
  );

  function updateSnakePath() {
    if (!canvasEl) return;

    const box = canvasEl.getBoundingClientRect();

    if (box.width <= 0 || box.height <= 0) return;

    canvasBox = { width: box.width, height: box.height };

    const pts: Array<{ x: number; y: number; row: number; lvl: SnakeLevelItem }> = [];

    for (let num = 1; num <= SNAKE_LEVELS.length; num++) {
      const btn = canvasEl.querySelector(`[data-level-num="${num}"]`);

      if (!(btn instanceof HTMLElement)) continue;

      const r = btn.getBoundingClientRect();
      const lvl = SNAKE_LEVELS[num - 1];

      pts.push({
        x: r.left - box.left + r.width / 2,
        y: r.top - box.top + r.height / 2,
        row: lvl?.row ?? 0,
        lvl
      });
    }

    if (pts.length < 2) return;

    let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    const turnOffset = Math.min(82, Math.max(46, box.width * 0.065));
    const segs: SnakeSegment[] = [];

    for (let i = 1; i < pts.length; i++) {
      const prev = pts[i - 1];
      const curr = pts[i];
      let segCmd = '';

      if (prev.row === curr.row) {
        segCmd = `L ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
      } else if (curr.x >= prev.x - 10) {
        // Right-side U-turn (Row 0 -> Row 1: L5 -> L6)
        const cx = Math.max(prev.x, curr.x) + turnOffset;
        segCmd = `C ${cx.toFixed(1)} ${prev.y.toFixed(1)}, ${cx.toFixed(1)} ${curr.y.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
      } else {
        // Left-side U-turn (Row 1 -> Row 2: L9 -> L10)
        const cx = Math.min(prev.x, curr.x) - turnOffset;
        segCmd = `C ${cx.toFixed(1)} ${prev.y.toFixed(1)}, ${cx.toFixed(1)} ${curr.y.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
      }

      d += ` ${segCmd}`;
      const prog = levelProgressMap[prev.lvl.id] ?? getLevelCompletion(prev.lvl.id, prev.lvl.lessonCount);

      segs.push({
        d: `M ${prev.x.toFixed(1)} ${prev.y.toFixed(1)} ${segCmd}`,
        percent: prog.percent,
        color: prev.lvl.color
      });
    }

    snakePathD = d;
    snakeSegments = segs;
  }

  onMount(() => {
    if (!canvasEl) return;

    const raf = requestAnimationFrame(updateSnakePath);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateSnakePath) : null;

    ro?.observe(canvasEl);

    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
    };
  });

  function handleOpenLevel(lvl: SnakeLevelItem) {
    activeModalLevel = lvl;
  }

  async function handleDirectStart(lvl: SnakeLevelItem) {
    activeModalLevel = null;

    const next = await getNextUnsolvedLessonInLevel(lvl.id, isCompleted);

    if (next && onSelectLesson) {
      onSelectLesson(next.trackId, next.lessonId);
    } else if (lvl.firstTrackId && lvl.firstLessonId && onSelectLesson) {
      onSelectLesson(lvl.firstTrackId, lvl.firstLessonId);
    } else {
      onSelectLevel(lvl.id);
    }
  }

  function handleViewAllTracks(lvl: SnakeLevelItem) {
    activeModalLevel = null;
    onSelectLevel(lvl.id);
  }

  function triggerCelebration() {
    confetti({
      particleCount: 120,
      spread: 90,
      origin: { y: 0.6 }
    });
  }
</script>

<!-- Fixed-Window Full Viewport Snake Canvas -->
<div
  class="w-full h-[calc(100vh-4rem)] flex flex-col bg-canvas p-3 sm:p-5 select-none overflow-hidden relative transition-colors duration-200"
>
  <!-- Top Information Bar -->
  <div class="explorer-top-bar flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3 px-1 sm:px-2">
    <div>
      <h2 class="text-base sm:text-lg font-black font-display text-ink">
        13-Level Master Curriculum Path
      </h2>
      <p class="text-xs text-slate-500 font-medium hidden sm:block">
        Navigate the entire curriculum from HTML5 through native Tauri 2 desktop apps without scrolling. Click any level node to practice.
      </p>
    </div>

    <!-- Quick Stats -->
    <div class="flex items-center gap-1.5 sm:gap-2 text-xs font-mono font-bold self-start sm:self-auto overflow-x-auto max-w-full pb-1 sm:pb-0">
      <div class="explorer-stat-pill px-2.5 py-1 rounded-xl bg-white border-2 border-slate-200 text-slate-700 shadow-xs shrink-0">
        <span class="text-ink font-black">{totalLevels}</span> Levels
      </div>
      <div class="explorer-stat-pill px-2.5 py-1 rounded-xl bg-white border-2 border-slate-200 text-slate-700 shadow-xs shrink-0">
        <span class="text-ink font-black">{totalTracks}</span> Tracks
      </div>
      <div class="explorer-stat-pill px-2.5 py-1 rounded-xl bg-white border-2 border-slate-200 text-slate-700 shadow-xs shrink-0">
        <span class="text-ink font-black">{totalLessons.toLocaleString()}</span> Lessons
      </div>
    </div>
  </div>

  <!-- The 3-Row Snake Grid Container -->
  <div
    bind:this={canvasEl}
    class="snake-canvas-box flex-1 w-full bg-surface card-lingo rounded-3xl p-4 sm:p-8 border-2 border-b-6 border-slate-200 relative flex flex-col justify-around shadow-xs overflow-hidden transition-colors duration-200"
    style="background-image: radial-gradient(rgba(148, 163, 184, 0.22) 1px, transparent 1px); background-size: 22px 22px;"
  >
    <!-- Connecting Background Snake SVG Path (aligned to live node centers) -->
    {#if snakePathD}
      <svg
        class="snake-svg-track absolute inset-0 w-full h-full pointer-events-none z-0"
        viewBox={`0 0 ${canvasBox.width} ${canvasBox.height}`}
      >
        <path
          d={snakePathD}
          fill="none"
          stroke="var(--snake-track)"
          stroke-width="18"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        <path
          d={snakePathD}
          fill="none"
          stroke="var(--snake-dash)"
          stroke-width="4.5"
          stroke-linecap="round"
          stroke-linejoin="round"
          stroke-dasharray="7 9"
        />
        <!-- Per-level completion fill along each track segment -->
        {#each snakeSegments as seg}
          {#if seg.percent > 0}
            <path
              d={seg.d}
              pathLength="100"
              fill="none"
              stroke={seg.color}
              stroke-width="10"
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-dasharray="100"
              stroke-dashoffset={100 - seg.percent}
              style="transition: stroke-dashoffset 0.5s ease;"
            />
          {/if}
        {/each}
      </svg>
    {/if}

    {#snippet levelNode(lvl: SnakeLevelItem)}
      {@const IconComp = lvl.icon}
      {@const progress = levelProgressMap[lvl.id] ?? { completed: 0, total: lvl.lessonCount, percent: 0 }}
      {@const completed = progress.total > 0 && progress.completed >= progress.total}
      {@const isCurrent = lvl.levelNumber === firstIncompleteLevelNum}

      <div class="level-node-wrapper flex flex-col items-center group relative">
        {#if isCurrent}
          <span class="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full bg-slate-900 text-white text-[9px] font-black uppercase tracking-wider mb-1.5 shadow-sm">
            {progress.completed > 0 ? `${progress.percent}%` : 'Start'}
          </span>
        {/if}

        <div class="relative">
          {#if isCurrent}
            <div
              class="absolute -inset-1.5 rounded-full opacity-35 animate-pulse pointer-events-none"
              style={`border: 3px solid ${lvl.color};`}
            ></div>
          {/if}

          {#if progress.percent > 0 && !completed}
            <svg
              class="absolute -inset-2 w-[calc(100%+16px)] h-[calc(100%+16px)] -rotate-90 pointer-events-none"
              viewBox="0 0 100 100"
            >
              <circle
                cx="50"
                cy="50"
                r="46"
                fill="none"
                stroke="rgba(148, 163, 184, 0.25)"
                stroke-width="5"
              />
              <circle
                cx="50"
                cy="50"
                r="46"
                fill="none"
                stroke={lvl.color}
                stroke-width="5"
                stroke-linecap="round"
                pathLength="100"
                stroke-dasharray="100"
                stroke-dashoffset={100 - progress.percent}
              />
            </svg>
          {/if}

          <!-- Big 3D Stepping Circle -->
          <button
            type="button"
            data-level-num={lvl.levelNumber}
            onclick={() => handleOpenLevel(lvl)}
            class="level-circle-btn w-14 h-14 sm:w-20 sm:h-20 md:w-[88px] md:h-[88px] rounded-full border-3 sm:border-4 border-b-6 sm:border-b-8 flex flex-col items-center justify-center transition-all active:translate-y-2 active:border-b-4 cursor-pointer shadow-md relative will-change-transform"
            style={`background-color: ${lvl.color}; border-color: ${lvl.borderColor}; color: ${lvl.textColor};`}
            title={`${lvl.title} (${progress.completed}/${progress.total} completed)`}
          >
            <!-- Glossy Top Arc -->
            <div class="absolute top-1 sm:top-1.5 left-2 sm:left-3 right-2 sm:right-3 h-3 sm:h-4 rounded-full bg-white/25 pointer-events-none"></div>

            <IconComp size={24} strokeWidth={2.5} class="drop-shadow-xs" />
            <span class="text-[10px] sm:text-xs font-black font-mono mt-0.5 tracking-tight uppercase">
              L{lvl.levelNumber}
            </span>
          </button>

          {#if completed}
            <span
              class="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-emerald-500 border-2 border-white text-white flex items-center justify-center shadow-sm"
              title="Level Completed"
            >
              <Check size={12} strokeWidth={3} />
            </span>
          {/if}
        </div>

        <!-- Label Below -->
        <div class="mt-2 text-center max-w-[160px] bg-surface/90 backdrop-blur-[2px] px-2 py-0.5 rounded-lg">
          <div class="text-[11px] sm:text-sm font-black text-ink leading-tight truncate">
            {lvl.shortTitle}
          </div>
          <div class="text-[11px] text-slate-500 font-semibold hidden md:block whitespace-nowrap">
            {#if progress.completed > 0}
              {progress.completed}/{progress.total} solved • {progress.percent}%
            {:else}
              {lvl.trackCount} {lvl.trackCount === 1 ? 'track' : 'tracks'} • {lvl.lessonCount} lessons
            {/if}
          </div>
        </div>
      </div>
    {/snippet}

    <!-- ROW 1: Levels 1 -> 5 (Left to Right) -->
    <div class="relative z-10 grid grid-cols-5 gap-1.5 sm:gap-3 items-center w-full">
      {#each SNAKE_LEVELS.filter(l => l.row === 0) as lvl}
        {@render levelNode(lvl)}
      {/each}
    </div>

    <!-- ROW 2: Levels 6 -> 9 (Right to Left Snake Curve) -->
    <div class="relative z-10 grid grid-cols-5 gap-1.5 sm:gap-3 items-center w-full">
      <!-- Col 0 Phase Badge -->
      <div class="flex items-center justify-center">
        <div class="hidden sm:flex flex-col items-center gap-1 px-3 py-2 rounded-2xl bg-slate-100/90 border border-slate-200 text-center">
          <span class="text-[10px] font-mono font-black uppercase tracking-wider text-slate-500">Phase 2</span>
          <span class="text-xs font-bold text-slate-700 leading-tight">Core JS &amp; TS</span>
          <ArrowDown size={14} class="text-slate-400 mt-0.5" />
        </div>
      </div>

      {#each [9, 8, 7, 6] as lNum}
        {@render levelNode(SNAKE_LEVELS.find(l => l.levelNumber === lNum)!)}
      {/each}
    </div>

    <!-- ROW 3: Levels 10 -> 13 (Left to Right) -->
    <div class="relative z-10 grid grid-cols-5 gap-1.5 sm:gap-3 items-center w-full">
      <!-- Col 0 Phase Badge -->
      <div class="flex items-center justify-center">
        <div class="hidden sm:flex flex-col items-center gap-1 px-3 py-2 rounded-2xl bg-slate-100/90 border border-slate-200 text-center">
          <span class="text-[10px] font-mono font-black uppercase tracking-wider text-slate-500">Phase 3</span>
          <span class="text-xs font-bold text-slate-700 leading-tight">Systems &amp; App</span>
          <ArrowRight size={14} class="text-slate-400 mt-0.5" />
        </div>
      </div>

      {#each SNAKE_LEVELS.filter(l => l.row === 2) as lvl}
        {@render levelNode(lvl)}
      {/each}
    </div>
  </div>

  <!-- Duolingo-Style Popover Dialog for the Clicked Level -->
  {#if activeModalLevel}
    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div
      onclick={() => (activeModalLevel = null)}
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
    >
      <div
        onclick={(e) => e.stopPropagation()}
        class="w-full max-w-md bg-surface card-lingo rounded-3xl p-6 sm:p-7 border-3 border-b-8 border-slate-300 shadow-2xl relative"
      >
        <!-- Close Button -->
        <button
          type="button"
          data-sound="tick"
          onclick={() => (activeModalLevel = null)}
          class="absolute top-4 right-4 w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center cursor-pointer transition-colors"
          aria-label="Close"
        >
          <X size={16} />
        </button>

        <!-- Badge -->
        <div
          class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider mb-3 shadow-xs"
          style={`background-color: ${activeModalLevel.color}; border: 2px solid ${activeModalLevel.borderColor}; color: ${activeModalLevel.textColor};`}
        >
          <span>Level {activeModalLevel.levelNumber}</span>
          <span>•</span>
          <span>{activeModalLevel.badgeText}</span>
        </div>

        <h3 class="text-xl sm:text-2xl font-black font-display text-ink tracking-tight mb-2">
          {activeModalLevel.title}
        </h3>
        <p class="text-xs sm:text-sm text-slate-500 font-medium mb-5 leading-relaxed">
          {activeModalLevel.tagline}
        </p>

        <!-- Stats Grid -->
        <div class="p-3.5 rounded-2xl bg-slate-50 border-2 border-slate-200 flex items-center justify-around mb-6 text-xs font-mono font-bold text-slate-600">
          <div>
            <span class="text-ink font-black text-sm">{activeModalLevel.trackCount}</span>
            <span class="text-[10px] text-slate-400 block font-sans uppercase font-bold">Tracks</span>
          </div>
          <div class="w-px h-7 bg-slate-200"></div>
          <div>
            <span class="text-ink font-black text-sm">{activeModalLevel.lessonCount}</span>
            <span class="text-[10px] text-slate-400 block font-sans uppercase font-bold">Lessons</span>
          </div>
          <div class="w-px h-7 bg-slate-200"></div>
          <div>
            <span class="text-ink font-black text-sm">{activeModalLevel.testCount}</span>
            <span class="text-[10px] text-slate-400 block font-sans uppercase font-bold">Assertions</span>
          </div>
        </div>

        <!-- Action Buttons -->
        <div class="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onclick={() => handleDirectStart(activeModalLevel!)}
            class="flex-1 py-3.5 px-4 rounded-2xl font-black text-sm uppercase tracking-wider border-2 border-b-6 transition-all active:translate-y-1 active:border-b-2 flex items-center justify-center gap-2 cursor-pointer shadow-md"
            style={`background-color: ${activeModalLevel.color}; border-color: ${activeModalLevel.borderColor}; color: ${activeModalLevel.textColor};`}
          >
            <span>START PRACTICE</span>
            <ArrowRight size={16} />
          </button>

          <button
            type="button"
            onclick={() => handleViewAllTracks(activeModalLevel!)}
            class="py-3.5 px-4 rounded-2xl font-black text-xs uppercase tracking-wider border-2 border-b-4 border-slate-300 bg-slate-100 hover:bg-slate-200 text-slate-700 transition-all active:translate-y-1 active:border-b-2 flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <BookOpen size={15} />
            <span>View Tracks</span>
          </button>
        </div>
      </div>
    </div>
  {/if}
</div>
