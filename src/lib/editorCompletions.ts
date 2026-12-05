import type { Completion } from '@codemirror/autocomplete';

export const JS_WEB_API_COMPLETIONS: Completion[] = [
  // Console & Debugging
  { label: 'console', type: 'variable', info: 'Browser console object' },
  { label: 'console.log', type: 'function', apply: 'console.log()', info: 'Log output to console' },
  { label: 'console.warn', type: 'function', apply: 'console.warn()', info: 'Log warning to console' },
  { label: 'console.error', type: 'function', apply: 'console.error()', info: 'Log error to console' },

  // DOM & Events
  { label: 'document', type: 'variable', info: 'DOM Document' },
  { label: 'document.querySelector', type: 'function', apply: 'document.querySelector("")', info: 'Select first matching element' },
  { label: 'document.querySelectorAll', type: 'function', apply: 'document.querySelectorAll("")', info: 'Select all matching elements' },
  { label: 'document.getElementById', type: 'function', apply: 'document.getElementById("")', info: 'Get element by ID' },
  { label: 'document.createElement', type: 'function', apply: 'document.createElement("")', info: 'Create a new DOM element' },
  { label: 'addEventListener', type: 'method', apply: 'addEventListener("", () => {})', info: 'Attach an event listener' },
  { label: 'preventDefault', type: 'method', apply: 'preventDefault()', info: 'Cancel default browser event action' },
  { label: 'closest', type: 'method', apply: 'closest("")', info: 'Find nearest ancestor matching selector' },
  { label: 'classList.add', type: 'method', apply: 'classList.add("")', info: 'Add CSS class' },
  { label: 'classList.remove', type: 'method', apply: 'classList.remove("")', info: 'Remove CSS class' },
  { label: 'classList.toggle', type: 'method', apply: 'classList.toggle("")', info: 'Toggle CSS class' },
  { label: 'textContent', type: 'property', info: 'Element text content' },
  { label: 'innerHTML', type: 'property', info: 'Element inner HTML' },
  { label: 'dataset', type: 'property', info: 'Read/write data-* attributes' },

  // Browser, Storage & Async / Fetch
  { label: 'window', type: 'variable', info: 'Global window object' },
  { label: 'localStorage.getItem', type: 'function', apply: 'localStorage.getItem("")', info: 'Read from localStorage' },
  { label: 'localStorage.setItem', type: 'function', apply: 'localStorage.setItem("", "")', info: 'Write to localStorage' },
  { label: 'fetch', type: 'function', apply: 'fetch("")', info: 'Fetch a network resource' },
  { label: 'URLSearchParams', type: 'class', apply: 'new URLSearchParams()', info: 'Build URL query strings' },
  { label: 'FormData', type: 'class', apply: 'new FormData()', info: 'Build multipart form payloads' },
  { label: 'AbortController', type: 'class', apply: 'new AbortController()', info: 'Cancel pending fetch requests' },
  { label: 'JSON.stringify', type: 'function', apply: 'JSON.stringify()', info: 'Serialize value to JSON' },
  { label: 'JSON.parse', type: 'function', apply: 'JSON.parse()', info: 'Parse JSON string' },
  { label: 'setTimeout', type: 'function', apply: 'setTimeout(() => {}, 1000)', info: 'Run callback after delay' },
  { label: 'setInterval', type: 'function', apply: 'setInterval(() => {}, 1000)', info: 'Run callback repeatedly' },
  { label: 'Promise.all', type: 'function', apply: 'Promise.all([])', info: 'Resolve when all promises fulfill' },
  { label: 'Promise.race', type: 'function', apply: 'Promise.race([])', info: 'Settle with first settled promise' },
  { label: 'Promise.allSettled', type: 'function', apply: 'Promise.allSettled([])', info: 'Wait for all promises and inspect outcomes' },

  // Math & Collections
  { label: 'Math.floor', type: 'function', apply: 'Math.floor()', info: 'Round down to integer' },
  { label: 'Math.random', type: 'function', apply: 'Math.random()', info: 'Random number in [0, 1)' },
  { label: 'Array.from', type: 'function', apply: 'Array.from()', info: 'Create array from iterable' },

  // Security & Web Crypto
  { label: 'crypto.randomUUID', type: 'function', apply: 'crypto.randomUUID()', info: 'Generate cryptographically secure UUID v4' },
  { label: 'crypto.getRandomValues', type: 'function', apply: 'crypto.getRandomValues(new Uint8Array(16))', info: 'Fill typed array with random bytes' },
  { label: 'crypto.subtle.digest', type: 'function', apply: 'crypto.subtle.digest("SHA-256", data)', info: 'Hash data with Web Crypto API' },
  { label: 'crypto.subtle.encrypt', type: 'function', apply: 'crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, data)', info: 'Encrypt data with AES-GCM' },

  // Offline & IndexedDB
  { label: 'indexedDB.open', type: 'function', apply: 'indexedDB.open("db", 1)', info: 'Open an IndexedDB database' },
  { label: 'navigator.onLine', type: 'property', info: 'Current browser online/offline state' },
  { label: 'navigator.serviceWorker.register', type: 'function', apply: 'navigator.serviceWorker.register("/sw.js")', info: 'Register a Service Worker' },
  { label: 'caches.open', type: 'function', apply: 'caches.open("v1")', info: 'Open a Cache Storage bucket' },

  // Performance & Rendering
  { label: 'requestAnimationFrame', type: 'function', apply: 'requestAnimationFrame(() => {})', info: 'Schedule callback before next repaint' },
  { label: 'IntersectionObserver', type: 'class', apply: 'new IntersectionObserver((entries) => {})', info: 'Observe element visibility' },
  { label: 'ResizeObserver', type: 'class', apply: 'new ResizeObserver((entries) => {})', info: 'Observe element size changes' },
  { label: 'performance.now', type: 'function', apply: 'performance.now()', info: 'High-resolution timestamp in ms' },

  // Svelte 5 Runes
  { label: '$state', type: 'function', apply: '$state()', info: 'Svelte 5 reactive state rune' },
  { label: '$derived', type: 'function', apply: '$derived()', info: 'Svelte 5 derived state rune' },
  { label: '$derived.by', type: 'function', apply: '$derived.by(() => {})', info: 'Svelte 5 multi-line derived rune' },
  { label: '$effect', type: 'function', apply: '$effect(() => {})', info: 'Svelte 5 side-effect rune' },
  { label: '$props', type: 'function', apply: '$props()', info: 'Svelte 5 component props rune' },
  { label: '$bindable', type: 'function', apply: '$bindable()', info: 'Svelte 5 two-way bindable prop rune' },

  // Tauri 2 IPC & Desktop Bridge
  { label: 'window.__TAURI_INTERNALS__.invoke', type: 'function', apply: 'window.__TAURI_INTERNALS__.invoke("")', info: 'Invoke Tauri 2 Rust command' }
];

