# Curriculum structure

This guide documents how WebDev organizes its 13 levels, 53 tracks, and 1,129 lessons, and how the client-side validator evaluates exercise tests.

---

## Directory layout

Tracks live under `src/data/curriculum/` grouped by level folder, and `src/data/master_curriculum.json` indexes all levels and track metadata.

```text
src/data/curriculum/
├── level_01_html/
├── level_02_css/
├── level_03_animations_clones/
├── level_04_tailwind/
├── level_05_javascript/
├── level_06_dom_interactive/
├── level_07_es6_async/
├── level_08_typescript_oop/
├── level_09_security_crypto/
├── level_10_offline_indexeddb/
├── level_11_performance_rendering/
├── level_12_svelte_reactive/
└── level_13_tauri_desktop/
```

<details>
<summary><b>Track JSON structure</b></summary>

Each track file exports metadata, chapter groupings, and a `lessons` collection (either an array or an ID-keyed map normalized by `normalizeTrackLessons` in `src/lib/curriculumCore.ts`):

- `id`: Unique track identifier (for example, `html_fundamentals`)
- `title`: Display name shown in the track list
- `description`: Short summary of the track
- `chapters`: Array of `{ index, title, lessonCount, lessonIds }`
- `lessons`: Lesson definitions keyed by lesson ID or ordered as an array

</details>

---

## Lesson schema

Every lesson in `src/lib/curriculum.ts` uses the `Lesson` interface:

```json
{
  "id": "basic_structure_of_an_html",
  "sectionId": "html_fundamentals",
  "chapterIndex": 1,
  "chapterTitle": "Chapter 1",
  "title": "Basic Structure of an HTML Document",
  "body": "<p>HTML defines the structure and content of web pages.</p>",
  "task": "<p>Replace <code>REPLACE THIS TEXT</code> inside <code>&lt;body&gt;</code>.</p>",
  "hints": [
    "<p>Type plain text directly between <code>&lt;body&gt;</code> and <code>&lt;/body&gt;</code>.</p>"
  ],
  "starterCodes": {
    "html": "<!DOCTYPE html>\n<html>\n  <body>\n    REPLACE THIS TEXT\n  </body>\n</html>"
  },
  "solutionCodes": {
    "html": "<!DOCTYPE html>\n<html>\n  <body>\n    To Infinity And Beyond!\n  </body>\n</html>"
  },
  "tests": [
    {
      "description": "Body contains non-empty text",
      "expected": { "type": "string", "value": "", "inverse": true },
      "properties": { "byValue": "body", "by": "tag", "type": "text" }
    }
  ]
}
```

Use `solutionCodes` (not `solution`) for reference solutions so `npm run audit` and `tests/curriculum-integrity.test.ts` can verify every exercise automatically.

---

## Test assertion format

The evaluator in `src/lib/validator.ts` runs each entry in `tests` against the learner's HTML, CSS, and JavaScript or TypeScript without making network requests.

| Target | Key `properties` fields | What it checks |
| :--- | :--- | :--- |
| HTML / DOM | `by`, `byValue`, `type`, `attribute`, `attr`, `selector` | Element existence, text content, attributes, or CSS selector matches |
| CSS | `selector`, `property`, `type`, `width`, `height` | Computed or declared CSS property values and media/layout checks |
| JavaScript / TS | `type`, `code`, `regex`, `flags`, `operator`, `action`, `actionValue` | Console logs, declared variables, regex patterns, or simulated `inp` input |

<details>
<summary><b>Example test objects from LessonTest</b></summary>

```json
{
  "description": "Contains an h1 heading",
  "expected": { "type": "boolean", "value": true },
  "properties": { "by": "tag", "byValue": "h1", "type": "exists" }
}
```

```json
{
  "description": "Logs Hello World to console",
  "expected": { "type": "string", "value": "Hello World" },
  "properties": { "type": "console" }
}
```

</details>

---

## Verification checklist

Run these commands after editing any track or lesson JSON:

```bash
npm run audit
npm test
npm run lint
npx svelte-check
```
