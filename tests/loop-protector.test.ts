import { describe, it, expect } from 'vitest';
import { protectLoops } from '../src/lib/loopProtector';
import { evaluateCode } from '../src/lib/validator';
import type { LessonTest } from '../src/lib/curriculum';

describe('Infinite Loop Protector Engine', () => {
  it('safely catches runaway while(true) loops within execution threshold', () => {
    const code = 'let x = 0;\nwhile (true) {\n  x++;\n}';
    const protectedCode = protectLoops(code, { timeoutMs: 100, maxIterations: 5000 });
    
    expect(protectedCode).toContain('_lp_0');
    expect(() => {
      new Function(protectedCode)();
    }).toThrow(/Infinite loop detected/);
  });

  it('safely catches runaway for(;;) infinite loops', () => {
    const code = 'for (;;) {\n  let y = 1;\n}';
    const protectedCode = protectLoops(code, { timeoutMs: 100, maxIterations: 5000 });
    
    expect(() => {
      new Function(protectedCode)();
    }).toThrow(/Infinite loop detected/);
  });

  it('safely catches runaway do-while loops', () => {
    const code = 'do {\n  let z = 2;\n} while (true);';
    const protectedCode = protectLoops(code, { timeoutMs: 100, maxIterations: 5000 });
    
    expect(() => {
      new Function(protectedCode)();
    }).toThrow(/Infinite loop detected/);
  });

  it('safely catches inverted condition loops like for (let i = 0; i >= 0; i++)', () => {
    const code = 'let count = 0;\nfor (let i = 0; i >= 0; i++) {\n  count++;\n}';
    const protectedCode = protectLoops(code, { timeoutMs: 100, maxIterations: 5000 });
    
    expect(() => {
      new Function(protectedCode)();
    }).toThrow(/Infinite loop detected/);
  });

  it('allows standard legitimate loops to run and return correct output', () => {
    const code = `
      let sum = 0;
      for (let i = 1; i <= 100; i++) {
        sum += i;
      }
      return sum;
    `;

    const protectedCode = protectLoops(code);
    const fn = new Function(protectedCode);
    expect(fn()).toBe(5050);
  });

  it('preserves strings containing loop keywords without modifying them', () => {
    const code = 'const str = "while (true) for (;;) do while";';
    const protectedCode = protectLoops(code);
    expect(protectedCode).toBe(code);
  });

  it('preserves single-line and multi-line comments containing loops', () => {
    const code = `
      // while (true) { doNotTouch(); }
      /* for (;;) { alsoIgnore(); } */
      let a = 1;
    `;

    const protectedCode = protectLoops(code);
    expect(protectedCode.trim()).toBe(code.trim());
  });

  it('integrates seamlessly with evaluateCode and prevents studio UI hangs', async () => {
    const tests: LessonTest[] = [
      {
        expected: {
          type: 'string',
          value: 'Done',
          inverse: false
        },
        properties: {}
      }
    ];

    // Student submitted infinite loop
    const studentJs = 'while (true) { console.log("stuck"); }';
    const outcome = await evaluateCode('', '', studentJs, tests);

    expect(outcome.some(r => !r.passed)).toBe(true);
    expect(outcome.logs.some(log => log.includes('Infinite loop detected'))).toBe(true);
  });
});