export const CSS_MODERN_COMPLETIONS: Completion[] = [
  { label: 'display: flex', type: 'property', apply: 'display: flex;', info: 'Enable Flexbox layout' },
  { label: 'display: grid', type: 'property', apply: 'display: grid;', info: 'Enable CSS Grid layout' },
  { label: 'grid-template-columns', type: 'property', apply: 'grid-template-columns: repeat(3, 1fr);', info: 'Define Grid columns' },
  { label: 'justify-content: space-between', type: 'property', apply: 'justify-content: space-between;', info: 'Distribute flex/grid items' },
  { label: 'align-items: center', type: 'property', apply: 'align-items: center;', info: 'Center items on cross axis' },
  { label: 'cubic-bezier', type: 'function', apply: 'cubic-bezier(0.22, 1, 0.36, 1)', info: 'Custom easing curve' },
  { label: '@keyframes', type: 'keyword', apply: '@keyframes fadeIn {\n  from { opacity: 0; }\n  to { opacity: 1; }\n}', info: 'Define CSS keyframe animation' },
  { label: '@media (prefers-reduced-motion: reduce)', type: 'keyword', apply: '@media (prefers-reduced-motion: reduce) {\n  \n}', info: 'Respect user reduced-motion preference' },
  { label: 'clamp', type: 'function', apply: 'clamp(1rem, 2vw, 2rem)', info: 'Fluid responsive value' },
  { label: 'var(--)', type: 'function', apply: 'var(--accent)', info: 'Reference a CSS custom property' }
];

export const HTML_TAILWIND_SVELTE_COMPLETIONS: Completion[] = [
  // Common Tailwind Layout & Spacing Utilities
  { label: 'flex items-center justify-between', type: 'keyword', info: 'Tailwind horizontal flex row' },
  { label: 'grid grid-cols-1 md:grid-cols-3 gap-4', type: 'keyword', info: 'Tailwind responsive 3-column grid' },
  { label: 'rounded-2xl border p-6 shadow-sm', type: 'keyword', info: 'Tailwind card container' },
  { label: 'dark:bg-slate-900 dark:text-white', type: 'keyword', info: 'Tailwind dark mode variant' },
  { label: 'transition-colors duration-200', type: 'keyword', info: 'Tailwind smooth color transition' },

  // Svelte 5 Template Blocks
  { label: '{#if }...{/if}', type: 'keyword', apply: '{#if condition}\n  \n{/if}', info: 'Svelte conditional block' },
  { label: '{#each }...{/each}', type: 'keyword', apply: '{#each items as item (item.id)}\n  \n{/each}', info: 'Svelte keyed each loop' },
  { label: '{#await }...{/await}', type: 'keyword', apply: '{#await promise}\n  <p>Loading...</p>\n{:then value}\n  \n{/await}', info: 'Svelte async await block' }
];
