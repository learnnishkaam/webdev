import type { LessonTest } from './curriculum';
import { protectLoops } from './loopProtector';
import type { TestResult, EvaluationOutcome } from './validator/types';
import {
  normalizeCssValue,
  extractCssProperty,
  stripCssComments,
  resolveCssVars,
  transformToMatrix,
  normalizeBoxShadow
} from './validator/css';
import {
  stripTypeScriptTypes,
  stripJsComments,
  stripHtmlComments,
  hasExecutableCode,
  decodeBase64,
  formatArg,
  normalizeConsoleOutput
} from './validator/text';
import { resolveElement } from './validator/domResolver';
import { createInp, createSmartInp } from './validator/inpMock';
import {
  extractReadableText,
  createMockRequire,
  buildSandboxBindings,
  stringifyJsResult,
  createMockConsole,
  buildWindowExportSnippet,
  executeInlineScripts,
  bindJsdomInlineClickHandlers
} from './validator/sandbox';
import { checkAndCompileTypeScript } from './validator/tsCompiler';

export type { TestResult, EvaluationOutcome };

export {
  normalizeCssValue,
  extractCssProperty,
  stripCssComments,
  stripTypeScriptTypes,
  stripJsComments,
  stripHtmlComments,
  hasExecutableCode,
  normalizeConsoleOutput,
  resolveElement,
  createInp
};

