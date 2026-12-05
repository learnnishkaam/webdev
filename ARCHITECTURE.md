# WebDev architecture

**Audience:** Contributors and maintainers
**Scope:** Frontend Svelte 5 app, client-side validator, curriculum loader, and Tauri 2 desktop shell

---

## Agenda

1. High-level system flow
2. Frontend views and state
3. Curriculum loading and authoring
4. Code execution and validation pipeline
5. Desktop shell and dual-channel updater

---

## 1. High-level system flow

WebDev runs completely client-side. The browser and Tauri desktop builds share the same Svelte 5 frontend, while Tauri adds a frameless native window and Rust update commands.

```
┌──────────────────┐     ┌──────────────────┐     ┌──────────────────┐
│   App.svelte     │────▶│  StudioLayout    │────▶│ CodeMirrorEditor │
│  (View Router)   │     │ (Workspace UI)   │     │ (HTML / CSS / JS)│
└────────┬─────────┘     └────────┬─────────┘     └────────┬─────────┘
         │                        │                        │
         ▼                        ▼                        ▼
┌──────────────────┐     ┌──────────────────┐     ┌──────────────────┐
│  curriculum.ts   │     │  BrowserPreview  │     │   validator.ts   │
│ (Lazy JSON load) │     │ (srcdoc iframe)  │     │ (Sandbox checks) │
└──────────────────┘     └──────────────────┘     └──────────────────┘
```

---

## 2. Frontend views and state

`src/App.svelte` coordinates four views using Svelte 5 `$state` variables (`currentView`, `activeLevelId`, `activeTrackId`, `activeLessonId`):

| View | Component | Responsibility |
| :--- | :--- | :--- |
| `explorer` | `CurriculumExplorer.svelte` | 13-level snake roadmap and overall progress counter |
| `levels` | `LevelsDashboard.svelte` | Level overview cards |
| `tracks` | `LevelTracksView.svelte` | Tracks and lessons within the selected level |
| `studio` | `StudioLayout.svelte` | Lesson prose, multi-tab CodeMirror editor, live preview, and test panel |

Progress, completed lesson IDs, and per-lesson code drafts are stored in `localStorage` via `src/lib/storage.ts`.

---

## 3. Curriculum loading and authoring

`src/data/master_curriculum.json` holds the top-level manifest for all 13 levels and 53 tracks. `src/lib/curriculum.ts` uses `import.meta.glob('../data/curriculum/**/*.json')` so individual track JSON files are bundled as lazy chunks and loaded only when a user opens a track.

<details>
<summary><b>Normalization and inspection utilities</b></summary>

- `src/lib/curriculumCore.ts`: `normalizeTrackLessons` turns either array-based or object-map `lessons` into an ordered array using `chapters[].lessonIds`, and `extractSvgAssets` scans lesson bodies for SVG asset paths.
- `src/lib/curriculumInspector.ts` and `src/components/dev/CurriculumDevInspector.svelte`: Local inspection tools for checking track integrity, SVG health, hint distribution, and solution coverage (`withSolutionCount` / `missingSolutionCount`) in development.
- `scripts/audit-curriculum.ts` (`npm run audit`) and `scripts/audit-curriculum-browser.ts` (`npm run audit:browser`): Inspect curriculum structure/media and run HTML/CSS assertions in real Chromium via Playwright.

</details>

---

## 4. Code execution and validation pipeline

When a user runs tests in the studio, `evaluateCode` in `src/lib/validator.ts` evaluates HTML, CSS, and JavaScript or TypeScript locally:

```
User JS/TS ──▶ (tsCompiler / stripTypeScriptTypes) ──▶ protectLoops ──▶ AsyncFunction / Function
                                                                           │
User HTML  ──▶ DOMParser / domResolver / inline <script> sandbox ──────────┼──▶ TestResult[]
                                                                           │
User CSS   ──▶ stripCssComments / normalizeCssValue ───────────────────────┘
```

<details>
<summary><b>Validator modules in src/lib/validator/</b></summary>

| Module | Role |
| :--- | :--- |
| `loopProtector.ts` | Inserts iteration guards across `for`, `for await`, `while`, and `do` loops |
| `validator/sandbox.ts` | Executes inline `<script>` tags, binds top-level declarations to `window`, and provides mock `require`/`console` |
| `validator/tsCompiler.ts` | Type-checks and compiles TypeScript via the TypeScript compiler API (`language: 'ts'`) |
| `validator/text.ts` | Strips TypeScript annotations, strips comments, and normalizes console output |
| `validator/domResolver.ts` | Resolves DOM elements by tag, class, id, or selector |
| `validator/css.ts` | Extracts and normalizes CSS rules and property values |
| `validator/inpMock.ts` | Simulates `inp` / `input` values for interactive JS lessons |
| `validator/types.ts` | Defines `TestResult` and `EvaluationOutcome` |

</details>

---

## 5. Desktop shell and dual-channel updater

In Tauri (`src-tauri/tauri.conf.json`), `"decorations": false` disables native OS window frames so `src/components/common/WindowControls.svelte` renders custom themed window controls.

`src/lib/updater.ts` checks for desktop updates at startup when `__TAURI_INTERNALS__` is present:

1. Invokes `check_channel_update` in `src-tauri/src/lib.rs` (`build_channel_updater`) for the `stable` channel (`releases/latest/download/latest.json`).
2. If no stable update is available and beta checks are enabled, checks the `beta` channel (`releases/download/beta/latest.json`) using a `beta` `version_comparator` so `1.0.0` base builds also detect `1.0.0-beta.X` releases.
3. Prompts the user to install the beta update (showing "Wait for Stable" only when `hasStableRelease` is `true`), saving dismissed beta versions in `localStorage` (`webdev_wait_stable_for_beta`).
4. Installs updates via `install_channel_update` without clearing `localStorage` user progress.

---

## Quick reference

| Task | Command |
| :--- | :--- |
| Run unit and integrity tests | `npm test` |
| Audit all 1,160 lesson structure & media | `npm run audit` |
| Audit HTML/CSS in Chromium (Playwright) | `npm run audit:browser` |
| Lint with Oxlint | `npm run lint` |
| Type-check Svelte and TS | `npx svelte-check` |
| Build web bundle | `npm run build` |
| Build desktop AppImage / NSIS | `npm run desktop:build` |
