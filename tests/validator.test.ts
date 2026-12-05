import { describe, it, expect } from 'vitest';
import {
  evaluateCode,
  stripJsComments,
  stripCssComments,
  stripHtmlComments,
  hasExecutableCode
} from '../src/lib/validator';
import type { LessonTest } from '../src/lib/curriculum';

describe('Test Validator Engine', () => {
  it('validates element existence by tag', async () => {
    const test: LessonTest = {
      expected: { type: 'boolean', value: true },
      properties: { by: 'tag', byValue: 'h1', type: 'exist' },
      description: 'Document must contain an <h1> tag'
    };

    const passResult = await evaluateCode('<h1>Title</h1>', '', '', [test]);
    expect(passResult[0].passed).toBe(true);

    const failResult = await evaluateCode('<p>No h1 here</p>', '', '', [test]);
    expect(failResult[0].passed).toBe(false);
  });

  it('validates text content of an element', async () => {
    const test: LessonTest = {
      expected: { type: 'string', value: 'Hello HTML!' },
      properties: { by: 'tag', byValue: 'p', type: 'text' },
      description: 'Paragraph should say Hello HTML!'
    };

    const passResult = await evaluateCode('<p>Hello HTML!</p>', '', '', [test]);
    expect(passResult[0].passed).toBe(true);

    const failResult = await evaluateCode('<p>Different text</p>', '', '', [test]);
    expect(failResult[0].passed).toBe(false);
  });

  it('validates element attribute', async () => {
    const test: LessonTest = {
      expected: { type: 'string', value: 'https://example.com' },
      properties: { by: 'tag', byValue: 'a', type: 'attr', attribute: 'href' },
      description: 'Link must point to https://example.com'
    };

    const passResult = await evaluateCode('<a href="https://example.com">Visit</a>', '', '', [test]);
    expect(passResult[0].passed).toBe(true);

    const failResult = await evaluateCode('<a href="https://other.com">Visit</a>', '', '', [test]);
    expect(failResult[0].passed).toBe(false);
  });

  it('validates CSS styles applied to elements', async () => {
    const test: LessonTest = {
      expected: { type: 'string', value: 'rgb(255, 0, 0)' },
      properties: { by: 'selector', byValue: '.highlight', type: 'css_prop', property: 'color' },
      description: '.highlight text color should be red'
    };

    const html = '<p class="highlight">Red text</p>';
    const css = '.highlight { color: rgb(255, 0, 0); }';

    const passResult = await evaluateCode(html, css, '', [test]);
    expect(passResult[0].passed).toBe(true);
  });

  it('evaluates JavaScript code and checks return values or console', async () => {
    const test: LessonTest = {
      expected: { type: 'integer', value: 42 },
      properties: { code: 'solution()' },
      description: 'solution() must return 42'
    };

    const jsPass = 'function solution() { return 42; }';
    const passResult = await evaluateCode('', '', jsPass, [test]);
    expect(passResult[0].passed).toBe(true);

    const jsFail = 'function solution() { return 10; }';
    const failResult = await evaluateCode('', '', jsFail, [test]);
    expect(failResult[0].passed).toBe(false);
  });

  it('captures console.log output and attaches logs and output to results', async () => {
    const jsCode = 'console.log("Hello JavaScript!"); console.log("Second line");';

    const test: LessonTest = {
      expected: { type: 'string', value: '', inverse: true },
      properties: {},
      description: 'Program should output something to console'
    };

    const results = await evaluateCode('', '', jsCode, [test]);
    expect(results[0].passed).toBe(true);
    expect(results.logs).toEqual(['Hello JavaScript!', 'Second line']);
    expect(results.output).toContain('Hello JavaScript!');
    expect(results[0].received).toContain('Hello JavaScript!');
  });

  it('validates against base64-encoded expected string values', async () => {
    // 'a = 9\nb = 2.6\n' in base64 is 'YSA9IDkKYiA9IDIuNg==\n' (or without trailing newline)
    const base64Value = Buffer.from('Hello Base64 Output').toString('base64');
    const jsCode = 'console.log("Hello Base64 Output");';

    const test: LessonTest = {
      expected: { type: 'base64', value: base64Value, inverse: false },
      properties: {},
      description: 'Output must match base64 decoded string'
    };

    const results = await evaluateCode('', '', jsCode, [test]);
    expect(results[0].passed).toBe(true);
  });

  it('inspects declared variables when no console.log is explicitly emitted', async () => {
    const jsCode = 'let c = 5;';

    const test: LessonTest = {
      expected: { type: 'string', value: 'c = 5\n', inverse: false },
      properties: {},
      description: 'Variable c should equal 5'
    };

    const results = await evaluateCode('', '', jsCode, [test]);
    expect(results[0].passed).toBe(true);
  });

  it('captures runtime error and reports failure when JavaScript throws', async () => {
    const jsCode = 'throw new Error("Syntax or Reference Problem");';

    const test: LessonTest = {
      expected: { type: 'string', value: '', inverse: true },
      properties: {},
      description: 'Program should execute without throwing'
    };

    const results = await evaluateCode('', '', jsCode, [test]);
    expect(results[0].passed).toBe(false);
    expect(results[0].error).toContain('Syntax or Reference Problem');
    expect(results.logs).toContain('Error: Syntax or Reference Problem');
  });

  it('evaluates DOM elements accurately using XPath selectors', async () => {
    const html = `
      <section>
        <p>First Paragraph</p>
        <p>Second Paragraph</p>
        <div class="form-row">
          <input type="text" name="username" value="student" />
          <input type="password" name="password" value="secret" />
        </div>
      </section>
    `;

    const pTest: LessonTest = {
      expected: { type: 'string', value: 'Second Paragraph' },
      properties: { by: 'xpath', byValue: '//p[2]', type: 'text' },
      description: 'Second paragraph should have correct text'
    };

    const inputTest: LessonTest = {
      expected: { type: 'string', value: 'password' },
      properties: { by: 'xpath', byValue: '(//input)[2]', type: 'attr', attr: 'type' },
      description: 'Second input must be of type password'
    };

    const results = await evaluateCode(html, '', '', [pTest, inputTest]);
    expect(results[0].passed).toBe(true);
    expect(results[1].passed).toBe(true);
  });

  it('safely strips comments from JS, CSS, and HTML without altering strings', () => {
    const js = `
      // Single line comment
      const url = "https://example.com//test"; /* inline */
      /* Multi
         line */
      const msg = '/* preserved */';
    `;

    const cleanJs = stripJsComments(js);
    expect(cleanJs).toContain('const url = "https://example.com//test";');
    expect(cleanJs).toContain("const msg = '/* preserved */';");
    expect(cleanJs).not.toContain('Single line comment');
    expect(cleanJs).not.toContain('Multi');

    const css = `
      /* Header style */
      .card { color: red; /* bold */ }
    `;

    const cleanCss = stripCssComments(css);
    expect(cleanCss).toContain('.card { color: red;  }');
    expect(cleanCss).not.toContain('Header style');

    const html = '<div><!-- comment --><span>Content</span></div>';
    const cleanHtml = stripHtmlComments(html);
    expect(cleanHtml).toBe('<div><span>Content</span></div>');

    expect(hasExecutableCode('<!-- only comment -->', '/* comment */', '// comment')).toBe(false);
    expect(hasExecutableCode('<p>Code</p>', '', '')).toBe(true);
  });

  it('ignores commented-out variables during inspection so comments do not count as code', async () => {
    const jsCode = `
      // let fakeVar = 99;
      /* const ignored = 100; */
      let realVar = 42;
    `;

    const test: LessonTest = {
      expected: { type: 'string', value: 'realVar = 42', inverse: false },
      properties: {},
      description: 'Only active realVar should be declared and inspected'
    };

    const results = await evaluateCode('', '', jsCode, [test]);
    expect(results[0].passed).toBe(true);
    expect(results.logs.join('\n')).not.toContain('fakeVar');
    expect(results.logs.join('\n')).not.toContain('ignored');
  });

  it('handles empty tests array gracefully for reading lessons', async () => {
    const results = await evaluateCode('<h1>Read this</h1>', '', '', []);
    expect(results.length).toBe(0);
    expect(results.logs).toEqual([]);
    expect(results.error).toBeUndefined();
  });

  it('scopes XPath queries to sandbox container even when host document has matching elements (Level 1 Lesson 12)', async () => {
    const hostNav = document.createElement('ul');
    hostNav.innerHTML = '<li>Host Nav 1</li><li>Host Nav 2</li>';
    document.body.appendChild(hostNav);

    try {
      const compactHtml =
        '<html><body><ul><li>Electronics<ol><li>Phone</li><li>Tablet</li><li>Laptop</li></ol></li><li>Books<ul><li>Fiction</li><li>Non-Fiction</li><li>Reference</li></ul></li></ul></body></html>';

      const tests: LessonTest[] = [
        {
          expected: { type: 'base64', value: 'RWxlY3Ryb25pY3MgUGhvbmUgVGFibGV0IExhcHRvcA==', inverse: false },
          properties: { by: 'xpath', byValue: '//ul/li[1]', type: 'text' }
        },
        {
          expected: { type: 'base64', value: 'Qm9va3MgRmljdGlvbiBOb24tRmljdGlvbiBSZWZlcmVuY2U=', inverse: false },
          properties: { by: 'xpath', byValue: '//ul/li[2]', type: 'text' }
        }
      ];

      const results = await evaluateCode(compactHtml, '', '', tests);
      expect(results.every((r) => r.passed)).toBe(true);
    } finally {
      hostNav.remove();
    }
  });

  it('evaluates CSS regex assertions', async () => {
    const test: LessonTest = {
      description: 'Uses ::before or ::after pseudo-element with content',
      expected: { type: 'boolean', value: true },
      properties: { by: 'css', type: 'regex', regex: '::(before|after)\\s*\\{[^}]*content\\s*:' }
    };

    const pass = await evaluateCode('<div>Hi</div>', '.box::before { content: "*"; }', '', [test]);
    expect(pass[0].passed).toBe(true);

    const fail = await evaluateCode('<div>Hi</div>', '.box { color: red; }', '', [test]);
    expect(fail[0].passed).toBe(false);
  });

  it('allows user code to declare inp, input, and require("fs") without Identifier collision', async () => {
    const js = `
      const fs = require("fs");
      const stdinBuffer = fs.readFileSync(0);
      const inp = stdinBuffer.toString().split('\\n');
      const input = inp[0];
      console.log('val:' + input);
    `;

    const test: LessonTest = {
      expected: { type: 'string', value: 'val:20', inverse: false },
      properties: {}
    };

    const results = await evaluateCode('', '', js, [test]);
    expect(results[0].passed).toBe(true);
  });

  it('strips TypeScript uninitialized annotations, tuple params, and type imports', async () => {
    const ts = `
      import type { Foo } from './foo';
      let totalScore: number;
      totalScore = 95;
      function firstItem(pair: [string, number]): string {
        return pair[0];
      }
      console.log(totalScore);
      console.log(firstItem(["ok", 1]));
    `;

    const test: LessonTest = {
      expected: { type: 'string', value: '95\nok', inverse: false },
      properties: {}
    };

    const results = await evaluateCode('', '', ts, [test]);
    expect(results[0].passed).toBe(true);
  });
});
