<script lang="ts">
  import { onMount } from 'svelte';
  import confetti from 'canvas-confetti';
  import {
    getLesson,
    getTrack,
    getTrackLocation,
    getLessonProjectInfo,
    isConceptualReadingLesson,
    type Lesson,
    type Track,
    type TrackLocationInfo
  } from '../../lib/curriculum';
  import { evaluateCode, type TestResult } from '../../lib/validator';
  import { enhanceLessonHtml } from '../../lib/contentFormatter';
  import { playSound } from '../../lib/sound';
  import {
    markCompleted,
    isCompleted,
    markAssisted,
    saveDraft,
    getDraft,
    saveProjectCode,
    getProjectCode,
    setCurrentLesson
  } from '../../lib/storage';
  import CodeMirrorEditor from '../editor/CodeMirrorEditor.svelte';
  import BrowserPreview from './BrowserPreview.svelte';
  import TestResultsPanel from './TestResultsPanel.svelte';
  import KeyboardShortcutsModal from '../common/KeyboardShortcutsModal.svelte';
  import WindowControls from '../common/WindowControls.svelte';
  import {
    ArrowLeft,
    ArrowRight,
    Play,
    RotateCcw,
    CheckCircle2,
    HelpCircle,
    Keyboard,
    BookOpen
  } from '@lucide/svelte';

  interface StudioProps {
    trackId: string;
    lessonId: string;
    onBack?: () => void;
    onNavigateLesson?: (trackId: string, lessonId: string) => void;
  }

  let {
    trackId,
    lessonId,
    onBack = () => {},
    onNavigateLesson = (_trackId: string, _lessonId: string) => {}
  }: StudioProps = $props();

  let track = $state<Track | null>(null);
  let lesson = $state<Lesson | null>(null);
  let trackLocation: TrackLocationInfo | undefined = $state(undefined);

  // Lesson index in current track
  let currentLessonIndex: number = $derived.by(() => {
    if (!track || !lesson) return 0;
    const idx = track.lessons.findIndex(l => l.id === lesson?.id);

    return idx !== -1 ? idx + 1 : 0;
  });

  let totalLessonsInTrack: number = $derived(track?.lessons.length || 0);
  let projectInfo = $derived(getLessonProjectInfo(lesson || undefined, track || undefined));
  let isConceptualReading: boolean = $derived(isConceptualReadingLesson(lesson || undefined, track || undefined));
  let isReadingLesson: boolean = $derived(isConceptualReading || (!lesson?.tests || lesson.tests.length === 0));

  let hasSolution: boolean = $derived(
    Boolean(
      lesson?.solutionCodes &&
      (lesson.solutionCodes.html?.trim() ||
       lesson.solutionCodes.css?.trim() ||
       lesson.solutionCodes.js?.trim() ||
       lesson.solutionCodes.ts?.trim())
    )
  );

  function handleContinueReading() {
    if (lesson) {
      markCompleted(lesson.id);
      allPassed = true;
    }

    goToNext();
  }

  // Active code tabs
  let activeTab: 'html' | 'css' | 'js' = $state('html');
  let userHtml = $state('');
  let userCss = $state('');
  let userJs = $state('');

  // Tests & Evaluation
  let testResults: TestResult[] = $state([]);
  let testLogs: string[] = $state([]);
  let isRunningTests = $state(false);
  let allPassed = $state(false);
  let showHints = $state(false);
  let showSolutionModal = $state(false);
  let showShortcutsModal = $state(false);
  let previewRefreshKey = $state(0);
  let studioContainer = $state<HTMLElement | null>(null);

  function handleRefreshPreview() {
    previewRefreshKey++;
  }

  async function loadCurrentLesson() {
    try {
      track = (await getTrack(trackId)) || null;
      lesson = (await getLesson(trackId, lessonId)) || null;
      trackLocation = getTrackLocation(trackId);

      if (!lesson) return;

      const pInfo = getLessonProjectInfo(lesson, track || undefined);
      const savedDraft = getDraft(trackId, lessonId);
      const starters = lesson.starterCodes || {};

      if (savedDraft) {
        // 1. If this exact lesson was already edited or completed, load its own saved code
        userHtml = savedDraft.html ?? '';
        userCss = savedDraft.css ?? '';
        userJs = savedDraft.js ?? '';
      } else if (pInfo && pInfo.type === 'multi-lesson') {
        // 2. If it is part of a progressive multi-lesson project, carry forward the code from earlier steps
        const projectState = getProjectCode(pInfo.projectId);
        userHtml = projectState?.html ?? starters.html ?? '';
        userCss = projectState?.css ?? starters.css ?? '';
        userJs = projectState?.js ?? starters.js ?? '';
      } else {
        // 3. Independent lesson or standalone capstone drill: load its own starter code
        userHtml = starters.html ?? '';
        userCss = starters.css ?? '';
        userJs = starters.js ?? '';
      }

      if (userHtml) activeTab = 'html';
      else if (userCss) activeTab = 'css';
      else if (userJs) activeTab = 'js';

      testResults = [];
      testLogs = [];
      allPassed = isCompleted(lesson.id);
      showHints = false;

      handleRefreshPreview();
      setCurrentLesson('', trackId, lessonId);
    } catch (e) {
      console.error('Error loading lesson:', e);
    }
  }

  function persistCodeSnapshot() {
    const snapshot = { html: userHtml, css: userCss, js: userJs };

    saveDraft(trackId, lessonId, snapshot);

    const pInfo = getLessonProjectInfo(lesson || undefined, track || undefined);

    if (pInfo && pInfo.type === 'multi-lesson') {
      saveProjectCode(pInfo.projectId, snapshot);
    }
  }

  function handleCodeChange(val: string) {
    if (activeTab === 'html') userHtml = val;
    else if (activeTab === 'css') userCss = val;
    else if (activeTab === 'js') userJs = val;

    persistCodeSnapshot();
  }

  function handleCopyClick(event: MouseEvent) {
    if (!(event.target instanceof HTMLElement)) return;

    const btn = event.target.closest('.copy-url-btn');

    if (btn instanceof HTMLElement) {
      const url = btn.getAttribute('data-copy-url');

      if (url) {
        navigator.clipboard?.writeText(url);
        const originalText = btn.textContent;
        btn.textContent = 'Copied!';
        btn.classList.add('bg-emerald-600', 'text-white');
        setTimeout(() => {
          btn.textContent = originalText;
          btn.classList.remove('bg-emerald-600', 'text-white');
        }, 1200);
      }
    }
  }

  async function runValidation() {
    if (!lesson) return;
    isRunningTests = true;

    try {
      const results = await evaluateCode(userHtml, userCss, userJs, lesson.tests || []);
      testResults = results;
      testLogs = results.logs || [];

      const passed = results.length > 0 && results.every((r) => r.passed);
      allPassed = passed;

      if (passed) {
        markCompleted(lesson.id);
        persistCodeSnapshot();
        playSound('success');

        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.8 } });
      } else if (results.length > 0) {
        playSound('error');
      }
    } catch (e) {
      playSound('error');
      console.error('Test execution failed:', e);
    } finally {
      isRunningTests = false;
    }
  }

  function resetCode() {
    if (!lesson) return;
    const starters = lesson.starterCodes || {};
    userHtml = starters.html ?? '';
    userCss = starters.css ?? '';
    userJs = starters.js ?? '';
    persistCodeSnapshot();

    testResults = [];
    handleRefreshPreview();
  }

  function revealSolution() {
    if (!lesson) return;
    const solutions = lesson.solutionCodes || {};

    if (solutions.html) userHtml = solutions.html;

    if (solutions.css) userCss = solutions.css;

    if (solutions.js) userJs = solutions.js;

    persistCodeSnapshot();

    markAssisted(lesson.id);
    showSolutionModal = false;
    playSound('pop');
    handleRefreshPreview();
  }

  function getSiblingLesson(direction: 'prev' | 'next'): string | null {
    if (!track || !lesson) return null;
    const idx = track.lessons.findIndex((l) => l.id === lesson?.id);

    if (idx === -1) return null;

    if (direction === 'prev' && idx > 0) return track.lessons[idx - 1].id;

    if (direction === 'next' && idx < track.lessons.length - 1) return track.lessons[idx + 1].id;

    return null;
  }

  function goToPrevious() {
    const prevId = getSiblingLesson('prev');

    if (prevId) onNavigateLesson(trackId, prevId);
  }

  function goToNext() {
    const nextId = getSiblingLesson('next');

    if (nextId) onNavigateLesson(trackId, nextId);
  }

  function handleStudioKeydown(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      if (showSolutionModal) {
        showSolutionModal = false;
        e.preventDefault();

        return;
      }

      if (showShortcutsModal) {
        showShortcutsModal = false;
        e.preventDefault();

        return;
      }
    } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();

      if (isReadingLesson) {
        handleContinueReading();
      } else {
        runValidation();
      }
    } else if (e.key === 'Enter' && e.shiftKey) {
      e.preventDefault();
      handleRefreshPreview();
    } else if (e.altKey && e.key === 'ArrowRight') {
      e.preventDefault();
      e.stopPropagation();
      goToNext();
    } else if (e.altKey && e.key === 'ArrowLeft') {
      e.preventDefault();
      e.stopPropagation();
      goToPrevious();
    } else if (e.altKey && (e.key === 'h' || e.key === 'H')) {
      e.preventDefault();
      showHints = !showHints;
    } else if (e.key === '?' || (e.shiftKey && e.key === '/')) {
      const targetTag = e.target instanceof HTMLElement ? e.target.tagName.toLowerCase() : '';

      if (targetTag !== 'input' && targetTag !== 'textarea') {
        e.preventDefault();
        showShortcutsModal = !showShortcutsModal;
      }
    }
  }

  $effect(() => {
    if (trackId && lessonId) {
      loadCurrentLesson();
    }
  });

  onMount(() => {
    window.addEventListener('keydown', handleStudioKeydown, { capture: true });
    window.addEventListener('click', handleCopyClick);

    return () => {
      window.removeEventListener('keydown', handleStudioKeydown, { capture: true });
      window.removeEventListener('click', handleCopyClick);
    };
  });
