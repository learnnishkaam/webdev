# Contributing to WebDev

Thank you for contributing to WebDev. This guide covers local setup, required checks, and where curriculum and UI changes belong.

---

## Development workflow

1. Fork and clone the repository.
2. Install dependencies with `npm install`.
3. Start the web dev server with `npm run dev`, or run the desktop shell with `npm run desktop:dev`.
4. Make focused changes and keep unrelated files untouched.

<details>
<summary><b>Required checks before opening a pull request</b></summary>

```bash
# Unit and curriculum integrity tests
npm test

# Linter rules (.oxlintrc.json)
npm run lint

# Svelte and TypeScript diagnostics
npx svelte-check

# Curriculum structure and solution audit
npm run audit

# Production bundle check
npm run build
```

</details>

---

## Coding conventions

| Area | Convention |
| :--- | :--- |
| Components | Use Svelte 5 runes (`$state`, `$derived`, `$props`, `$effect`) |
| Typography | Space Grotesk for headings, JetBrains Mono for code and badges, Nunito for body text |
| Scrollbars | Use `.scrollbar-themed` instead of default browser scrollbars |
| Shortcuts | Register new studio keybindings in both `CodeMirrorEditor.svelte` and `StudioLayout.svelte` |
| Linting | Follow the anti-slop and Oxlint rules configured in `.oxlintrc.json` |

---

## Curriculum contributions

If you are adding or editing lessons, read [docs/CURRICULUM_STRUCTURE.md](docs/CURRICULUM_STRUCTURE.md) first. Every new or modified lesson must include working `solutionCodes` that pass all of its `tests` under `npm run audit` and `npm test`.

---

## License

By contributing to this repository, you agree that your contributions will be licensed under the GNU General Public License v3.0 ([LICENSE](LICENSE)).
