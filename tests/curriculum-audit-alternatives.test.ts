import { describe, it, expect } from 'vitest';
import { getLevels, getTrack } from '../src/lib/curriculum';
import { evaluateCode } from '../src/lib/validator';
import { checkAndCompileTypeScript } from '../src/lib/validator/tsCompiler';

describe('Full Curriculum & Alternative Solutions Audit', () => {
  it('verifies all 1,160 reference solutions pass across all 13 levels', async () => {
    const levels = getLevels();
    let totalChecked = 0;
    const failures: string[] = [];

    for (const level of levels) {
      for (const trackMeta of level.tracks) {
        const track = await getTrack(trackMeta.id);
        if (!track) continue;

        for (const lesson of track.lessons) {
          if (!lesson.tests || lesson.tests.length === 0) continue;
          const sols = lesson.solutionCodes;
          if (!sols) continue;

          const html = sols.html || '';
          const css = sols.css || '';
          const js = sols.js || sols.ts || '';
          if (!html.trim() && !css.trim() && !js.trim()) continue;

          // JSDOM lacks a full CSS layout/media-query engine (covered by `npm run audit:browser` in Chromium);
          // run all JS, DOM, async, TS, Svelte, Tauri, attribute, text, and existence assertions across all 1,160 lessons.
          const jsdomTests = lesson.tests.filter(
            (t) =>
              t.properties?.type !== 'css_prop' &&
              t.properties?.action !== 'viewport' &&
              !(t.properties?.type === 'exist' && String(t.properties?.byValue || '').includes(':target'))
          );
          if (jsdomTests.length === 0) {
            totalChecked++;
            continue;
          }

          const results = await evaluateCode(html, css, js, jsdomTests);
          const failed = results.filter((r) => !r.passed);
          if (failed.length > 0) {
            failures.push(
              `[${level.id}/${track.id}/${lesson.id}] ${failed.map((f) => `${f.description}: ${f.error || 'mismatch'}`).join('; ')}`
            );
          }
          totalChecked++;
        }
      }
    }

    expect(failures).toEqual([]);
    expect(totalChecked).toBe(1160);
  }, 30000);

  it('verifies TypeScript compiler rejects type errors and accepts equivalent valid types (interface vs type)', async () => {
    const validInterface = `
      interface User { id: number; name: string; }
      function greet(u: User): string { return "Hello " + u.name; }
    `;
    const validTypeAlias = `
      type Person = { id: number; name: string; };
      const greet = (p: Person): string => \`Hello \${p.name}\`;
    `;
    const invalidType = `
      interface User { id: number; name: string; }
      const u: User = { id: "not-a-number", name: "Ada" };
    `;

    expect(checkAndCompileTypeScript(validInterface).passed).toBe(true);
    expect(checkAndCompileTypeScript(validTypeAlias).passed).toBe(true);

    const invalidResult = checkAndCompileTypeScript(invalidType);
    expect(invalidResult.passed).toBe(false);
    expect(invalidResult.diagnostics.length).toBeGreaterThan(0);

    // Also verify evaluateCode({ language: 'ts' }) rejects type errors and runs valid TS
    const evalInvalid = await evaluateCode('', '', invalidType, [{ description: 'runs', expected: { type: 'boolean', value: true }, properties: { code: 'true' } }], { language: 'ts' });
    expect(evalInvalid[0].passed).toBe(false);
    expect(evalInvalid[0].error).toContain('TypeScript Error');

    const evalValid = await evaluateCode('', '', validTypeAlias, [{ description: 'greets', expected: { type: 'string', value: 'Hello Ada' }, properties: { code: 'greet({ id: 1, name: "Ada" })' } }], { language: 'ts' });
    expect(evalValid[0].passed).toBe(true);
  });

  it('verifies alternative valid solutions pass for HTML/CSS, JS/DOM, Async JS, Svelte, and Tauri', async () => {
    // 1. HTML & CSS: equivalent hex vs rgb, rem vs px, different formatting
    const cssRes = await evaluateCode(
      '<button class="cta">Click</button>',
      '.cta { color: #ff0000; font-size: 1.5rem; }',
      '',
      [
        {
          description: 'Button has red text',
          expected: { type: 'string', value: 'rgb(255, 0, 0)' },
          properties: { by: 'selector', byValue: '.cta', type: 'css_prop', property: 'color' },
        },
        {
          description: 'Button has 24px font-size',
          expected: { type: 'string', value: '24px' },
          properties: { by: 'selector', byValue: '.cta', type: 'css_prop', property: 'font-size' },
        },
      ]
    );
    expect(cssRes.every((r) => r.passed)).toBe(true);

    // 2. JS & DOM events: different variable names, arrow function vs function declaration
    const domRes = await evaluateCode(
      '<button id="inc">0</button>',
      '',
      `
        let total = 0;
        const btnEl = document.getElementById('inc');
        btnEl.addEventListener('click', () => {
          total += 1;
          btnEl.textContent = String(total);
        });
      `,
      [
        {
          description: 'Clicking button increments count to 1',
          expected: { type: 'string', value: '1' },
          properties: { by: 'id', byValue: 'inc', type: 'text', action: 'click' },
        },
      ]
    );
    expect(domRes.every((r) => r.passed)).toBe(true);

    // 3. Async JS: .then() vs async/await
    const asyncThenRes = await evaluateCode(
      '',
      '',
      `function fetchDouble(n) { return Promise.resolve(n).then((x) => x * 2); }`,
      [
        {
          description: 'fetchDouble(5) resolves to 10',
          expected: { type: 'integer', value: 10 },
          properties: { code: 'await fetchDouble(5)' },
        },
      ]
    );
    expect(asyncThenRes.every((r) => r.passed)).toBe(true);

    // 4. Svelte-style reactive state with alternative implementation
    const svelteRes = await evaluateCode(
      '',
      '',
      `
        function createState(initial) {
          let current = initial;
          return {
            get value() { return current; },
            set value(next) { current = next; }
          };
        }
      `,
      [
        {
          description: 'Initializes with initialValue',
          expected: { type: 'boolean', value: true },
          properties: { code: 'const s = createState(10); s.value === 10' },
        },
      ]
    );
    expect(svelteRes.every((r) => r.passed)).toBe(true);

    // 5. Tauri IPC bridge config with alternative implementation
    const tauriRes = await evaluateCode(
      '',
      '',
      `
        const createTauriBuildConfig = (port, distDir) => ({
          devUrl: \`http://localhost:\${port}\`,
          frontendDist: distDir,
        });
      `,
      [
        {
          description: 'Sets devUrl and frontendDist',
          expected: { type: 'string', value: 'http://localhost:5173' },
          properties: { code: 'createTauriBuildConfig(5173, "../dist").devUrl' },
        },
      ]
    );
    expect(tauriRes.every((r) => r.passed)).toBe(true);

    // 6. Inline <script> in HTML vs separate JS panel
    const inlineScriptRes = await evaluateCode(
      `
        <button id="calc" onclick="bump()">0</button>
        <script>
          let n = 0;
          const bump = () => { n++; document.getElementById('calc').textContent = String(n); };
        </script>
      `,
      '',
      '',
      [
        {
          description: 'Inline onclick handler updates button text',
          expected: { type: 'string', value: '1' },
          properties: { by: 'id', byValue: 'calc', type: 'text', action: 'click' },
        },
      ]
    );
    expect(inlineScriptRes.every((r) => r.passed)).toBe(true);

    // 7. Client-side Storage & Security/XSS sanitization
    const storageSecurityRes = await evaluateCode(
      '',
      '',
      `
        const sanitize = (str) => str.replace(/</g, '&lt;').replace(/>/g, '&gt;');
        localStorage.setItem('safe_note', sanitize('<script>alert(1)</script>'));
      `,
      [
        {
          description: 'Sanitizes script tags before storing',
          expected: { type: 'string', value: '&lt;script&gt;alert(1)&lt;/script&gt;' },
          properties: { code: "localStorage.getItem('safe_note')" },
        },
      ]
    );
    expect(storageSecurityRes.every((r) => r.passed)).toBe(true);

    // 8. Broken student code fails with clear runtime feedback
    const brokenRes = await evaluateCode(
      '<button id="b">0</button>',
      '',
      `const b = document.getElementById('b'); b.addEventListener('click', () => { b.textContent = '0'; });`,
      [
        {
          description: 'Clicking button increments count to 1',
          expected: { type: 'string', value: '1' },
          properties: { by: 'id', byValue: 'b', type: 'text', action: 'click' },
        },
      ]
    );
    expect(brokenRes[0].passed).toBe(false);
    expect(brokenRes[0].error || String(brokenRes[0].received)).toBeTruthy();

    // 9. Accidental infinite loop fails gracefully without hanging
    const infiniteLoopRes = await evaluateCode(
      '',
      '',
      `while (true) {}`,
      [
        {
          description: 'Returns expected value without hanging',
          expected: { type: 'integer', value: 1 },
          properties: { code: '1' },
        },
      ]
    );
    expect(infiniteLoopRes.error || infiniteLoopRes.some((r) => !r.passed || r.error)).toBeTruthy();
  });
});
