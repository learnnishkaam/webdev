<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { protectLoops } from '../../lib/loopProtector';
  import {
    Globe,
    RotateCcw,
    Lock,
    ExternalLink,
    Monitor,
    Tablet,
    Smartphone
  } from '@lucide/svelte';

  interface BrowserPreviewProps {
    html?: string;
    css?: string;
    js?: string;
    defaultTitle?: string;
    refreshKey?: number;
  }

  let {
    html = '',
    css = '',
    js = '',
    defaultTitle = 'index.html',
    refreshKey = 0
  }: BrowserPreviewProps = $props();

  type ViewportMode = 'responsive' | 'tablet' | 'mobile';

  const VIEWPORT_WIDTHS: Record<Exclude<ViewportMode, 'responsive'>, number> = {
    tablet: 768,
    mobile: 375
  };

  let viewport = $state<ViewportMode>('responsive');
  let isReloading = $state(false);
  let srcdocContent = $state('');
  let currentBlobUrl = $state<string | null>(null);
  let stageEl = $state<HTMLDivElement | null>(null);
  let stageWidth = $state(0);

  let targetWidth = $derived(viewport === 'responsive' ? 0 : VIEWPORT_WIDTHS[viewport]);

  let previewScale = $derived.by(() => {
    if (viewport === 'responsive' || !stageWidth || !targetWidth) return 1;
    const available = Math.max(200, stageWidth - 24);

    return Math.min(1, available / targetWidth);
  });

  // Extract <title> dynamically from user's HTML code
  let documentTitle: string = $derived.by(() => {
    if (!html || !html.trim()) return '';
    const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);

    return match ? match[1].trim() : '';
  });

  // Debounce timer for smooth updates while typing
  let debounceTimer: any = null;

  function buildFullDocument(h: string, c: string, j: string): string {
    const defaultStyles = `
      body {
        margin: 8px;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
        color: #1e293b;
        background-color: #ffffff;
      }
    `;

    const userStyles = c ? '<st' + 'yle id="user-styles">' + c + '</st' + 'yle>' : '';
    const baseStyles = '<st' + 'yle id="base-styles">' + defaultStyles + '</st' + 'yle>';
    const safeJs = protectLoops(j || '');
    const modalShim = '<scr' + 'ipt>window.alert = function(m){console.log("[Preview alert]:", m);}; window.confirm = function(){return false;}; window.prompt = function(){return null;};</scr' + 'ipt>';
    const scriptBlock = j ? '<scr' + 'ipt>try { ' + safeJs + ' } catch(e) { console.error("[Preview Error]:", e); }</scr' + 'ipt>' : '';

    // If user provided a complete document with <html> or <!DOCTYPE html>
    if (h && (h.includes('<html') || h.includes('<!DOCTYPE') || h.includes('<head'))) {
      let doc = h;
      const combinedHead = `${baseStyles}${userStyles}${modalShim}`;

      if (doc.includes('</head>')) {
        doc = doc.replace('</head>', `${combinedHead}</head>`);
      } else if (doc.includes('<body')) {
        doc = doc.replace(/<body[^>]*>/i, `$&${combinedHead}`);
      } else {
        doc = `${combinedHead}${doc}`;
      }

      if (doc.includes('</body>')) {
        doc = doc.replace('</body>', `${scriptBlock}</body>`);
      } else {
        doc = `${doc}${scriptBlock}`;
      }

      return doc;
    }

    // Standard HTML5 document synthesis (CodePen/JSFiddle standard)
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  ${documentTitle ? `<title>${documentTitle}</title>` : ''}
  ${baseStyles}
  ${userStyles}
  ${modalShim}
</head>
<body>
  ${h || ''}
  ${scriptBlock}
</body>
</html>`;
  }

  function compilePreview() {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      const doc = buildFullDocument(html, css, js);
      srcdocContent = doc;

      // Update Blob URL for high-capacity / cross-context playgrounds
      if (currentBlobUrl) {
        URL.revokeObjectURL(currentBlobUrl);
      }

      try {
        const blob = new Blob([doc], { type: 'text/html' });
        currentBlobUrl = URL.createObjectURL(blob);
      } catch (err) {
        console.error('Blob URL creation error:', err);
      }
    }, 200);
  }

  // React to prop changes
  $effect(() => {
    // Access reactive values to trigger compiler
    const _h = html;
    const _c = css;
    const _j = js;
    const _r = refreshKey;
    compilePreview();
  });

  onMount(() => {
    if (!stageEl || typeof ResizeObserver === 'undefined') return;

    stageWidth = stageEl.clientWidth;

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        stageWidth = entry.contentRect.width;
      }
    });

    ro.observe(stageEl);

    return () => ro.disconnect();
  });

  function reloadPreview() {
    isReloading = true;
    compilePreview();
    setTimeout(() => {
      isReloading = false;
    }, 400);
  }

  function openInNewTab() {
    if (currentBlobUrl) {
      window.open(currentBlobUrl, '_blank', 'noopener,noreferrer');
    }
  }

  onDestroy(() => {
    clearTimeout(debounceTimer);

    if (currentBlobUrl) {
      URL.revokeObjectURL(currentBlobUrl);
    }
  });
</script>

<div class="h-full flex flex-col bg-slate-100 dark:bg-slate-900 overflow-hidden select-none transition-colors duration-200">
  <!-- Browser Chrome Top Bar (Tabs & Window Controls) -->
  <div class="h-9 bg-slate-100 dark:bg-slate-800/90 border-b border-slate-200 dark:border-slate-700 px-3 flex items-center justify-between shrink-0">
    <div class="flex items-center gap-2.5 min-w-0">
      <!-- Window Controls (macOS Traffic Lights) -->
      <div class="flex items-center gap-1.5 shrink-0 mr-1">
        <span class="w-3 h-3 rounded-full bg-[#ff5f56] border border-[#e0443e]"></span>
        <span class="w-3 h-3 rounded-full bg-[#ffbd2e] border border-[#dea123]"></span>
        <span class="w-3 h-3 rounded-full bg-[#27c93f] border border-[#1aab29]"></span>
      </div>

      <!-- Active Tab with Globe Icon and Document Title -->
      {#if documentTitle}
        <div
          class="flex items-center gap-2 px-3 py-1 bg-white dark:bg-slate-700 rounded-t-lg border-t border-x border-slate-200 dark:border-slate-600 -mb-[1px] text-xs font-bold text-ink dark:text-white shadow-xs max-w-[240px] truncate"
          title={documentTitle}
        >
          <Globe size={13} class="text-blue-500 shrink-0" />
          <span class="truncate">{documentTitle}</span>
        </div>
      {/if}
    </div>

    <!-- Responsive Viewport Switcher & Actions -->
    <div class="flex items-center gap-1 shrink-0">
      <!-- Viewport Mode Buttons -->
      <div class="hidden sm:flex items-center bg-slate-200/80 dark:bg-slate-700/80 p-0.5 rounded-lg border border-slate-300 dark:border-slate-600 mr-1.5">
        <button
          type="button"
          onclick={() => (viewport = 'responsive')}
          class={`p-1 rounded transition-colors ${
            viewport === 'responsive' ? 'bg-white dark:bg-slate-800 text-ink dark:text-white shadow-2xs' : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
          }`}
          title="Full / Responsive Viewport"
        >
          <Monitor size={13} />
        </button>
        <button
          type="button"
          onclick={() => (viewport = 'tablet')}
          class={`p-1 rounded transition-colors ${
            viewport === 'tablet' ? 'bg-white dark:bg-slate-800 text-ink dark:text-white shadow-2xs' : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
          }`}
          title="Tablet Viewport (768px)"
        >
          <Tablet size={13} />
        </button>
        <button
          type="button"
          onclick={() => (viewport = 'mobile')}
          class={`p-1 rounded transition-colors ${
            viewport === 'mobile' ? 'bg-white dark:bg-slate-800 text-ink dark:text-white shadow-2xs' : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
          }`}
          title="Mobile Viewport (375px)"
        >
          <Smartphone size={13} />
        </button>
      </div>

      <!-- Open in New Tab -->
      <button
        type="button"
        onclick={openInNewTab}
        class="w-6 h-6 rounded flex items-center justify-center text-slate-400 dark:text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
        title="Open in new window"
      >
        <ExternalLink size={12} />
      </button>

      <!-- Reload Button -->
      <button
        type="button"
        onclick={reloadPreview}
        class="w-6 h-6 rounded flex items-center justify-center text-slate-400 dark:text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
        title="Reload sandbox preview"
      >
        <RotateCcw size={12} class={isReloading ? 'animate-spin text-blue-600 dark:text-blue-400' : ''} />
      </button>
    </div>
  </div>

  <!-- Browser Navigation / URL Bar -->
  <div class="h-8 bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 px-3 flex items-center gap-2 shrink-0">
    <div class="flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md px-2.5 py-0.5 flex items-center gap-1.5 text-[11px] font-mono text-slate-500 dark:text-slate-400 shadow-2xs overflow-hidden">
      <Lock size={11} class="text-emerald-600 dark:text-emerald-400 shrink-0" />
      <span class="text-slate-400 dark:text-slate-500 shrink-0">http://localhost:3000/</span>
      {#if documentTitle}
        <span class="text-slate-700 dark:text-slate-200 font-semibold truncate">{documentTitle}</span>
      {/if}
    </div>
    {#if viewport !== 'responsive'}
      <span class="text-[10px] font-mono text-slate-400 dark:text-slate-400 font-bold px-1.5 py-0.5 bg-slate-200/60 dark:bg-slate-700 rounded">
        {targetWidth}px{previewScale < 1 ? ` (${Math.round(previewScale * 100)}%)` : ''}
      </span>
    {/if}
  </div>

  <!-- Viewport Container with Sandboxed IFrame -->
  <div
    bind:this={stageEl}
    class={`flex-1 bg-slate-200/50 dark:bg-slate-950/60 overflow-auto flex justify-center min-h-0 ${
      viewport === 'responsive' ? 'items-stretch p-0' : 'items-start p-3'
    }`}
  >
    {#if viewport === 'responsive'}
      <div class="w-full h-full bg-white shadow-xs overflow-hidden flex flex-col">
        <iframe
          title={documentTitle || 'Preview'}
          srcdoc={srcdocContent}
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-presentation"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          class="w-full h-full border-0 bg-white"
        ></iframe>
      </div>
    {:else}
      <div
        class="shrink-0 overflow-hidden flex justify-center"
        style={`width: ${Math.round(targetWidth * previewScale)}px; height: 100%;`}
      >
        <div
          class="shrink-0 bg-white shadow-md overflow-hidden flex flex-col rounded-xl border-2 border-slate-300 dark:border-slate-700 transition-transform duration-200"
          style={`width: ${targetWidth}px; height: ${100 / previewScale}%; transform: scale(${previewScale}); transform-origin: top center;`}
        >
          <iframe
            title={documentTitle || 'Preview'}
            srcdoc={srcdocContent}
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-presentation"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            class="w-full h-full border-0 bg-white"
          ></iframe>
        </div>
      </div>
    {/if}
  </div>
</div>
