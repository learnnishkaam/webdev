<script lang="ts">
  import type { TestResult } from '../../lib/validator';
  import {
    CheckCircle2,
    XCircle,
    Terminal,
    ListChecks,
    Copy,
    Check,
    Code2,
    BookOpen,
    ArrowRight
  } from '@lucide/svelte';

  interface Props {
    testResults?: TestResult[];
    logs?: string[];
    isRunning?: boolean;
    isReadingLesson?: boolean;
    onRunTests?: () => void;
    onContinueReading?: () => void;
  }

  let {
    testResults = [],
    logs = [],
    isRunning = false,
    isReadingLesson = false,
    onRunTests = () => {},
    onContinueReading = () => {}
  }: Props = $props();

  let activeTab: 'tests' | 'console' = $state('tests');
  let copied = $state(false);

  let passedCount = $derived(testResults.filter((r) => r.passed).length);
  let totalCount = $derived(testResults.length);
  let allPassed = $derived(totalCount > 0 && passedCount === totalCount);
  let hasFailed = $derived(testResults.some((r) => !r.passed));

  function copyLogs() {
    if (logs.length === 0) return;
    navigator.clipboard.writeText(logs.join('\n'));
    copied = true;
    setTimeout(() => {
      copied = false;
    }, 1800);
  }

  // Auto-switch to console if there's console output and no tests or when output arrives
  $effect(() => {
    if (logs.length > 0 && testResults.length === 0) {
      activeTab = 'console';
    }
  });
</script>

