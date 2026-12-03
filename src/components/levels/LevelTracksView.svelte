<script lang="ts">
  import { getLevel, getTrack, getLessonProjectInfo, isConceptualReadingLesson, type Track } from '../../lib/curriculum';
  import { isCompleted, isAssisted } from '../../lib/storage';
  import { SNAKE_LEVELS } from '../../data/snake_levels';
  import {
    ArrowLeft,
    Play,
    ChevronRight,
    Sparkles,
    Award
  } from '@lucide/svelte';

  interface LevelTracksProps {
    levelId: string;
    currentTrackId?: string;
    onBack?: () => void;
    onSelectLesson?: (trackId: string, lessonId: string) => void;
  }

  let {
    levelId,
    currentTrackId = '',
    onBack = () => {},
    onSelectLesson = (_trackId: string, _lessonId: string) => {}
  }: LevelTracksProps = $props();

  const level = $derived(getLevel(levelId));
  const snakeMeta = $derived(SNAKE_LEVELS.find((l) => l.id === levelId));

  let tracksData: Record<string, Track> = $state({});
  let loadingTracks = $state(true);
  let selectedTrackId = $state<string | 'all'>('all');
  let showProjectsOnly = $state(false);
  let prevTrackId = $state<string | null>(null);

  $effect(() => {
    if (currentTrackId !== prevTrackId) {
      prevTrackId = currentTrackId;

      if (currentTrackId && level?.tracks.some((t) => t.id === currentTrackId)) {
        selectedTrackId = currentTrackId;
      } else if (!currentTrackId) {
        selectedTrackId = 'all';
      }
    }
  });

  async function loadTracks() {
    if (!level) return;
    loadingTracks = true;

    await Promise.all(
      level.tracks.map(async (t) => {
        try {
          const loaded = await getTrack(t.id);

          if (loaded) {
            tracksData[t.id] = loaded;
          }
        } catch (e) {
          console.error('Failed to load track:', t.id, e);
        }
      })
    );

    loadingTracks = false;
  }

  $effect(() => {
    if (levelId) {
      loadTracks();
    }
  });

  // Level statistics
  let totalLessonsInLevel = $derived.by(() => {
    return level ? level.tracks.reduce((acc, t) => acc + t.lessonCount, 0) : 0;
  });

  let totalTestsInLevel = $derived.by(() => {
    return level ? level.tracks.reduce((acc, t) => acc + t.testCount, 0) : 0;
  });

  let completedLessonsInLevel = $derived.by(() => {
    let count = 0;

    if (!level) return 0;

    for (const t of level.tracks) {
      const fullTrack = tracksData[t.id];

      if (fullTrack) {
        for (const l of fullTrack.lessons) {
          if (isCompleted(l.id)) count++;
        }
      }
    }

    return count;
  });

  let progressPercentage = $derived.by(() => {
    if (totalLessonsInLevel === 0) return 0;

    return Math.round((completedLessonsInLevel / totalLessonsInLevel) * 100);
  });

  // Find the next incomplete lesson to start or continue immediately
  let nextLesson = $derived.by(() => {
    if (!level) return null;

    for (const t of level.tracks) {
      const fullTrack = tracksData[t.id];

      if (fullTrack) {
        for (const l of fullTrack.lessons) {
          if (!isCompleted(l.id)) {
            return { trackId: t.id, lessonId: l.id, title: l.title };
          }
        }
      }
    }

    if (level.tracks.length > 0 && tracksData[level.tracks[0].id]?.lessons?.length > 0) {
      const first = tracksData[level.tracks[0].id].lessons[0];

      return { trackId: level.tracks[0].id, lessonId: first.id, title: first.title };
    }

    return null;
  });

  function getTrackCompletedCount(trackId: string): number {
    const full = tracksData[trackId];

    if (!full) return 0;

    return full.lessons.filter((l) => isCompleted(l.id)).length;
  }
</script>

<div
  class="w-full h-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col overflow-hidden bg-canvas text-ink transition-colors duration-200"
