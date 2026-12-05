<script lang="ts">
  import { onMount } from 'svelte';
  import CodeMirrorEditor from '../editor/CodeMirrorEditor.svelte';
  import EditorFeaturesModal from '../editor/EditorFeaturesModal.svelte';
  import BrowserPreview from '../studio/BrowserPreview.svelte';
  import { formatCode } from '../../lib/formatter';
  import {
    PLAYGROUND_TEMPLATES,
    buildProjectFiles,
    createZipArchive,
    type PlaygroundTemplate
  } from '../../lib/projectExport';
  import { playSound } from '../../lib/sound';
  import {
    getPlaygroundProjects,
    createPlaygroundProject,
    savePlaygroundProject,
    deletePlaygroundProject,
    type PlaygroundProject
  } from '../../lib/storage';
  import {
    Plus,
    Trash2,
    Sparkles,
    Maximize2,
    Minimize2,
    FolderCode,
    Play,
    Download,
    HelpCircle
  } from '@lucide/svelte';

  let projects = $state<PlaygroundProject[]>([]);
  let activeProjectId = $state('');
  let activeTab = $state<'html' | 'css' | 'js'>('html');
  let focusMode = $state(false);
  let showTemplateMenu = $state(false);
  let showEditorFeaturesModal = $state(false);
  let refreshKey = $state(0);

  let editorFontSize = $state(
    typeof window !== 'undefined'
      ? Math.min(20, Math.max(12, Number(localStorage.getItem('webdev_editor_font_size')) || 14))
      : 14
  );

  let activeProject = $derived(projects.find((p) => p.id === activeProjectId) ?? projects[0] ?? null);

  onMount(() => {
    const loaded = getPlaygroundProjects();

    if (loaded.length === 0) {
      const initial = createPlaygroundProject('My First Scratchpad');
      projects = [initial];
      activeProjectId = initial.id;
    } else {
      projects = loaded;
      activeProjectId = loaded[0].id;
    }
  });

  function handleCreateFromTemplate(tpl: PlaygroundTemplate) {
    const created = createPlaygroundProject(`${tpl.label} ${projects.length + 1}`, {
      html: tpl.html,
      css: tpl.css,
      js: tpl.js
    });

    projects = getPlaygroundProjects();
    activeProjectId = created.id;
    showTemplateMenu = false;
    refreshKey++;
    playSound('pop');
  }

  function handleExportProjectZip() {
    if (!activeProject) return;

    const files = buildProjectFiles(activeProject);
    const zipBytes = createZipArchive({ ...files });
    const blob = new Blob([new Uint8Array(zipBytes)], { type: 'application/zip' });
    const url = URL.createObjectURL(blob);

    const slug = (activeProject.title || 'playground')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'playground';

    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug}.zip`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    playSound('pop');
  }

  function handleDeleteProject(id: string) {
    deletePlaygroundProject(id);
    const remaining = getPlaygroundProjects();

    if (remaining.length === 0) {
      const fresh = createPlaygroundProject('My First Scratchpad');
      projects = [fresh];
      activeProjectId = fresh.id;
    } else {
      projects = remaining;

      if (activeProjectId === id) {
        activeProjectId = remaining[0].id;
      }
    }

    refreshKey++;
  }

  function handleCodeChange(val: string) {
    if (!activeProject) return;

    const updated: PlaygroundProject = {
      ...activeProject,
      [activeTab]: val,
      updatedAt: new Date().toISOString()
    };

    projects = projects.map((p) => (p.id === updated.id ? updated : p));
    savePlaygroundProject(updated);
  }

  function handleTitleChange(e: Event) {
    if (!activeProject) return;

    const input = e.currentTarget;

    if (!(input instanceof HTMLInputElement)) return;

    const updated: PlaygroundProject = {
      ...activeProject,
      title: input.value,
      updatedAt: new Date().toISOString()
    };

    projects = projects.map((p) => (p.id === updated.id ? updated : p));
    savePlaygroundProject(updated);
  }

  function adjustFontSize(delta: number) {
    editorFontSize = Math.min(20, Math.max(12, editorFontSize + delta));

    if (typeof window !== 'undefined') {
      localStorage.setItem('webdev_editor_font_size', String(editorFontSize));
    }
  }

  function handleFormatCode() {
    if (!activeProject) return;

    const formatted = formatCode(activeProject[activeTab], activeTab);
    handleCodeChange(formatted);
    playSound('tick');
  }

  function handleRun() {
    refreshKey++;
    playSound('pop');
  }
</script>

<div class="h-full grid grid-cols-1 md:grid-cols-12 min-h-0 overflow-hidden divide-y md:divide-y-0 md:divide-x-2 divide-slate-200 dark:divide-slate-800 bg-canvas">
  <!-- Left Sidebar: Saved Local Projects -->
  {#if !focusMode}
    <aside class="md:col-span-3 h-full flex flex-col bg-surface overflow-hidden">
      <div class="h-12 px-4 border-b-2 border-slate-200 flex items-center justify-between shrink-0 relative">
        <div class="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-slate-700">
          <FolderCode size={15} class="text-indigo-600" />
          <span>Scratchpads</span>
        </div>
        <button
          type="button"
          onclick={() => (showTemplateMenu = !showTemplateMenu)}
          class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer transition-colors"
        >
          <Plus size={13} />
          New
        </button>

        {#if showTemplateMenu}
          <div class="absolute right-3 top-11 z-30 w-60 bg-white border-2 border-slate-200 rounded-xl shadow-xl p-1.5 space-y-1">
            <div class="px-2 py-1 text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400">
              Choose Template
            </div>
            {#each PLAYGROUND_TEMPLATES as tpl (tpl.id)}
              <button
                type="button"
                onclick={() => handleCreateFromTemplate(tpl)}
                class="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-indigo-50 transition-colors cursor-pointer"
              >
                <div class="text-xs font-bold text-slate-800">{tpl.label}</div>
                <div class="text-[10px] text-slate-500">{tpl.description}</div>
              </button>
            {/each}
          </div>
        {/if}
      </div>

      <div class="flex-1 overflow-y-auto p-3 space-y-2">
        {#each projects as proj (proj.id)}
          <!-- svelte-ignore a11y_click_events_have_key_events -->
          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <div
            data-sound="click"
            onclick={() => {
              activeProjectId = proj.id;
              refreshKey++;
            }}
            class={`p-3 rounded-xl border-2 flex items-center justify-between gap-2 cursor-pointer transition-all ${
              proj.id === activeProject?.id
                ? 'bg-indigo-50 border-indigo-400 text-indigo-950'
                : 'bg-white border-slate-200 hover:border-slate-300 text-ink'
            }`}
          >
            <div class="min-w-0">
              <div class="text-xs font-bold truncate">{proj.title || 'Untitled Project'}</div>
              <div class="text-[10px] font-mono text-slate-400">
                {new Date(proj.updatedAt).toLocaleDateString()}
              </div>
            </div>
            <button
              type="button"
              data-sound="tick"
              onclick={(e) => {
                e.stopPropagation();
                handleDeleteProject(proj.id);
              }}
              class="p-1 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer transition-colors shrink-0"
              title="Delete project"
              aria-label="Delete project"
            >
              <Trash2 size={13} />
            </button>
          </div>
        {/each}
      </div>

      {#if activeProject}
        <div class="p-3 border-t border-slate-200 bg-slate-50">
          <label class="block text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500 mb-1" for="pg-project-title">
            Project Name
          </label>
          <input
            id="pg-project-title"
            type="text"
            value={activeProject.title}
            oninput={handleTitleChange}
            class="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-ink focus:outline-none focus:border-indigo-500"
          />
        </div>
      {/if}
    </aside>
  {/if}

  <!-- Center Pane: Editor -->
  <div
    class={`h-full flex flex-col bg-slate-50 overflow-hidden ${focusMode ? 'md:col-span-8' : 'md:col-span-5'}`}
    style={`font-size: ${editorFontSize}px;`}
  >
    <div class="h-12 bg-surface border-b-2 border-slate-200 px-3 flex items-center justify-between shrink-0">
      <div class="flex items-center gap-2">
        <button
          type="button"
          onclick={() => (activeTab = 'html')}
          class={`px-3 py-1 text-xs font-black rounded-xl border-2 transition-all cursor-pointer ${
            activeTab === 'html'
              ? 'bg-[#E34F26] border-[#B83510] border-b-4 text-white'
              : 'bg-white border-slate-200 border-b-2 hover:bg-slate-100 text-slate-700'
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
              : 'bg-white border-slate-200 border-b-2 hover:bg-slate-100 text-slate-700'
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
              : 'bg-white border-slate-200 border-b-2 hover:bg-slate-100 text-slate-700'
          }`}
        >
          JS
        </button>
      </div>

      <div class="flex items-center gap-1.5">
        <button
          type="button"
          onclick={() => adjustFontSize(-1)}
          class="px-1.5 h-7 rounded-lg bg-white border border-slate-200 text-[11px] font-mono font-bold text-slate-600 hover:text-ink cursor-pointer"
          title="Decrease editor font size"
        >
          A-
        </button>
        <button
          type="button"
          onclick={() => adjustFontSize(1)}
          class="px-1.5 h-7 rounded-lg bg-white border border-slate-200 text-[11px] font-mono font-bold text-slate-600 hover:text-ink cursor-pointer"
          title="Increase editor font size"
        >
          A+
        </button>
        <button
          type="button"
          onclick={handleFormatCode}
          class="px-2 h-7 rounded-lg bg-white border border-slate-200 flex items-center gap-1 text-[11px] font-mono font-bold text-slate-600 hover:text-ink cursor-pointer"
          title="Format active tab"
        >
          <Sparkles size={12} />
          <span class="hidden sm:inline">Format</span>
        </button>
        <button
          type="button"
          onclick={handleExportProjectZip}
          class="px-2 h-7 rounded-lg bg-white border border-slate-200 flex items-center gap-1 text-[11px] font-mono font-bold text-slate-600 hover:text-ink cursor-pointer"
          title="Download project as ZIP (index.html, styles.css, script.js)"
        >
          <Download size={12} />
          <span class="hidden sm:inline">Export</span>
        </button>
        <button
          type="button"
          data-sound="none"
          onclick={handleRun}
          class="px-2.5 h-7 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1 text-[11px] font-mono font-bold cursor-pointer transition-colors"
          title="Run HTML, CSS & JS (Ctrl+Enter)"
        >
          <Play size={12} class="fill-current" />
          <span>Run</span>
        </button>
        <button
          type="button"
          onclick={() => (showEditorFeaturesModal = true)}
          class="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-500 hover:text-ink cursor-pointer transition-colors"
          title="Code Editor Features & Shortcuts"
          aria-label="Code Editor Features"
        >
          <HelpCircle size={13} />
        </button>
        <button
          type="button"
          onclick={() => (focusMode = !focusMode)}
          class={`w-7 h-7 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
            focusMode
              ? 'bg-indigo-600 border-indigo-600 text-white'
              : 'bg-white border-slate-200 text-slate-500 hover:text-ink'
          }`}
          title={focusMode ? 'Exit Focus Mode' : 'Focus Mode'}
        >
          {#if focusMode}
            <Minimize2 size={13} />
          {:else}
            <Maximize2 size={13} />
          {/if}
        </button>
      </div>
    </div>

    <div class="flex-1 min-h-0 overflow-hidden">
      {#if activeProject}
        {#key activeProject.id}
          {#if activeTab === 'html'}
            <CodeMirrorEditor
              code={activeProject.html}
              language="html"
              onChange={handleCodeChange}
              onRun={handleRun}
            />
          {:else if activeTab === 'css'}
            <CodeMirrorEditor
              code={activeProject.css}
              language="css"
              onChange={handleCodeChange}
              onRun={handleRun}
            />
          {:else}
            <CodeMirrorEditor
              code={activeProject.js}
              language="js"
              onChange={handleCodeChange}
              onRun={handleRun}
            />
          {/if}
        {/key}
      {/if}
    </div>
  </div>

  <!-- Right Pane: Live Preview & Console -->
  <div class="h-full flex flex-col bg-surface overflow-hidden md:col-span-4">
    {#if activeProject}
      {#key activeProject.id}
        <BrowserPreview
          html={activeProject.html}
          css={activeProject.css}
          js={activeProject.js}
          defaultTitle={activeProject.title || 'playground.html'}
          refreshKey={refreshKey}
          autoOpenConsole={true}
        />
      {/key}
    {/if}
  </div>
</div>

<EditorFeaturesModal
  isOpen={showEditorFeaturesModal}
  onClose={() => (showEditorFeaturesModal = false)}
/>
