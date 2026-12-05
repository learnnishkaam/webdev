<div align="center">
  <img src="public/logo.svg" alt="WebDev Logo" width="96" height="96" />

  <h1>WebDev</h1>

  <p>
    Offline-first learning platform for web and desktop development.<br />
    Runs in the browser and as a native Tauri 2 desktop app with an embedded CodeMirror 6 editor, sandboxed live preview, client-side test runner, and 13-level curriculum.
  </p>

  <p>
    <img src="https://img.shields.io/badge/Svelte-5-FF3E00?style=flat-square&logo=svelte&logoColor=white" alt="Svelte 5" />
    <img src="https://img.shields.io/badge/Tauri-2-24C8D8?style=flat-square&logo=tauri&logoColor=white" alt="Tauri 2" />
    <img src="https://img.shields.io/badge/Vite-5-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite 5" />
    <img src="https://img.shields.io/badge/Lessons-1%2C129-10B981?style=flat-square" alt="1,129 Lessons" />
    <img src="https://img.shields.io/badge/License-GPLv3-blue?style=flat-square" alt="License: GPLv3" />
  </p>
</div>

---

## Overview

WebDev pairs short interactive lessons with an in-browser studio. You edit HTML, CSS, and JavaScript or TypeScript in one workspace, preview the output immediately in a sandboxed iframe, and run automated assertions without a backend server.

| Component | Purpose |
| :--- | :--- |
| Curriculum | 13 levels, 53 tracks, and 1,129 exercises covering HTML, CSS, Tailwind, JavaScript, TypeScript, security, IndexedDB, performance, Svelte 5, and Tauri 2 |
| Editor | CodeMirror 6 tabs for HTML, CSS, and JS with line numbers, bracket matching, syntax highlighting, and custom keybindings |
| Live preview | Sandboxed `iframe` rendered via `srcdoc` with desktop, tablet, and mobile viewport toggles |
| Test runner | Client-side evaluator in `src/lib/validator.ts` checking DOM structure, computed CSS, console output, and variables |
| Storage | Automatic `localStorage` persistence for completed lessons, drafts, and update preferences |
| Desktop shell | Frameless Tauri 2 window with custom `WindowControls`, Linux AppImage and Windows NSIS targets, and stable/beta auto-updates |

---

## Tech stack

| Layer | Technology |
| :--- | :--- |
| UI framework | [Svelte 5](https://svelte.dev/) (Runes reactivity) |
| Build tool | [Vite 5](https://vitejs.dev/) |
| Code editor | [CodeMirror 6](https://codemirror.net/) |
| Styling | [Tailwind CSS 3](https://tailwindcss.com/) and [Lucide Svelte](https://lucide.dev/) |
| Testing | [Vitest](https://vitest.dev/) and `jsdom` |
| Linting and type-check | [Oxlint](https://oxc.rs/) (`.oxlintrc.json`) and `svelte-check` |
| Desktop runtime | [Tauri 2](https://v2.tauri.app/) (Rust) |

---

## Getting started

### Desktop quick install (Linux & Windows)

```bash
curl -fsSL https://raw.githubusercontent.com/learnnishkaam/webdev/main/install.sh | bash
```

### Prerequisites

- Node.js 18 or newer (Node 20 or 22 recommended)
- npm 9 or newer
- Rust toolchain (`rustup`) and platform system libraries if building the Tauri desktop app

<details>
<summary><b>Install and run locally</b></summary>

```bash
# Install dependencies
npm install

# Start the Vite dev server (http://localhost:5173)
npm run dev

# Start the Tauri desktop app in development mode
npm run desktop:dev
```

</details>

<details>
<summary><b>Tests, linting, audit, and builds</b></summary>

```bash
# Run the Vitest unit and integrity suite
npm test

# Audit curriculum tracks, solutions, and media references
npm run audit

# Run Oxlint with project rules
npm run lint

# Run Svelte and TypeScript checks
npx svelte-check

# Build the web app into dist/
npm run build

# Build native desktop bundles (AppImage on Linux, NSIS on Windows)
npm run desktop:build
```

</details>

---

## Keyboard shortcuts

| Shortcut | Scope | Action |
| :--- | :--- | :--- |
| `Ctrl + Enter` / `Cmd + Enter` | Studio / Editor | Run tests against your code |
| `Shift + Enter` | Studio / Editor | Run tests and advance on pass |
| `Alt + H` | Studio / Editor | Toggle hint or solution code |
| `Alt + Right` | Studio / Editor | Go to the next exercise |
| `Alt + Left` | Studio / Editor | Go to the previous exercise |
| `Esc` | Global | Close the active modal |
| `?`, `Shift + /`, or `F1` | Global | Open the keyboard shortcuts dialog |

---

## Documentation

| Document | Contents |
| :--- | :--- |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Application views, state flow, validation pipeline, and Tauri updater design |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Setup, code quality checks, and pull request workflow |
| [docs/CURRICULUM_STRUCTURE.md](docs/CURRICULUM_STRUCTURE.md) | Track layout, JSON lesson schema, and test assertion formats |

---

## Project layout

```text
├── src/
│   ├── components/
│   │   ├── common/          # Shared modals and custom WindowControls
│   │   ├── dev/             # CurriculumDevInspector (SVG, hints, and solution coverage)
│   │   ├── editor/          # CodeMirror 6 wrapper and keymaps
│   │   ├── explorer/        # 13-level roadmap view
│   │   ├── levels/          # Level dashboards and track lesson lists
│   │   └── studio/          # Studio layout, iframe preview, test results
│   ├── data/
│   │   ├── curriculum/      # 13 level folders containing 53 JSON tracks
│   │   ├── level_lesson_map.json
│   │   ├── master_curriculum.json
│   │   └── snake_levels.ts
│   ├── lib/
│   │   ├── validator/       # CSS, DOM, sandbox, TS compiler, text, and input mock helpers
│   │   ├── curriculum.ts    # Lazy track loader and lookup helpers
│   │   ├── curriculumInspector.ts # Curriculum profiler and solution coverage stats
│   │   ├── loopProtector.ts # Runaway-loop protection for student JS/TS execution
│   │   ├── storage.ts       # Progress and draft persistence
│   │   ├── updater.ts       # Tauri stable and beta update client
│   │   └── validator.ts     # Client-side code evaluator
│   ├── App.svelte           # Top-level view coordinator
│   └── app.css              # Global styles and themed scrollbars
├── src-tauri/               # Tauri 2 Rust backend, config, and icons
├── scripts/                 # Curriculum and Playwright browser audit scripts
├── tests/                   # Vitest unit, integrity, and alternative-solution suites
└── package.json
```

---

## License

This project is licensed under the GNU General Public License v3.0. See [LICENSE](LICENSE) for the full text.
