/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{svelte,js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: {
          DEFAULT: 'var(--color-canvas, #FBF9F1)',
          dark: '#090D16',
        },
        surface: {
          DEFAULT: 'var(--color-surface, #FFFFFF)',
          muted: 'var(--color-surface-muted, #F3EFE6)',
          dark: '#0F172A',
          'dark-muted': '#1E293B',
        },
        ink: {
          DEFAULT: 'var(--color-ink, #111827)',
          muted: 'var(--color-ink-muted, #4B5563)',
          subtle: 'var(--color-ink-subtle, #6B7280)',
          dark: '#F8FAFC',
        },
        tech: {
          html: '#E34F26',
          'html-border': '#B83510',
          css: '#1572B6',
          'css-border': '#0E5080',
          tailwind: '#06B6D4',
          'tailwind-border': '#0891B2',
          js: '#F7DF1E',
          'js-border': '#C9B50C',
          ts: '#3178C6',
          'ts-border': '#235A96',
          svelte: '#FF3E00',
          'svelte-border': '#CC3200',
          tauri: '#24C8D8',
          'tauri-border': '#18939F',
        },
        success: {
          bg: '#DCFCE7',
          text: '#15803D',
          border: '#86EFAC',
        },
        failure: {
          bg: '#FEE2E2',
          text: '#B91C1C',
          border: '#FCA5A5',
        },
      },
      boxShadow: {
        'brutal-xs': '1px 1px 0px #111827',
        'brutal-sm': '2px 2px 0px #111827',
        'brutal': '4px 4px 0px #111827',
        'brutal-lg': '6px 6px 0px #111827',
      },
      fontFamily: {
        sans: ['Nunito', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        display: ['Space Grotesk', 'Nunito', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      borderWidth: {
        '3': '3px',
      },
    },
  },
  plugins: [],
};