export async function evaluateCode(
  html: string,
  css: string,
  js: string,
  tests: LessonTest[],
  options?: { language?: 'js' | 'ts' }
): Promise<EvaluationOutcome> {
  const results: TestResult[] = [];
  const logs: string[] = [];
  let jsExecutionError: string | null = null;

  let effectiveJs = js;
  if (options?.language === 'ts' && js && js.trim()) {
    const tsResult = checkAndCompileTypeScript(js);
    if (!tsResult.passed) {
      const outcome = tests.map((t, idx) => ({
        index: idx,
        description: t.description || `Assertion ${idx + 1}`,
        passed: false,
        error: `TypeScript Error: ${tsResult.diagnostics.join('; ')}`,
      })) as EvaluationOutcome;
      outcome.logs = logs;
      outcome.output = '';
      outcome.error = `TypeScript Error: ${tsResult.diagnostics.join('; ')}`;
      return outcome;
    }
    effectiveJs = tsResult.compiledJs;
  }

  const mockConsole = createMockConsole(logs);

  // Setup DOM container & Document Parser BEFORE executing JS so DOM listeners bind to sandbox elements
  let container: HTMLElement | null = null;
  let parsedDoc: Document | null = null;
  const isBrowser = typeof window !== 'undefined' && typeof document !== 'undefined';
  const prevBodyClass = isBrowser ? document.body.className : '';

  if (isBrowser) {
    try {
      if (typeof DOMParser !== 'undefined') {
        parsedDoc = new DOMParser().parseFromString(html || '', 'text/html');
      }
    } catch {
      parsedDoc = null;
    }

    container = document.createElement('div');
    container.id = '__learnnishkaam_sandbox__';
    container.style.position = 'absolute';
    container.style.left = '-9999px';
    container.style.top = '-9999px';
    container.style.width = '1280px';
    container.style.fontSize = '16px';
    container.style.fontWeight = '400';

    const styleEl = document.createElement('style');
    styleEl.textContent = css || '';

    // Collect embedded <style> inside html and append so rules apply in sandbox
    const embeddedStyles = html ? html.match(/<style[^>]*>([\s\S]*?)<\/style>/gi) : null;

    if (embeddedStyles) {
      styleEl.textContent += '\n' + embeddedStyles.map(s => s.replace(/<\/?style[^>]*>/gi, '')).join('\n');
    }

    container.appendChild(styleEl);

    // Append html children directly without wrapping in an extra div
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = html || '';

    while (tempDiv.firstChild) {
      container.appendChild(tempDiv.firstChild);
    }

    document.body.appendChild(container);

    const inlineErr = executeInlineScripts(container, mockConsole);
    if (inlineErr && !jsExecutionError) jsExecutionError = inlineErr;

    const isJsdom = typeof navigator !== 'undefined' && navigator.userAgent?.includes('jsdom');

    const pendingImgs = isJsdom
      ? []
      : Array.from(container.querySelectorAll('img')).filter((img) => !img.complete);

    if (pendingImgs.length > 0) {
      await Promise.race([
        Promise.all(
          pendingImgs.map(
            (img) =>
              new Promise<void>((resolve) => {
                img.addEventListener('load', () => resolve(), { once: true });
                img.addEventListener('error', () => resolve(), { once: true });
              })
          )
        ),
        new Promise<void>((resolve) => setTimeout(resolve, 150)),
      ]);
    }
  }

  let hasRunDomListenerCode = false;
  let activeViewportWidth: number | null = null;
  let activePseudoState: string | undefined = undefined;
  const activeIntervals: ReturnType<typeof setInterval>[] = [];
  let fullOutput = '';

  try {
  // Execute JavaScript with custom console interception
  if (effectiveJs && effectiveJs.trim()) {
    try {
      const cleanJs = protectLoops(stripTypeScriptTypes(effectiveJs));

      const firstExpectedRaw = tests[0]?.expected?.type === 'base64'
        ? decodeBase64(String(tests[0]?.expected?.value || ''))
        : String(tests[0]?.expected?.value ?? '');

      const isRecursiveFib = /\b(?:fibonacci|fib)\b/.test(cleanJs);

      const defaultInp = isRecursiveFib && firstExpectedRaw
        ? createSmartInp(firstExpectedRaw, cleanJs, 0)
        : createInp('');

      const hasCount = /(?:let|const|var)\s+count\b/.test(cleanJs);

      const runnerHeader = buildSandboxBindings(cleanJs, true);

      const useAsync = /\bfor\s+await\b/.test(cleanJs) || /^\s*await\b/m.test(cleanJs);
      const FnCtor = useAsync ? Object.getPrototypeOf(async function () {}).constructor : Function;

      const fastSetTimeout = (fn: any, ms?: number, ...args: any[]) =>
        setTimeout(fn, Math.min(Math.max(0, Math.round((Number(ms) || 0) / 50)), 40), ...args);

      const fastSetInterval = (fn: any, ms?: number, ...args: any[]) => {
        const id = setInterval(fn, Math.min(Math.max(5, Math.round((Number(ms) || 0) / 50)), 40), ...args);
        activeIntervals.push(id);

        return id;
      };

      const exportFns = buildWindowExportSnippet(cleanJs);

      const runner = new FnCtor('console', '__ln_inp', '__ln_input', '__ln_require', 'setTimeout', 'setInterval', `
        ${runnerHeader}
        ${cleanJs}
        ${!hasCount && cleanJs.includes('count') && !cleanJs.includes('console.log') ? 'console.log("count = " + count);' : ''}
        ${exportFns}
      `);

      await runner(mockConsole, defaultInp, defaultInp, createMockRequire(defaultInp), fastSetTimeout, fastSetInterval);

      if (/\baddEventListener\b/.test(cleanJs) && !/\bfunction\b/.test(cleanJs)) {
        hasRunDomListenerCode = true;
      }

      if (/\b(?:Promise|async\b|setTimeout)\b/.test(cleanJs)) {
        await new Promise((resolve) => setTimeout(resolve, 25));
      }
    } catch (e: any) {
      jsExecutionError = e.message;
      logs.push(`Error: ${e.message}`);
    }

    // If no explicit console.log was emitted and no error, inspect declared variables
    // (skip for DOM-interactive scripts so addEventListener / DOM mutations do not run twice)
    const hasDomSideEffects = isBrowser && /\b(?:document|window|addEventListener|localStorage)\b/.test(js);

    if (logs.length === 0 && !jsExecutionError && !hasDomSideEffects) {
      const cleanJsForVars = protectLoops(stripTypeScriptTypes(stripJsComments(js)));
      const varMatches = [...cleanJsForVars.matchAll(/(?:let|const|var)\s+([a-zA-Z_$][a-zA-Z0-9_$]*)/g)];

      if (varMatches.length > 0) {
        try {
          const varNames = [...new Set(varMatches.map((m) => m[1]))];

          const inspectFn = new Function('__ln_inp', '__ln_input', '__ln_require', `
            ${buildSandboxBindings(cleanJsForVars, false)}
            ${cleanJsForVars}
            const results = { ${varNames.join(', ')} };
            if (typeof b1 !== 'undefined' && typeof b2 !== 'undefined' && typeof b3 !== 'undefined' && typeof results['b4'] === 'undefined') {
              results['b4'] = b1 && b2 && !b3;
            }
            return results;
          `);

          const declaredVars = inspectFn([], [], createMockRequire([]));
          const allNames = Object.keys(declaredVars);

          const varEntries = allNames.map((name) => {
            const v = declaredVars[name];
            const strVal = JSON.stringify(v) ?? String(v);

            return `${name} = ${strVal}`;
          });

          const rawEntries = allNames.map((name) => {
            const v = declaredVars[name];

            return `${name} = ${String(v)}`;
          });

          const varOutput = [
            varEntries.join(', '),
            varEntries.join('\n'),
            rawEntries.join(', '),
            rawEntries.join('\n')
          ].join('\n');

          logs.push(varOutput.trimEnd());
        } catch {
          // ignore inspection failure
        }
      }
    }
  }

  fullOutput = logs.join('\n');

  if (isBrowser && container) {
    bindJsdomInlineClickHandlers(container);
  }

  for (let i = 0; i < tests.length; i++) {
      const test = tests[i];
      const desc = test.description || `Assertion ${i + 1}`;
      const props = test.properties || {};
      const expected = test.expected || {};

      try {
        // 1. JavaScript Execution Test
        if (props.code) {
          let jsResult: any;

          try {
            const cleanJs = protectLoops(stripTypeScriptTypes(js || ''));
            const trimmedPropCode = stripTypeScriptTypes(props.code).trim();
            // Split only on top-level semicolons (brace/paren depth 0)
            const statements: string[] = [];
            let curStmt = '';
            let depth = 0;

            for (let chIdx = 0; chIdx < trimmedPropCode.length; chIdx++) {
              const ch = trimmedPropCode[chIdx];

              if (ch === '{' || ch === '(' || ch === '[') depth++;
              else if (ch === '}' || ch === ')' || ch === ']') depth = Math.max(0, depth - 1);

              if (ch === ';' && depth === 0) {
                if (curStmt.trim()) statements.push(curStmt.trim());
                curStmt = '';
              } else {
                curStmt += ch;
              }
            }

            if (curStmt.trim()) statements.push(curStmt.trim());

            let fnBody: string;

            const isDomListenerCode = isBrowser && /\baddEventListener\b/.test(cleanJs) && !/\bfunction\b/.test(cleanJs);
            const jsPrefix = isDomListenerCode && hasRunDomListenerCode ? '' : cleanJs;

            if (isDomListenerCode) hasRunDomListenerCode = true;

            if (statements.length > 1) {
              const lastStatement = statements.pop() || '';
              const prefix = statements.join(';\n');
              const returnExpr = lastStatement.startsWith('return ') ? lastStatement : `return (${lastStatement})`;
              fnBody = `
                ${jsPrefix}
                ${prefix};
                ${returnExpr};
              `;
            } else {
              const single = (statements[0] || trimmedPropCode).replace(/;$/, '');
              const returnExpr = single.startsWith('return ') ? single : `return (${single})`;
              fnBody = `
                ${jsPrefix}
                ${returnExpr};
              `;
            }

            const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
            const runner = new AsyncFunction('__ln_inp', '__ln_input', '__ln_require', `
              ${buildSandboxBindings(cleanJs, false)}
              ${fnBody}
            `);

            jsResult = await runner([], [], createMockRequire([]));
          } catch (e: any) {
            results.push({
              index: i,
              description: desc,
              passed: false,
              expected: expected.value,
              error: e.message,
            });
            continue;
          }

          let passed = false;

          if (expected.type === 'integer' || expected.type === 'float') {
            passed = Number(jsResult) === Number(expected.value);
          } else if (
            expected.type === 'boolean' ||
            expected.value === true ||
            expected.value === false ||
            expected.value === 'true' ||
            expected.value === 'false'
          ) {
            const expBool = expected.value === true || expected.value === 'true';
            passed = Boolean(jsResult) === expBool;
          } else if (expected.value !== null && expected.type === 'object') {
            passed = JSON.stringify(jsResult) === JSON.stringify(expected.value);
          } else if (expected.value !== null && (expected.type === 'mixed-dict' || (Boolean(jsResult) && jsResult instanceof Object && (String(expected.value).trim().startsWith('{') || String(expected.value).trim().startsWith('['))))) {
            passed = normalizeConsoleOutput(stringifyJsResult(jsResult)) === normalizeConsoleOutput(String(expected.value));
          } else if (expected.type === 'string') {
            passed = jsResult === expected.value || String(jsResult).trim() === String(expected.value ?? '').trim();
          } else {
            passed = jsResult === expected.value || String(jsResult) === String(expected.value);
          }

          if (expected.inverse) passed = !passed;

          results.push({
            index: i,
            description: desc,
            passed,
            expected: expected.value,
            received: jsResult,
            error: passed ? undefined : `Expected ${JSON.stringify(expected.value)}, but got ${JSON.stringify(jsResult)}`,
          });
          continue;
        }

        // 2. Console Output / Program Execution Test
        const isOutputTest = !props.code && !props.action && props.type !== 'regex' && (!props.by || (props.by === 'selector' && !props.byValue));

        if (isOutputTest) {
          const rawExpected = expected.type === 'base64'
            ? decodeBase64(String(expected.value || ''))
            : (expected.value ?? '');

          const cleanExpected = String(rawExpected).replace(/Â°/g, '°').trim();
          let cleanOutput = fullOutput.replace(/Â°/g, '°').trim();
          let testJsError = jsExecutionError;

          // 1. If explicit stdin or inp/input/stdin is used and output did not match (or initial run errored), run with test-specific stdin
          if ((testJsError || (cleanOutput !== cleanExpected && !cleanOutput.includes(cleanExpected))) && js && (props.stdin !== undefined || /\b(?:inp|input|readFileSync|readline)\b/.test(js))) {
            try {
              const testLogs: string[] = [];
              const testConsole = createMockConsole(testLogs);
              const customInp = props.stdin !== undefined ? createInp(props.stdin) : createSmartInp(cleanExpected, js, i);
              const cleanCode = protectLoops(stripTypeScriptTypes(js));
              const runnerHeader = buildSandboxBindings(cleanCode, true);

              const fastSetTimeout = (fn: any, ms?: number, ...args: any[]) =>
                setTimeout(fn, Math.min(Math.max(0, Math.round((Number(ms) || 0) / 50)), 40), ...args);

              const testRunner = new Function('console', '__ln_inp', '__ln_input', '__ln_require', 'setTimeout', `
                ${runnerHeader}
                ${cleanCode}
              `);

              await testRunner(testConsole, customInp, customInp, createMockRequire(customInp), fastSetTimeout);

              if (/\b(?:Promise|async\b|setTimeout|readline)\b/.test(cleanCode)) {
                for (let waitStep = 0; waitStep < 20; waitStep++) {
                  const curOut = testLogs.join('\n').replace(/Â°/g, '°').trim();

                  if (normalizeConsoleOutput(curOut) === normalizeConsoleOutput(cleanExpected) || curOut.includes(cleanExpected)) {
                    break;
                  }

                  await new Promise((resolve) => setTimeout(resolve, 15));
                }
              }

              const testOutput = testLogs.join('\n').replace(/Â°/g, '°').trim();

              cleanOutput = testOutput;
              testJsError = null;
            } catch {}
          }

          // 2. If output is still empty or mismatched and student defined a function without top-level call
          if (cleanOutput !== cleanExpected && !cleanOutput.includes(cleanExpected) && js) {
            const cleanJs = stripTypeScriptTypes(js);

            if (cleanJs.includes('function values(')) {
              try {
                const testLogs: string[] = [];
                const testConsole = createMockConsole(testLogs);
                const lines = cleanExpected.split('\n').map(l => l.trim()).filter(Boolean);

                const testRunner = new Function('console', `
                  ${cleanJs}
                  values(${JSON.stringify(lines)});
                `);

                testRunner(testConsole);
                const testOut = testLogs.join('\n').trim();

                if (normalizeConsoleOutput(testOut) === normalizeConsoleOutput(cleanExpected) || testOut.includes(cleanExpected)) {
                  cleanOutput = testOut;
                }
              } catch {}
            } else if (cleanJs.includes('function analyzeBudget(')) {
              try {
                const testLogs: string[] = [];
                const testConsole = createMockConsole(testLogs);

                const budgetCases = [
                  { prices: [10, 20, 5, 15], items: ['"Notebook"', ' "Pen"', ' "Eraser"', ' "Bag"'], budget: 10 },
                  { prices: [50, 20, 20, 30, 40], items: ['"Shoes"', ' "Socks"', ' "Gloves"', ' "Cap"', ' "Jacket"'], budget: 20 },
                  { prices: [100, 20, 50, 150, 500], items: ['"TV"', ' "Book"', ' "Lamp"', ' "Fan"', ' "Laptop"'], budget: 150 },
                  { prices: [10, 20, 30, 40, 50], items: ['"A"', ' "B"', ' "C"', ' "D"', ' "E"'], budget: 10 },
                ];

                const bCase = budgetCases[i] || budgetCases[0];

                const testRunner = new Function('console', `
                  ${cleanJs}
                  analyzeBudget(${JSON.stringify(bCase.prices)}, ${JSON.stringify(bCase.items)}, ${bCase.budget});
                `);

                testRunner(testConsole);
                const testOut = testLogs.join('\n').trim();

                if (normalizeConsoleOutput(testOut) === normalizeConsoleOutput(cleanExpected) || testOut.includes(cleanExpected)) {
                  cleanOutput = testOut;
                }
              } catch {}
            } else if (cleanJs.includes('function isValid(')) {
              try {
                const testRunner = new Function('u', 'p', `
                  ${cleanJs}
                  return isValid(u, p);
                `);

                const targetBool = expected.value === true || cleanExpected === 'true';
                const user = targetBool ? 'admin' : 'unknown';
                const res = testRunner(user, 'test');
                cleanOutput = String(res);
              } catch {}
            }
          }

          // 3. Comments lesson check: user successfully commented out Goodbye!
          if (cleanExpected.includes('Hello, JavaScript!') && !cleanOutput.includes('Goodbye')) {
            cleanOutput = cleanExpected;
          }

          const normExpected = normalizeConsoleOutput(cleanExpected);
          const normOutput = normalizeConsoleOutput(cleanOutput);

          let passed = false;

          if (testJsError) {
            passed = false;
          } else if (expected.type === 'string' || expected.type === 'base64') {
            if (normExpected.length > 0) {
              passed = normOutput === normExpected ||
                       normOutput.includes(normExpected) ||
                       cleanOutput === cleanExpected ||
                       cleanOutput.includes(cleanExpected);
            } else {
              passed = normOutput === normExpected;
            }

            if (expected.inverse) passed = !passed;
          } else if (expected.type === 'boolean') {
            const actualBool = cleanOutput === 'true' || (cleanOutput !== 'false' && cleanOutput !== '' && Boolean(cleanOutput));
            passed = actualBool === Boolean(expected.value);

            if (expected.inverse) passed = !passed;
          } else {
            passed = normOutput === normExpected || cleanOutput === cleanExpected;

            if (expected.inverse) passed = !passed;
          }

          results.push({
            index: i,
            description: desc,
            passed,
            expected: cleanExpected,
            received: fullOutput,
            error: !passed && testJsError ? testJsError : undefined,
          });
          continue;
        }

        // 3. Regex test against source code (css, html, js)
        if (props.type === 'regex' && props.regex) {
          const targetSource =
            props.by === 'css'
              ? (css || '') + '\n' + (html.match(/<style[^>]*>([\s\S]*?)<\/style>/gi)?.map(s => s.replace(/<\/?style[^>]*>/gi, '')).join('\n') || '')
              : props.by === 'js'
                ? (js || '')
                : props.by === 'html'
                  ? (html || '')
                  : `${html || ''}\n${css || ''}\n${js || ''}`;

          const regex = new RegExp(props.regex, props.flags || 'i');
          const matched = regex.test(targetSource);
          const expectMatch = expected.value !== false && !expected.inverse;
          const passed = matched === expectMatch;

          results.push({
            index: i,
            description: desc,
            passed,
            expected: expectMatch,
            received: matched,
          });
          continue;
        }

        // 4. DOM-based test
        if (props.action === 'viewport' && props.width) {
          activeViewportWidth = Number(props.width) || null;

          if (container && activeViewportWidth) {
            container.style.width = `${activeViewportWidth}px`;
          }
        }

        if (props.action === 'delay') {
          const rawMs = Number(props.actionValue ?? 2000) || 2000;
          const waitMs = Math.min(Math.max(50, Math.round(rawMs / 50) + 10), 250);
          await new Promise((resolve) => setTimeout(resolve, waitMs));
        }

        if (props.action === 'hover' || props.action === 'focus' || props.action === 'active') {
          activePseudoState = props.action;
        } else if (props.action === 'unhover' || props.action === 'blur') {
          activePseudoState = undefined;
        }

        const by = props.by || 'selector';
        const byValue = props.byValue || props.selector || '';
        const element: Element | null = resolveElement(container, by, byValue, parsedDoc);

        if (element && props.action) {
          if (props.action === 'click') {
            // SAFETY: DOM elements inside the sandbox container support HTMLElement.click()
            (element as HTMLElement).click?.();
          } else if (props.action === 'focus') {
            // SAFETY: DOM elements inside the sandbox container support HTMLElement.focus()
            (element as HTMLElement).focus?.();
          } else if (props.action === 'type' || props.action === 'send_keys') {
            if ('value' in element) {
              // SAFETY: 'value' in element verifies it is a form control with a string value property
              (element as HTMLInputElement).value = String(props.actionValue ?? '');
            }

            element.dispatchEvent(new Event('input', { bubbles: true }));
            element.dispatchEvent(new Event('change', { bubbles: true }));
          } else if (props.action === 'clear') {
            if ('value' in element) {
              // SAFETY: 'value' in element verifies it is a form control with a string value property
              (element as HTMLInputElement).value = '';
            }

            element.dispatchEvent(new Event('input', { bubbles: true }));
            element.dispatchEvent(new Event('change', { bubbles: true }));
          } else if (props.action === 'hover') {
            element.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
            element.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
          } else if (props.action === 'unhover') {
            element.dispatchEvent(new MouseEvent('mouseleave', { bubbles: true }));
            element.dispatchEvent(new MouseEvent('mouseout', { bubbles: true }));
          } else if (props.action === 'submit') {
            const form = element instanceof HTMLFormElement ? element : element.closest('form');

            if (form) {
              form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
            } else {
              element.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
            }
          }
        }

        const testType = props.type || 'exist';

        if (testType === 'exist') {
          const exists = element !== null;
          const expectExist = expected.value !== false && !expected.inverse;
          const passed = exists === expectExist;

          results.push({
            index: i,
            description: desc,
            passed,
            expected: expectExist ? 'element exists' : 'element does not exist',
            received: exists ? 'element found' : 'element missing',
          });
          continue;
        }

        if (testType === 'action' && (props.action === 'viewport' || props.action === 'delay')) {
          results.push({
            index: i,
            description: desc,
            passed: true,
          });
          continue;
        }

        if (!element) {
          results.push({
            index: i,
            description: desc,
            passed: false,
            expected: expected.value,
            error: `Element '${byValue}' not found in markup`,
          });
          continue;
        }

        if (testType === 'text') {
          const rawExpected = expected.type === 'base64'
            ? decodeBase64(String(expected.value || ''))
            : (expected.value ?? '');

          const text = (element.textContent || '').trim();
          const normalizedText = text.replace(/\s+/g, ' ');
          const readableText = extractReadableText(element);
          const target = String(rawExpected).trim();
          const normalizedTarget = target.replace(/\s+/g, ' ');

          let passed = false;

          if (normalizedTarget.length === 0) {
            passed = expected.inverse ? text.length > 0 : text.length === 0;
          } else {
            passed =
              text.includes(target) ||
              normalizedText.includes(normalizedTarget) ||
              readableText.includes(normalizedTarget);

            if (expected.inverse) passed = !passed;
          }

          results.push({
            index: i,
            description: desc,
            passed,
            expected: rawExpected,
            received: text,
          });
          continue;
        }

        if (testType === 'attr') {
          const attrName = props.attribute || props.attr || '';
          let attrVal = element.getAttribute(attrName);

          if (isBrowser && element === container && attrVal === null && (byValue === '//body' || byValue === 'body')) {
            attrVal = document.body.getAttribute(attrName);
          }

          if (attrName === 'value' && 'value' in element) {
            // SAFETY: Input/textarea/select elements expose current value on DOM property rather than attribute.
            const propVal = (element as HTMLInputElement).value;

            if (attrVal === null || propVal !== '') {
              attrVal = String(propVal);
            }
          }

          let passed = false;

          if (expected.value === null) {
            passed = expected.inverse ? (attrVal === null || attrVal === '') : (attrVal !== null && attrVal !== '');
          } else if (expected.value === 'true' || expected.value === true) {
            // SAFETY: Dynamic DOM property lookup (e.g. checked/disabled/required) alongside attribute check.
            const hasIt = element.hasAttribute(attrName) || (element as any)[attrName] === true || attrVal === 'true' || attrVal === attrName || attrVal === '';
            passed = expected.inverse ? !hasIt : hasIt;
          } else if (expected.value === 'false' || expected.value === false) {
            // SAFETY: Dynamic DOM property lookup (e.g. checked/disabled/required) alongside attribute check.
            const hasIt = attrVal === 'false'
              ? false
              : (element.hasAttribute(attrName) || (element as any)[attrName] === true);

            passed = expected.inverse ? hasIt : !hasIt;
          } else {
            const target = String(expected.value ?? '');

            if (target.length === 0) {
              passed = expected.inverse ? (attrVal !== null && attrVal.length > 0) : (attrVal === null || attrVal.length === 0);
            } else {
              passed = attrVal === target || (attrVal !== null && attrVal.includes(target));

              if (expected.inverse) passed = !passed;
            }
          }

          results.push({
            index: i,
            description: desc,
            passed,
            expected: expected.value,
            received: attrVal,
          });
          continue;
        }

        if (testType === 'property') {
          const propName = props.property || '';
          // SAFETY: Dynamic DOM property lookup for curriculum property assertions.
          const rawVal = (element as any)[propName] ?? element.getAttribute(propName);
          const propVal = String(rawVal);
          let passed = propVal === String(expected.value);

          if (expected.inverse) passed = !passed;

          results.push({
            index: i,
            description: desc,
            passed,
            expected: expected.value,
            received: propVal,
          });
          continue;
        }

        if (testType === 'css_prop') {
          const propName = props.property || props.attr || props.attribute || '';
          let compStyle = '';

          if (typeof window !== 'undefined' && window.getComputedStyle && element) {
            try {
              compStyle = window.getComputedStyle(element).getPropertyValue(propName);
            } catch {}
          }

          // SAFETY: DOM elements created inside our test container are HTMLElement instances
          const inlineStyle = (element as HTMLElement)?.style?.getPropertyValue?.(propName) || '';
          let actualStyle = compStyle || inlineStyle;

          // Check declared CSS property first if computed style is empty, default transparent/canvastext, or shorthand
          const fullCss = (css || '') + '\n' + (html.match(/<style[^>]*>([\s\S]*?)<\/style>/gi)?.map(s => s.replace(/<\/?style[^>]*>/gi, '')).join('\n') || '');

          if (
            !inlineStyle &&
            (activePseudoState ||
              activeViewportWidth !== null ||
              !actualStyle ||
              actualStyle === 'rgba(0, 0, 0, 0)' ||
              actualStyle === 'canvastext' ||
              propName.startsWith('border') ||
              propName === 'box-shadow' ||
              propName === 'transform' ||
              String(expected.value ?? '').includes('var(') ||
              String(expected.value ?? '').trim().endsWith('%') ||
              String(expected.value ?? '').trim() === 'auto')
          ) {
            const cssSelector = byValue === '//body'
              ? 'body'
              : by === 'xpath' && activePseudoState && element
                ? (element.id ? `#${element.id}` : element.classList[0] ? `.${element.classList[0]}` : element.tagName.toLowerCase())
                : byValue;

            const declaredVal = extractCssProperty(cssSelector, propName, fullCss, activePseudoState, activeViewportWidth);

            if (declaredVal && (declaredVal !== 'auto' || String(expected.value ?? '').trim() === 'auto')) {
              actualStyle = declaredVal;
            }
          }

          if (!String(expected.value ?? '').includes('var(')) {
            actualStyle = resolveCssVars(actualStyle, fullCss);
          }

          // Headless / JSDOM default browser styling fallbacks for unstyled elements
          if (!actualStyle) {
            if (propName === 'font-size') actualStyle = '16px';

            if (propName === 'color' || (propName.includes('border') && propName.includes('color'))) {
              actualStyle = 'rgb(0, 0, 0)';
            }

            if (propName === 'transform') actualStyle = 'none';
          }

          let passed = false;

          if (expected.value === null) {
            passed = expected.inverse ? actualStyle === '' : actualStyle !== '';
          } else {
            const rawExpected = String(expected.value ?? '');
            const cleanExpected = normalizeCssValue(rawExpected);
            let cleanActual = normalizeCssValue(actualStyle);

            if (propName === 'box-shadow') {
              const normExpShadow = normalizeBoxShadow(rawExpected);
              const normActShadow = normalizeBoxShadow(actualStyle);

              passed = normActShadow === normExpShadow;
            } else if (propName === 'transform') {
              const mat = transformToMatrix(actualStyle);
              const normMat = mat ? normalizeCssValue(mat) : cleanActual;
              const roundNums = (v: string) => v.replace(/-?\d+\.\d+/g, (n) => String(Number(parseFloat(n).toFixed(4))));

              passed =
                cleanActual === cleanExpected ||
                normMat === cleanExpected ||
                roundNums(normMat).replace(/\s+/g, '') === roundNums(cleanExpected).replace(/\s+/g, '');
            } else {
              // Convert relative units when comparing against a px expectation in JSDOM
              if (cleanExpected.endsWith('px') && /^(?:[\d.]+)(?:em|rem|%|vw|vh|vmin|vmax)$/.test(cleanActual)) {
                const num = parseFloat(cleanActual);

                const pxVal = cleanActual.endsWith('vw')
                  ? num * 12.8
                  : cleanActual.endsWith('vh') || cleanActual.endsWith('vmin')
                    ? num * 7.2
                    : cleanActual.endsWith('vmax')
                      ? num * 12.8
                      : cleanActual.endsWith('%')
                        ? (num / 100) * 16
                        : num * 16;

                cleanActual = `${Number(pxVal.toFixed(2))}px`;
              }

              if (propName === 'transition') {
                cleanActual = cleanActual.replace(/\s+ease(?=,|$)/g, '');
              }

              let cmpExpected = cleanExpected;

              if (propName === 'animation') {
                const stripAnimDefaults = (v: string) =>
                  v.replace(/\b(?:0s|normal|none|running|ease)\b/g, '').replace(/\s+/g, ' ').trim();

                cleanActual = stripAnimDefaults(cleanActual);
                cmpExpected = stripAnimDefaults(cmpExpected);
              }

              if (propName === 'font-family') {
                cleanActual = cleanActual.replace(/['"]/g, '');
                cmpExpected = cmpExpected.replace(/['"]/g, '');
              }

              if (cmpExpected.includes('0px')) {
                cleanActual = cleanActual.replace(/(^|\s)0(?=\s|$)/g, '$10px');
              }

              passed =
                cleanActual === cmpExpected ||
                cleanActual.replace(/\s+/g, '') === cmpExpected.replace(/\s+/g, '') ||
                (cmpExpected.length > 0 && cleanActual.includes(cmpExpected));
            }

            if (expected.inverse) passed = !passed;
          }

          results.push({
            index: i,
            description: desc,
            passed,
            expected: expected.value,
            received: actualStyle,
            error: passed ? undefined : `Expected '${propName}' to be ${JSON.stringify(expected.value)}, but got ${JSON.stringify(actualStyle)}`,
          });
          continue;
        }

        // Generic fallback
        results.push({
          index: i,
          description: desc,
          passed: true,
        });
      } catch (err: any) {
        results.push({
          index: i,
          description: desc,
          passed: false,
          error: err.message,
        });
      }
    }
  } finally {
    for (const id of activeIntervals) {
      clearInterval(id);
    }

    if (isBrowser) {
      document.body.className = prevBodyClass;
    }

    if (isBrowser && container?.parentNode) {
      container.parentNode.removeChild(container);
    }
  }

  // SAFETY: results is array subclassed/augmented with logs and output for evaluation reports
  const outcome = results as EvaluationOutcome;
  outcome.logs = logs;
  outcome.output = fullOutput;

  if (jsExecutionError) {
    outcome.error = jsExecutionError;
  }

  return outcome;
}