</script>

<div class="h-screen flex flex-col bg-canvas overflow-hidden">
  <!-- Studio Top Navigation -->
  <header
    data-tauri-drag-region
    class="h-14 bg-surface border-b-2 border-slate-200 px-4 flex items-center justify-between shrink-0"
  >
    <div class="flex items-center gap-3.5 min-w-0">
      <!-- Back Button -->
      <button
        type="button"
        data-sound="tick"
        onclick={onBack}
        class="w-8 h-8 rounded-xl bg-white border-2 border-b-4 border-slate-200 hover:border-slate-300 flex items-center justify-center cursor-pointer transition-colors active:translate-y-[2px] active:border-b-2 shrink-0 text-ink"
        title="Back to Track Overview"
      >
        <ArrowLeft size={16} />
      </button>

      <!-- Breadcrumb with Track title and Lesson Numbering Badge -->
      <div class="flex items-center gap-2.5 text-xs truncate">
        <!-- Unified Lesson Number Badge -->
        {#if currentLessonIndex > 0}
          <span class="px-2.5 py-0.5 rounded-lg bg-amber-50 border border-amber-300 text-amber-950 font-mono font-black text-xs shrink-0 shadow-xs">
            Lesson {currentLessonIndex} of {totalLessonsInTrack}
          </span>
        {/if}

        <!-- Project or Reading Badge -->
        {#if projectInfo}
          <span class="px-2.5 py-0.5 rounded-lg bg-emerald-50 border border-emerald-400 text-emerald-950 font-mono font-black text-xs shrink-0 shadow-xs flex items-center gap-1">
            <span>{projectInfo.type === 'multi-lesson' ? (projectInfo.step ? `Project (${projectInfo.step}/${projectInfo.totalSteps})` : 'Multi-Step Project') : 'Project Capstone'}</span>
          </span>
        {:else if isConceptualReading}
          <span class="px-2.5 py-0.5 rounded-lg bg-blue-50 border border-blue-300 text-blue-950 font-mono font-black text-xs shrink-0 shadow-xs flex items-center gap-1">
            <BookOpen size={13} class="text-blue-700" />
            <span>Conceptual Reading</span>
          </span>
        {/if}

        <span class="font-bold text-slate-500 uppercase truncate hidden sm:inline">{track?.title}</span>
        <span class="text-slate-300 hidden sm:inline">/</span>

        <span class="font-extrabold text-ink truncate text-sm">{lesson?.title}</span>
      </div>
    </div>

    <div class="flex items-center gap-2 shrink-0">
      <!-- Shortcuts button -->
      <button
        type="button"
        onclick={() => (showShortcutsModal = true)}
        class="btn-lingo-neutral text-xs py-1 px-2.5"
        title="Shortcuts (?)"
      >
        <Keyboard size={14} class="mr-1" />
        <span class="hidden sm:inline mr-1 font-bold">Shortcuts</span>
        <kbd class="kbd-lingo text-[10px]">?</kbd>
      </button>

      {#if allPassed}
        <span class="completed-badge px-3 py-1 bg-emerald-100 text-emerald-800 rounded-full border-2 border-b-4 border-emerald-300 text-xs font-black flex items-center gap-1.5 uppercase shadow-xs">
          <CheckCircle2 size={14} class="text-emerald-600" />
          Completed
        </span>
      {/if}

      <WindowControls />
    </div>
  </header>

  <!-- Studio Main 3-Pane Body -->
  <div class="flex-1 grid grid-cols-1 md:grid-cols-12 min-h-0 overflow-hidden divide-y md:divide-y-0 md:divide-x-2 divide-slate-200 dark:divide-slate-800">
    <!-- Left Pane: Lesson Theory & Task (4 cols) -->
    <div class="studio-pane md:col-span-4 h-full overflow-y-auto p-6 bg-surface flex flex-col justify-between scrollbar-themed">
      <div class="space-y-5">
        <h1 class="text-2xl font-black font-display text-ink tracking-tight">
          {lesson?.title}
        </h1>

        <!-- Lesson Theory Body -->
        <div class="lesson-theory-content">
          {#if lesson?.body}
            {@html enhanceLessonHtml(lesson.body)}
          {:else if projectInfo}
            <div class="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 text-emerald-950 text-xs leading-relaxed space-y-2">
              <div class="font-black uppercase tracking-wider text-emerald-900 flex items-center gap-1.5">
                <span>{projectInfo.type === 'multi-lesson' ? `Multi-Step Project: ${projectInfo.projectName}` : `Project Capstone: ${projectInfo.projectName}`}</span>
              </div>
              <p>
                In this {projectInfo.type === 'multi-lesson' ? (projectInfo.step ? `milestone (Step ${projectInfo.step} of ${projectInfo.totalSteps})` : 'project milestone') : 'capstone project'}, build and test your solution step-by-step according to the task specifications below.
              </p>
            </div>
          {:else}
            <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-slate-700 text-xs leading-relaxed">
              <p>Complete the exercise according to the task requirements below, then run the tests to verify your solution.</p>
            </div>
          {/if}
        </div>

        <!-- Task Card -->
        {#if lesson?.task}
          <div class="p-4 bg-amber-50/90 rounded-2xl border-2 border-b-4 border-amber-300 shadow-xs">
            <div class="text-[11px] font-black uppercase tracking-wider text-amber-900 mb-2 flex items-center gap-1.5">
              <span>Task Requirement</span>
            </div>
            <div class="task-requirement-content">
              {@html enhanceLessonHtml(lesson.task)}
            </div>
          </div>
        {/if}

        <!-- Expandable Hints -->
        {#if lesson?.hints && lesson.hints.length > 0}
          <div class="border-2 border-b-4 border-slate-200 dark:border-slate-700/80 rounded-2xl bg-slate-50 dark:bg-slate-800/50 p-3.5">
            <button
              type="button"
              onclick={() => (showHints = !showHints)}
              class="w-full flex items-center justify-between text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <div class="flex items-center gap-2">
                <HelpCircle size={16} class="text-amber-500" />
                <span>Hints ({lesson.hints.length})</span>
              </div>
              <span class="text-[11px] font-mono text-slate-400 dark:text-slate-500">
                {showHints ? 'Hide' : 'Reveal (Alt+H)'}
              </span>
            </button>

            {#if showHints}
              <div class="mt-3 pt-3 border-t border-slate-200 dark:border-slate-700 space-y-2 text-xs text-slate-600 dark:text-slate-300 font-medium">
                {#each lesson.hints as hint, hIdx}
                  <div class="flex gap-2">
                    <span class="font-black text-ink font-mono">{hIdx + 1}.</span>
                    <span>{hint}</span>
                  </div>
                {/each}
              </div>
            {/if}
          </div>
        {/if}
      </div>
    </div>

    <!-- Center Pane: CodeMirror Editor (4 cols) -->
    <div class="studio-pane md:col-span-4 h-full flex flex-col bg-slate-50 dark:bg-slate-900/60 overflow-hidden">
      <!-- Editor Header / Language Tabs -->
      <div class="h-12 bg-surface border-b-2 border-slate-200 dark:border-slate-800 px-3 flex items-center justify-between shrink-0">
        <div class="flex items-center gap-2">
          <button
            type="button"
            onclick={() => (activeTab = 'html')}
            class={`px-3 py-1 text-xs font-black rounded-xl border-2 transition-all cursor-pointer ${
              activeTab === 'html'
                ? 'bg-[#E34F26] border-[#B83510] border-b-4 text-white'
                : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 border-b-2 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300'
            }`}
          >
            HTML
          </button>
          <button
            type="button"
            onclick={() => (activeTab = 'css')}
            class={`px-3 py-1 text-xs font-black rounded-xl border-2 transition-all cursor-pointer ${
              activeTab === 'css'
                ? 'bg-[#1572B6] border-[#0E5080] border-b-4 text-white'
                : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 border-b-2 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300'
            }`}
          >
            CSS
          </button>
          <button
            type="button"
            onclick={() => (activeTab = 'js')}
            class={`px-3 py-1 text-xs font-black rounded-xl border-2 transition-all cursor-pointer ${
              activeTab === 'js'
                ? 'bg-[#F7DF1E] border-[#C9B50C] border-b-4 text-ink'
                : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 border-b-2 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300'
            }`}
          >
            JS
          </button>
        </div>

        <button
          type="button"
          data-sound="tick"
          onclick={resetCode}
          class="w-7 h-7 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-ink cursor-pointer transition-colors"
          title="Reset to starter code"
        >
          <RotateCcw size={13} />
        </button>
      </div>

      <!-- Editor Canvas -->
      <div class="flex-1 overflow-hidden p-2.5">
        {#if activeTab === 'html'}
          <CodeMirrorEditor
            code={userHtml}
            language="html"
            onChange={handleCodeChange}
            onRun={runValidation}
            onPreview={handleRefreshPreview}
            onHint={() => (showHints = !showHints)}
            onNext={goToNext}
            onPrev={goToPrevious}
            onShortcuts={() => (showShortcutsModal = !showShortcutsModal)}
          />
        {:else if activeTab === 'css'}
          <CodeMirrorEditor
            code={userCss}
            language="css"
            onChange={handleCodeChange}
            onRun={runValidation}
            onPreview={handleRefreshPreview}
            onHint={() => (showHints = !showHints)}
            onNext={goToNext}
            onPrev={goToPrevious}
            onShortcuts={() => (showShortcutsModal = !showShortcutsModal)}
          />
        {:else}
          <CodeMirrorEditor
            code={userJs}
            language="js"
            onChange={handleCodeChange}
            onRun={runValidation}
            onPreview={handleRefreshPreview}
            onHint={() => (showHints = !showHints)}
            onNext={goToNext}
            onPrev={goToPrevious}
            onShortcuts={() => (showShortcutsModal = !showShortcutsModal)}
          />
        {/if}
      </div>
    </div>

    <!-- Right Pane: Live Sandboxed Preview & Tests (4 cols) -->
    <div class="studio-pane md:col-span-4 h-full flex flex-col bg-surface overflow-hidden">
      <!-- Live Preview Container (Top Half) -->
      <div class="h-1/2 flex flex-col border-b-2 border-slate-200 dark:border-slate-800 overflow-hidden">
        <BrowserPreview
          html={userHtml}
          css={userCss}
          js={userJs}
          refreshKey={previewRefreshKey}
        />
      </div>

      <!-- Test Runner & Console Output Panel (Bottom Half) -->
      <div class="h-1/2 flex flex-col overflow-hidden">
        <TestResultsPanel
          testResults={testResults}
          logs={testLogs}
          isRunning={isRunningTests}
          isReadingLesson={isReadingLesson}
          onRunTests={runValidation}
          onContinueReading={handleContinueReading}
        />
      </div>
    </div>
  </div>

  <!-- Studio Bottom Action Dock -->
  <footer class="h-16 bg-surface border-t-2 border-slate-200 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between shrink-0">
    <div class="flex items-center gap-3">
      <button
        type="button"
        onclick={goToPrevious}
        disabled={!getSiblingLesson('prev')}
        class="btn-lingo-neutral text-xs py-2 px-3"
      >
        <ArrowLeft size={14} class="mr-1" />
        <span>Previous</span>
      </button>

      {#if !isReadingLesson && hasSolution}
        <button
          type="button"
          onclick={() => (showSolutionModal = true)}
          class="text-xs font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 cursor-pointer transition-colors"
        >
          Show Solution
        </button>
      {/if}
    </div>

    <div class="flex items-center gap-3">
      {#if isReadingLesson}
        <button
          type="button"
          onclick={handleContinueReading}
          class="btn-lingo-html text-xs py-2 px-5 flex items-center gap-1.5"
          title="Continue to next lesson"
        >
          <span>{getSiblingLesson('next') ? 'Mark Read & Continue' : 'Finish Track'}</span>
          <ArrowRight size={14} />
        </button>
      {:else if allPassed && getSiblingLesson('next')}
        <button
          type="button"
          onclick={goToNext}
          class="btn-lingo-html text-xs py-2 px-5"
        >
          <span>Continue</span>
          <ArrowRight size={14} class="ml-1.5" />
        </button>
      {:else}
        <button
          type="button"
          data-sound="none"
          onclick={runValidation}
          disabled={isRunningTests}
          class="btn-lingo-js text-xs py-2 px-5"
        >
          <Play size={14} class="mr-1.5" />
          <span>{isRunningTests ? 'Running...' : 'Run Tests (Ctrl+Enter)'}</span>
        </button>
      {/if}
    </div>
  </footer>

  <!-- Solution Confirmation Modal -->
  {#if showSolutionModal}
    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div
      onclick={() => (showSolutionModal = false)}
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-black/75 backdrop-blur-xs"
    >
      <div
        onclick={(e) => e.stopPropagation()}
        class="w-full max-w-sm bg-white dark:bg-slate-900 card-lingo rounded-3xl p-6 border-2 border-b-6 border-slate-300 dark:border-slate-700"
      >
        <h3 class="text-lg font-black font-display text-ink mb-2">
          Reveal Solution?
        </h3>
        <p class="text-xs text-slate-600 dark:text-slate-300 mb-5 leading-relaxed font-medium">
          Revealing the solution will overwrite your current editor draft with the working code and mark this lesson as assisted.
        </p>
        <div class="flex justify-end gap-2.5">
          <button
            type="button"
            onclick={() => (showSolutionModal = false)}
            class="btn-lingo-neutral text-xs py-1.5 px-3.5"
          >
            Cancel
          </button>
          <button
            type="button"
            data-sound="none"
            onclick={revealSolution}
            class="btn-lingo-html text-xs py-1.5 px-3.5"
          >
            Reveal Code
          </button>
        </div>
      </div>
    </div>
  {/if}

  <!-- Studio Keyboard Shortcuts Modal -->
  <KeyboardShortcutsModal
    isOpen={showShortcutsModal}
    onClose={() => (showShortcutsModal = false)}
  />
</div>