<div class="h-full flex flex-col bg-slate-50/60 dark:bg-slate-950/40 overflow-hidden select-text transition-colors duration-200">
  <!-- Top Tab Bar -->
  <div class="h-10 bg-surface dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-3 flex items-center justify-between shrink-0">
    <div class="flex items-center gap-1.5">
      <!-- Tests Tab -->
      <button
        type="button"
        onclick={() => (activeTab = 'tests')}
        class={`px-2.5 py-1 text-xs font-black rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${
          activeTab === 'tests'
            ? 'bg-ink dark:bg-slate-700 text-white shadow-2xs'
            : 'text-slate-600 dark:text-slate-400 hover:text-ink dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
        }`}
      >
        <ListChecks size={13} />
        <span>Test Results</span>
        {#if totalCount > 0}
          <span
            class={`px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold ${
              allPassed
                ? 'bg-emerald-500 text-white'
                : hasFailed
                ? 'bg-rose-500 text-white'
                : 'bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200'
            }`}
          >
            {passedCount}/{totalCount}
          </span>
        {/if}
      </button>

      <!-- Console Tab -->
      <button
        type="button"
        onclick={() => (activeTab = 'console')}
        class={`px-2.5 py-1 text-xs font-black rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${
          activeTab === 'console'
            ? 'bg-ink dark:bg-slate-700 text-white shadow-2xs'
            : 'text-slate-600 dark:text-slate-400 hover:text-ink dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
        }`}
      >
        <Terminal size={13} />
        <span>Console Output</span>
        {#if logs.length > 0}
          <span class="px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold bg-amber-400 text-ink">
            {logs.length}
          </span>
        {/if}
      </button>
    </div>

    <!-- Actions -->
    <div class="flex items-center gap-1.5 text-xs">
      {#if activeTab === 'console' && logs.length > 0}
        <button
          type="button"
          onclick={copyLogs}
          class="p-1 rounded text-slate-500 dark:text-slate-400 hover:text-ink dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center gap-1 text-[11px] font-mono cursor-pointer"
          title="Copy output to clipboard"
        >
          {#if copied}
            <Check size={12} class="text-emerald-600 dark:text-emerald-400" />
            <span class="text-emerald-600 dark:text-emerald-400 font-bold">Copied</span>
          {:else}
            <Copy size={12} />
            <span>Copy</span>
          {/if}
        </button>
      {/if}
    </div>
  </div>

  <!-- Body Content -->
  <div class="flex-1 overflow-y-auto scrollbar-themed p-3">
    {#if activeTab === 'tests'}
      <!-- Tests View -->
      {#if isReadingLesson}
        <div class="h-full flex flex-col items-center justify-center text-center p-6 text-xs text-slate-600 dark:text-slate-400">
          <div class="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-950/60 border-2 border-amber-300 dark:border-amber-700 flex items-center justify-center text-amber-600 dark:text-amber-400 mb-3 shadow-xs">
            <BookOpen size={24} />
          </div>
          <span class="font-black text-sm text-ink mb-1">Conceptual Reading Lesson</span>
          <p class="text-xs text-slate-500 dark:text-slate-400 max-w-sm mb-4 leading-relaxed font-medium">
            This lesson introduces key architectural concepts. No code test assertions are required. Read the lesson body, then click Continue to proceed.
          </p>
          <button
            type="button"
            onclick={onContinueReading}
            class="btn-lingo-html text-xs py-2 px-5 flex items-center gap-1.5"
          >
            <span>Continue to Next Lesson</span>
            <ArrowRight size={14} />
          </button>
        </div>
      {:else if testResults.length === 0}
        <div class="h-full flex flex-col items-center justify-center text-center p-4 text-xs text-slate-500 dark:text-slate-400">
          <Code2 size={24} class="mb-2 text-slate-400 dark:text-slate-500" />
          <span>Click "Run Tests" or press <kbd class="kbd-lingo text-[10px]">Ctrl+Enter</kbd> to evaluate your code.</span>
        </div>
      {:else}
        <div class="space-y-2.5">
          {#each testResults as result, rIdx (rIdx)}
            <div
              class={`p-3 rounded-2xl border-2 border-b-4 text-xs flex items-start gap-2.5 transition-all ${
                result.passed
                  ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 border-b-emerald-500 text-emerald-950 dark:text-emerald-200'
                  : 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800 border-b-rose-500 text-rose-950 dark:text-rose-200'
              }`}
            >
              <div class="shrink-0 mt-0.5">
                {#if result.passed}
                  <CheckCircle2 size={16} class="text-emerald-600 dark:text-emerald-400" />
                {:else}
                  <XCircle size={16} class="text-rose-600 dark:text-rose-400" />
                {/if}
              </div>
              <div class="min-w-0 flex-1">
                <div class="font-bold flex items-center justify-between gap-2">
                  <span>{result.description}</span>
                  <span
                    class={`text-[10px] font-mono uppercase font-black px-1.5 py-0.5 rounded ${
                      result.passed
                        ? 'bg-emerald-200/80 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200'
                        : 'bg-rose-200/80 dark:bg-rose-900/60 text-rose-800 dark:text-rose-200'
                    }`}
                  >
                    {result.passed ? 'PASSED' : 'FAILED'}
                  </span>
                </div>

                {#if !result.passed}
                  {#if result.error}
                    <div class="text-[11px] font-mono mt-2 text-rose-800 dark:text-rose-300 bg-rose-100/70 dark:bg-rose-950/60 p-2 rounded-xl border border-rose-200/80 dark:border-rose-800">
                      <div class="font-bold text-[10px] uppercase text-rose-600 dark:text-rose-400 mb-0.5">Error</div>
                      {result.error}
                    </div>
                  {/if}

                  {#if result.expected !== undefined && result.received !== undefined}
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2 font-mono text-[11px]">
                      <div class="p-2 rounded-xl bg-white/80 dark:bg-slate-900 border border-rose-200 dark:border-rose-900">
                        <div class="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase">Expected</div>
                        <div class="text-slate-800 dark:text-slate-200 font-semibold truncate mt-0.5 whitespace-pre-wrap">
                          {result.expected instanceof Object ? JSON.stringify(result.expected) : String(result.expected)}
                        </div>
                      </div>
                      <div class="p-2 rounded-xl bg-white/80 dark:bg-slate-900 border border-rose-200 dark:border-rose-900">
                        <div class="text-[10px] font-bold text-rose-600 dark:text-rose-400 uppercase">Received</div>
                        <div class="text-rose-900 dark:text-rose-300 font-semibold truncate mt-0.5 whitespace-pre-wrap">
                          {result.received instanceof Object ? JSON.stringify(result.received) : String(result.received)}
                        </div>
                      </div>
                    </div>
                  {/if}
                {/if}
              </div>
            </div>
          {/each}
        </div>
      {/if}
    {:else}
      <!-- Console View -->
      {#if logs.length === 0}
        <div class="h-full flex flex-col items-center justify-center text-center p-4 text-xs text-slate-500 dark:text-slate-400">
          <Terminal size={24} class="mb-2 text-slate-400 dark:text-slate-500" />
          <span class="font-medium">No console output recorded yet.</span>
          <span class="text-[11px] text-slate-400 mt-1">Use <code>console.log(...)</code> in your code, then run tests.</span>
        </div>
      {:else}
        <div class="font-mono text-xs space-y-1.5 p-3 rounded-2xl bg-[#0f172a] text-slate-200 border-2 border-slate-800 shadow-inner">
          {#each logs as logLine, lIdx (lIdx)}
            {@const isErr = logLine.startsWith('Error:') || logLine.startsWith('[ERROR]')}
            {@const isWarn = logLine.startsWith('[WARN]')}
            <div class="flex items-start gap-2.5 py-0.5 leading-relaxed">
              <span class="text-slate-600 select-none text-[10px] font-mono w-5 text-right shrink-0">
                {lIdx + 1}
              </span>
              <span
                class={`flex-1 break-all whitespace-pre-wrap ${
                  isErr
                    ? 'text-rose-400 font-bold'
                    : isWarn
                    ? 'text-amber-300 font-bold'
                    : 'text-emerald-300'
                }`}
              >
                {logLine}
              </span>
            </div>
          {/each}
        </div>
      {/if}
    {/if}
  </div>
</div>