>
  <!-- Top Navigation & Breadcrumb (Fixed) -->
  <div class="flex items-center justify-between gap-4 mb-3 shrink-0">
    <button
      type="button"
      data-sound="tick"
      onclick={onBack}
      class="btn-lingo-neutral text-xs py-1.5 px-3 flex items-center gap-2 cursor-pointer shadow-xs"
    >
      <ArrowLeft size={15} />
      <span>Back to Roadmap</span>
    </button>

    {#if snakeMeta}
      <div class="flex items-center gap-2 text-xs font-mono font-bold text-slate-500">
        <span>Level {snakeMeta.levelNumber}</span>
        <span>•</span>
        <span class="text-ink font-black">{snakeMeta.shortTitle}</span>
      </div>
    {/if}
  </div>

  {#if level}
    <!-- Main 2-Column Responsive Dashboard Layout (Fixed Viewport Height) -->
    <div class="flex-1 min-h-0 h-full flex flex-col lg:grid lg:grid-cols-12 gap-5 lg:gap-6 overflow-x-hidden lg:overflow-hidden">
      <!-- Left / Main Column (8 Cols): Scrollable Exercises & Chapters -->
      <div class="w-full lg:col-span-8 lg:h-full lg:min-h-0 overflow-x-hidden overflow-y-auto space-y-5 pr-1 lg:pr-3 scrollbar-themed pb-12 lg:pb-20 shrink-0 lg:shrink">
        <!-- Level Hero Banner -->
        <div class="track-hero-card bg-surface card-lingo rounded-3xl p-6 sm:p-7 relative overflow-hidden border-2 border-slate-200">
          <div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div class="flex items-center gap-4">
              <!-- Level Icon Badge with Dynamic Accent Color -->
              <div
                class="w-16 h-16 rounded-2xl border-2 border-b-6 flex flex-col items-center justify-center font-black shrink-0 shadow-xs"
                style={`background-color: ${snakeMeta?.color || '#3b82f6'}; border-color: ${snakeMeta?.borderColor || '#1d4ed8'}; color: ${snakeMeta?.textColor || '#ffffff'};`}
              >
                <span class="text-[10px] font-mono uppercase tracking-wider opacity-90">LVL</span>
                <span class="text-xl font-display font-black leading-none">{snakeMeta?.levelNumber || 1}</span>
              </div>

              <div>
                <div class="text-xs font-mono font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Curriculum Track Explorer
                </div>
                <h1 class="text-2xl sm:text-3xl font-black font-display text-ink tracking-tight">
                  {level.title}
                </h1>
                <p class="text-xs sm:text-sm text-slate-600 font-medium mt-1">
                  {level.tagline}
                </p>
              </div>
            </div>

            <!-- Direct Quick Action CTA -->
            {#if nextLesson}
              <button
                type="button"
                onclick={() => onSelectLesson(nextLesson.trackId, nextLesson.lessonId)}
                class="w-full sm:w-auto btn-lingo-primary text-xs py-2.5 px-4 flex items-center justify-center gap-2 cursor-pointer shrink-0 shadow-sm"
              >
                <Play size={14} class="fill-current" />
                <span>{completedLessonsInLevel > 0 ? 'Continue Lesson' : 'Start First Lesson'}</span>
                <ChevronRight size={14} />
              </button>
            {/if}
          </div>

          <!-- Hero Progress Meter -->
          <div class="mt-6 pt-5 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs font-mono">
            <div class="flex items-center gap-3">
              <span class="font-bold text-slate-600">
                Level Progress:
              </span>
              <span class="font-black text-ink">
                {completedLessonsInLevel} / {totalLessonsInLevel} Lessons
              </span>
              <span class="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold border border-emerald-200">
                {progressPercentage}%
              </span>
            </div>

            <!-- Progress Bar -->
            <div class="w-full sm:w-48 h-2.5 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
              <div
                class="h-full bg-emerald-500 rounded-full transition-all duration-500"
                style={`width: ${progressPercentage}%`}
              ></div>
            </div>
          </div>
        </div>

        <!-- Curriculum View Mode Toggle -->
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-surface p-2.5 rounded-2xl border-2 border-slate-200 shadow-xs">
          <div class="flex items-center gap-2">
            <button
              type="button"
              onclick={() => (showProjectsOnly = false)}
              class={`text-xs font-black px-3.5 py-1.5 rounded-xl border-2 transition-all cursor-pointer ${
                !showProjectsOnly
                  ? 'bg-amber-400 border-amber-600 text-amber-950 shadow-xs'
                  : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
              }`}
            >
              All Exercises
            </button>
            <button
              type="button"
              onclick={() => (showProjectsOnly = true)}
              class={`text-xs font-black px-3.5 py-1.5 rounded-xl border-2 transition-all cursor-pointer flex items-center gap-1.5 ${
                showProjectsOnly
                  ? 'bg-slate-900 border-slate-900 text-white shadow-xs'
                  : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
              }`}
            >
              <span>Projects Area</span>
            </button>
          </div>
          <span class="text-[11px] font-mono font-bold text-slate-500">
            {showProjectsOnly ? 'Showing multi-lesson projects & capstone drills' : 'Showing complete progressive syllabus'}
          </span>
        </div>

        <!-- Tracks & Structured Chapters List -->
        <div class="space-y-6">
          {#each level.tracks as trackMeta (trackMeta.id)}
            {#if selectedTrackId === 'all' || selectedTrackId === trackMeta.id}
              {@const fullTrack = tracksData[trackMeta.id]}
              {@const trackDone = getTrackCompletedCount(trackMeta.id)}

              <div class="track-chapter-box card-lingo p-6 sm:p-7 bg-surface rounded-3xl border-2 border-slate-200">
                <!-- Track Title & Sub-header -->
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b-2 border-slate-100 pb-4 mb-6">
                  <div>
                    <div class="flex items-center gap-2">
                      <span
                        class="w-2.5 h-2.5 rounded-full shrink-0"
                        style={`background-color: ${snakeMeta?.color || '#E34F26'};`}
                      ></span>
                      <h2 class="text-xl font-black font-display text-ink">
                        {trackMeta.title}
                      </h2>
                    </div>
                    <p class="text-xs text-slate-500 font-medium mt-1">
                      {fullTrack?.description || `${trackMeta.lessonCount} interactive exercises with ${trackMeta.testCount} unit assertions`}
                    </p>
                  </div>

                  <div class="flex items-center gap-2 self-start sm:self-auto font-mono text-xs">
                    <span class="px-2.5 py-1 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 font-bold">
                      {trackDone} / {trackMeta.lessonCount} solved
                    </span>
                  </div>
                </div>

                <!-- Lessons Content Area -->
                {#if loadingTracks && !fullTrack}
                  <div class="py-12 text-center text-xs font-mono text-slate-400">
                    Loading curriculum track lessons...
                  </div>
                {:else if fullTrack}
                  <!-- Check if track has structured chapters -->
                  {#if fullTrack.chapters && fullTrack.chapters.length > 0}
                    <div class="space-y-6">
                      {#each fullTrack.chapters as chapter (chapter.index)}
                        {@const chapterLessons = fullTrack.lessons.filter((l) =>
                          (chapter.lessonIds?.includes(l.id) || l.chapterIndex === chapter.index) &&
                          (!showProjectsOnly || getLessonProjectInfo(l, fullTrack) !== null)
                        )}
                        {#if chapterLessons.length > 0}
                          {@const chapterDone = chapterLessons.filter((l) => isCompleted(l.id)).length}
                          {@const isSeriesProject = chapterLessons.length > 1 && chapterLessons.every((l) => getLessonProjectInfo(l, fullTrack) !== null)}

                          <div class="rounded-2xl border border-slate-200/80 bg-slate-50/50 p-4">
                            <!-- Chapter Title Header -->
                            <div class="flex items-center justify-between mb-3.5 pb-2 border-b border-slate-200/60">
                              <div class="flex items-center gap-2">
                                <span class="text-xs font-mono font-black text-slate-500 uppercase">
                                  Ch {chapter.index}:
                                </span>
                                <h3 class="text-sm font-bold text-ink">
                                  {chapter.title}
                                </h3>
                                {#if isSeriesProject}
                                  <span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-50 border border-amber-300 text-amber-900">
                                    Series · {chapterLessons.length} steps
                                  </span>
                                {/if}
                              </div>
                              <span class="text-[11px] font-mono font-bold {chapterDone === chapterLessons.length ? 'text-emerald-700' : 'text-slate-500'}">
                                {chapterDone}/{chapterLessons.length}
                              </span>
                            </div>

                            {#if isSeriesProject}
                              <!-- Connected Series Project Stepper -->
                              <div class="relative pl-5 space-y-2.5 before:content-[''] before:absolute before:left-[13px] before:top-4 before:bottom-4 before:w-0.5 before:bg-slate-200">
                                {#each chapterLessons as lesson, lIdx (lesson.id)}
                                  {@const completed = isCompleted(lesson.id)}
                                  {@const assisted = isAssisted(lesson.id)}
                                  {@const projInfo = getLessonProjectInfo(lesson, fullTrack)}

                                  <!-- svelte-ignore a11y_click_events_have_key_events -->
                                  <!-- svelte-ignore a11y_no_static_element_interactions -->
                                  <div
                                    data-sound="click"
                                    onclick={() => onSelectLesson(trackMeta.id, lesson.id)}
                                    class={`relative p-3 rounded-xl border-2 border-b-4 flex items-center justify-between gap-3 cursor-pointer transition-all active:translate-y-[2px] active:border-b-2 ${
                                      completed
                                        ? 'bg-emerald-50 border-emerald-300 border-b-emerald-500 text-emerald-950'
                                        : 'bg-white border-slate-200 border-b-slate-300 hover:border-amber-300 text-ink'
                                    }`}
                                  >
                                    <!-- Step Node on Timeline -->
                                    <div
                                      class={`-ml-8 mr-1 w-6 h-6 rounded-full border-2 flex items-center justify-center text-[11px] font-mono font-black shrink-0 z-10 ${
                                        completed
                                          ? 'bg-emerald-500 border-emerald-600 text-white'
                                          : 'bg-white border-slate-300 text-slate-600'
                                      }`}
                                    >
                                      {completed ? '✓' : lIdx + 1}
                                    </div>

                                    <div class="flex-1 min-w-0 flex items-center gap-2">
                                      <span class="text-xs sm:text-sm font-bold truncate">
                                        {lesson.title}
                                      </span>
                                      {#if projInfo}
                                        <span
                                          class={`px-1.5 py-0.5 rounded text-[9px] font-mono font-black border shrink-0 ${
                                            completed
                                              ? 'bg-emerald-100 border-emerald-300 text-emerald-900'
                                              : 'bg-amber-50 border-amber-300 text-amber-900'
                                          }`}
                                        >
                                          {projInfo.type === 'multi-lesson' ? (projInfo.step ? `Step ${projInfo.step}/${projInfo.totalSteps}` : `Step ${lIdx + 1}`) : 'Capstone'}
                                        </span>
                                      {/if}
                                    </div>

                                    <div class="shrink-0 flex items-center gap-2">
                                      {#if assisted}
                                        <span class="text-[9px] font-mono px-1.5 py-0.5 rounded bg-amber-50 border border-amber-300 text-amber-800 font-bold">
                                          peek
                                        </span>
                                      {/if}
                                      <span class="text-[11px] font-mono font-bold {completed ? 'text-emerald-700' : 'text-slate-400'}">
                                        {completed ? 'Done' : 'Start'}
                                      </span>
                                      <Play size={11} class={completed ? 'text-emerald-600' : 'text-slate-400'} />
                                    </div>
                                  </div>
                                {/each}
                              </div>
                            {:else}
                              <!-- Lessons Grid for this Chapter -->
                              <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                                {#each chapterLessons as lesson, lIdx (lesson.id)}
                                  {@const completed = isCompleted(lesson.id)}
                                  {@const assisted = isAssisted(lesson.id)}
                                  {@const projInfo = getLessonProjectInfo(lesson, fullTrack)}

                                  <!-- svelte-ignore a11y_click_events_have_key_events -->
                                  <!-- svelte-ignore a11y_no_static_element_interactions -->
                                  <div
                                    data-sound="click"
                                    onclick={() => onSelectLesson(trackMeta.id, lesson.id)}
                                    class={`p-3 rounded-xl border-2 border-b-4 flex items-center justify-between cursor-pointer transition-all active:translate-y-[2px] active:border-b-2 ${
                                      completed
                                        ? 'bg-emerald-50 border-emerald-300 border-b-emerald-500 text-emerald-950'
                                        : 'bg-white border-slate-200 border-b-slate-300 hover:border-slate-300 text-ink'
                                    }`}
                                  >
                                    <div class="flex items-center gap-2 min-w-0 pr-1.5">
                                      <div class="shrink-0">
                                        {#if completed}
                                          <div class="w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center font-bold text-[10px] shadow-xs">
                                            ✓
                                          </div>
                                        {:else}
                                          <div class="w-5 h-5 rounded-full border border-slate-300 flex items-center justify-center text-[10px] font-mono font-bold text-slate-500 bg-slate-50">
                                            {lIdx + 1}
                                          </div>
                                        {/if}
                                      </div>
                                      <span class="text-xs font-bold truncate">
                                        {lesson.title}
                                      </span>
                                      {#if projInfo}
                                        <span
                                          class={`px-1.5 py-0.5 rounded text-[9px] font-mono font-black border shrink-0 ${
                                            completed
                                              ? 'bg-emerald-100 border-emerald-300 text-emerald-900'
                                              : 'bg-amber-50 border-amber-300 text-amber-900'
                                          }`}
                                        >
                                          {projInfo.type === 'multi-lesson' ? (projInfo.step ? `Project (${projInfo.step}/${projInfo.totalSteps})` : 'Project') : 'Capstone'}
                                        </span>
                                      {:else if isConceptualReadingLesson(lesson, fullTrack)}
                                        <span class="px-1.5 py-0.5 rounded text-[9px] font-mono font-black bg-blue-50 border border-blue-200 text-blue-900 shrink-0">
                                          Reading
                                        </span>
                                      {/if}
                                    </div>

                                    <div class="shrink-0 flex items-center gap-1">
                                      {#if assisted}
                                        <span class="text-[9px] font-mono px-1.5 py-0.5 rounded bg-amber-50 border border-amber-300 text-amber-800 font-bold">
                                          peek
                                        </span>
                                      {/if}
                                      <Play size={11} class="text-slate-400" />
                                    </div>
                                  </div>
                                {/each}
                              </div>
                            {/if}
                          </div>
                        {/if}
                      {/each}
                    </div>
                  {:else}
                    <!-- Fallback: Clean 3-Column Responsive Grid -->
                    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {#each fullTrack.lessons.filter((l) => !showProjectsOnly || getLessonProjectInfo(l, fullTrack) !== null) as lesson, lIdx (lesson.id)}
                        {@const completed = isCompleted(lesson.id)}
                        {@const assisted = isAssisted(lesson.id)}
                        {@const projInfo = getLessonProjectInfo(lesson, fullTrack)}

                        <!-- svelte-ignore a11y_click_events_have_key_events -->
                        <!-- svelte-ignore a11y_no_static_element_interactions -->
                        <div
                          data-sound="click"
                          onclick={() => onSelectLesson(trackMeta.id, lesson.id)}
                          class={`p-3 rounded-2xl border-2 border-b-4 flex items-center justify-between cursor-pointer transition-all active:translate-y-[2px] active:border-b-2 ${
                            completed
                              ? 'bg-emerald-50 border-emerald-400 border-b-emerald-600'
                              : 'bg-white border-slate-200 border-b-slate-300 hover:border-slate-300 text-ink'
                          }`}
                        >
                          <div class="flex items-center gap-2 min-w-0 pr-2">
                            <div class="shrink-0">
                              {#if completed}
                                <div class="w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center font-bold text-[10px] shadow-xs">
                                  ✓
                                </div>
                              {:else}
                                <div class="w-5 h-5 rounded-full border border-slate-300 flex items-center justify-center text-[10px] font-mono font-bold text-slate-500 bg-slate-50">
                                  {lIdx + 1}
                                </div>
                              {/if}
                            </div>
                            <span class="text-xs font-bold text-ink truncate">
                              {lesson.title}
                            </span>
                            {#if projInfo}
                              <span
                                class={`px-1.5 py-0.5 rounded text-[9px] font-mono font-black border shrink-0 ${
                                  completed
                                    ? 'bg-emerald-100 border-emerald-300 text-emerald-900'
                                    : 'bg-amber-50 border-amber-300 text-amber-900'
                                }`}
                              >
                                {projInfo.type === 'multi-lesson' ? (projInfo.step ? `Project (${projInfo.step}/${projInfo.totalSteps})` : 'Project') : 'Capstone'}
                              </span>
                            {:else if isConceptualReadingLesson(lesson, fullTrack)}
                              <span class="px-1.5 py-0.5 rounded text-[9px] font-mono font-black bg-blue-50 border border-blue-200 text-blue-900 shrink-0">
                                Reading
                              </span>
                            {/if}
                          </div>

                          <div class="shrink-0 flex items-center gap-1">
                            {#if assisted}
                              <span class="text-[9px] font-mono px-1.5 py-0.5 rounded bg-amber-50 border border-amber-300 text-amber-800 font-bold">
                                peek
                              </span>
                            {/if}
                            <Play size={12} class="text-slate-400" />
                          </div>
                        </div>
                      {/each}
                    </div>
                  {/if}
                {/if}
              </div>
            {/if}
          {/each}
        </div>
      </div>

      <!-- Right Column (4 Cols): Scrollable Level Mastery & Stats Sidebar -->
      <div class="w-full lg:col-span-4 lg:h-full lg:min-h-0 overflow-x-hidden overflow-y-auto space-y-3 pr-1 lg:pr-2 scrollbar-themed pb-4 shrink-0 lg:shrink">
        <!-- Level Mastery Card -->
        <div class="track-sidebar-card card-lingo p-4 sm:p-5 bg-surface rounded-3xl space-y-3.5 border-2 border-slate-200">
          <div class="flex items-center justify-between">
            <h3 class="text-xs font-black font-display text-ink uppercase tracking-wider flex items-center gap-1.5">
              <Award size={15} class="text-amber-500 shrink-0" />
              <span>Level Mastery</span>
            </h3>
            <span class="text-xs font-mono font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
              Level {snakeMeta?.levelNumber || 1}
            </span>
          </div>

          <!-- Progress Ring / Stat Box -->
          <div class="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between">
            <div>
              <div class="text-xl font-black font-display text-ink">
                {progressPercentage}%
              </div>
              <div class="text-[11px] font-bold text-slate-500 font-mono">
                Completion Rate
              </div>
            </div>
            <div class="text-right">
              <div class="text-sm font-mono font-black text-emerald-600">
                {completedLessonsInLevel} / {totalLessonsInLevel}
              </div>
              <div class="text-[11px] font-mono text-slate-500">
                Exercises Solved
              </div>
            </div>
          </div>

          <!-- Metrics Grid -->
          <div class="grid grid-cols-2 gap-2.5 text-xs font-mono">
            <div class="p-2.5 rounded-xl bg-white border border-slate-200">
              <div class="text-slate-400 text-[10px] uppercase font-bold">Tracks</div>
              <div class="text-sm font-black text-ink mt-0.5">
                {level.tracks.length}
              </div>
            </div>
            <div class="p-2.5 rounded-xl bg-white border border-slate-200">
              <div class="text-slate-400 text-[10px] uppercase font-bold">Assertions</div>
              <div class="text-sm font-black text-ink mt-0.5">
                {totalTestsInLevel}
              </div>
            </div>
          </div>
        </div>

        <!-- Vertical Track Selection List -->
        <div class="track-sidebar-card card-lingo p-4 sm:p-5 bg-surface rounded-3xl space-y-3 border-2 border-slate-200">
          <div class="flex items-center justify-between">
            <h3 class="text-xs font-black font-display text-ink uppercase tracking-wider flex items-center gap-1.5">
              <span>Track Selection</span>
            </h3>
            <span class="text-[11px] font-mono font-bold text-slate-500">
              {level.tracks.length} {level.tracks.length === 1 ? 'Track' : 'Tracks'}
            </span>
          </div>

          <div class="space-y-2">
            {#if level.tracks.length > 1}
              <!-- All Tracks Button -->
              <button
                type="button"
                onclick={() => (selectedTrackId = 'all')}
                class={`w-full text-left p-2.5 rounded-xl border-2 transition-all cursor-pointer group active:translate-y-[1px] ${
                  selectedTrackId === 'all'
                    ? 'bg-amber-50/80 border-amber-400 border-b-4 shadow-xs text-ink'
                    : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700'
                }`}
              >
                <div class="flex items-center justify-between text-xs font-bold">
                  <span class="flex items-center gap-2">
                    <span class={`w-2 h-2 rounded-full ${selectedTrackId === 'all' ? 'bg-amber-500' : 'bg-slate-300'}`}></span>
                    All Tracks
                  </span>
                  <span class="font-mono text-[11px] px-1.5 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600 font-bold">
                    {level.tracks.length}
                  </span>
                </div>
              </button>
            {/if}

            {#each level.tracks as t (t.id)}
              {@const comp = getTrackCompletedCount(t.id)}
              {@const pct = t.lessonCount > 0 ? Math.round((comp / t.lessonCount) * 100) : 0}
              {@const isSelected = selectedTrackId === t.id}
              <button
                type="button"
                onclick={() => (selectedTrackId = t.id)}
                class={`w-full text-left p-2.5 rounded-xl border-2 transition-all cursor-pointer group active:translate-y-[1px] ${
                  isSelected
                    ? 'bg-amber-50/80 border-amber-400 border-b-4 shadow-xs text-ink'
                    : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700'
                }`}
              >
                <div class="flex items-center justify-between text-xs font-bold mb-1.5">
                  <span class="truncate pr-2 group-hover:text-amber-900 transition-colors">
                    {t.title}
                  </span>
                  <span class="font-mono text-[11px] text-slate-500 shrink-0 font-bold">
                    {comp}/{t.lessonCount}
                  </span>
                </div>
                <div class="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    class="h-full bg-emerald-500 rounded-full transition-all duration-300"
                    style={`width: ${pct}%`}
                  ></div>
                </div>
              </button>
            {/each}
          </div>
        </div>

        <!-- Key Skills Covered -->
        <div class="track-sidebar-card card-lingo p-4 sm:p-5 bg-surface rounded-3xl space-y-2.5 border-2 border-slate-200">
          <h3 class="text-xs font-black font-display text-ink uppercase tracking-wider flex items-center gap-1.5">
            <Sparkles size={14} class="text-purple-500 shrink-0" />
            <span>Key Competencies</span>
          </h3>

          <div class="flex flex-wrap gap-1.5">
            <span class="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold font-mono">
              Semantic Markup
            </span>
            <span class="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold font-mono">
              Document Architecture
            </span>
            <span class="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold font-mono">
              Form Validations
            </span>
            <span class="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold font-mono">
              Accessibility & ARIA
            </span>
            <span class="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold font-mono">
              Offline Evaluation
            </span>
          </div>
        </div>
      </div>
    </div>
  {/if}
</div>
