import { protectLoops } from '../loopProtector';
import { formatArg, stripTypeScriptTypes } from './text';

const BLOCK_TEXT_TAGS = new Set([
  'ADDRESS', 'ARTICLE', 'ASIDE', 'BLOCKQUOTE', 'BR', 'DD', 'DIV', 'DL', 'DT',
  'FIELDSET', 'FIGCAPTION', 'FIGURE', 'FOOTER', 'FORM', 'H1', 'H2', 'H3', 'H4',
  'H5', 'H6', 'HEADER', 'HR', 'LI', 'MAIN', 'NAV', 'OL', 'P', 'PRE', 'SECTION',
  'TABLE', 'TD', 'TH', 'TR', 'UL'
]);

export function extractReadableText(root: Element): string {
  const parts: string[] = [];

  const walk = (node: Node) => {
    if (node.nodeType === 3) {
      parts.push(node.textContent || '');
      return;
    }
    if (node.nodeType !== 1) return;

    const el = node as Element;
    const isBlock = BLOCK_TEXT_TAGS.has(el.tagName);
    if (isBlock) parts.push(' ');
    for (let i = 0; i < el.childNodes.length; i++) {
      walk(el.childNodes[i]);
    }
    if (isBlock) parts.push(' ');
  };

  walk(root);
  return parts.join('').replace(/\s+/g, ' ').trim();
}

export function createMockRequire(inpVal: any) {
  return (mod: string) => {
    if (mod === 'fs') {
      const hasCustomToString = Boolean(
        inpVal && inpVal.toString && inpVal.toString !== Object.prototype.toString
      );
      const content = hasCustomToString
        ? inpVal.toString()
        : Array.isArray(inpVal)
          ? inpVal.join('\n')
          : String(inpVal ?? '');

      return {
        readFileSync: () => ({
          toString: () => content
        })
      };
    }

    if (mod === 'util') {
      return { inspect: { defaultOptions: {} } };
    }

    if (mod === 'readline') {
      const hasCustomToString = Boolean(
        inpVal && inpVal.toString && inpVal.toString !== Object.prototype.toString
      );
      const rawStr = hasCustomToString
        ? inpVal.toString()
        : Array.isArray(inpVal)
          ? inpVal.join('\n')
          : String(inpVal ?? '');
      const lines = rawStr.split('\n').filter((l: string) => l !== '');

      return {
        createInterface: () => {
          const handlers: Record<string, Array<(arg?: any) => void>> = {};
          return {
            on(ev: string, cb: (arg?: any) => void) {
              if (!handlers[ev]) handlers[ev] = [];
              handlers[ev].push(cb);
              if (ev === 'line') {
                queueMicrotask(() => {
                  for (const line of lines) cb(line);
                });
              }
            },
            close() {
              for (const closeCb of handlers.close || []) closeCb();
            }
          };
        }
      };
    }

    return {};
  };
}

export function buildSandboxBindings(cleanJs: string, includeCount = true): string {
  const hasCount = includeCount && /(?:let|const|var)\s+count\b/.test(cleanJs);
  const hasInp = /\b(?:let|const|var|function)\s+inp\b/.test(cleanJs);
  const hasInput = /\b(?:let|const|var|function)\s+input\b/.test(cleanJs);
  const hasRequire = /\b(?:let|const|var|function)\s+require\b/.test(cleanJs);

  return `
    ${!includeCount || hasCount ? '' : 'let count = 0;'}
    ${hasInp ? '' : 'let inp = __ln_inp;'}
    ${hasInput ? '' : 'let input = __ln_input;'}
    ${hasRequire ? '' : 'const require = __ln_require;'}
    let stringValue = "42", zeroNumber = 0, positiveNumber = 7, emptyString = "", boolValue = true, numValue = 123;
  `;
}

export function stringifyJsResult(val: any): string {
  if (val === undefined) return 'undefined';
  if (Number.isNaN(val)) return 'NaN';
  if (val === null || !(val instanceof Object)) return JSON.stringify(val);

  if (val instanceof Set) {
    const items = [...val].map(stringifyJsResult).join(', ');
    return `Set(${val.size}) { ${items} }`;
  }
  if (Array.isArray(val)) {
    return `[${val.map(stringifyJsResult).join(',')}]`;
  }

  const entries = Object.entries(val).map(([k, v]) => `${JSON.stringify(k)}:${stringifyJsResult(v)}`);
  return `{${entries.join(',')}}`;
}

export function createMockConsole(targetLogs: string[]) {
  return {
    log: (...args: any[]) => targetLogs.push(args.map(formatArg).join(' ')),
    info: (...args: any[]) => targetLogs.push(args.map(formatArg).join(' ')),
    warn: (...args: any[]) => targetLogs.push(`[WARN] ${args.map(formatArg).join(' ')}`),
    error: (...args: any[]) => targetLogs.push(`[ERROR] ${args.map(formatArg).join(' ')}`)
  };
}

/**
 * Generates code that binds top-level function and variable declarations onto
 * window/globalThis so inline HTML event handlers (e.g. onclick="foo()") can resolve them.
 */
export function buildWindowExportSnippet(cleanCode: string): string {
  const fnDecls = [...new Set([...cleanCode.matchAll(/\bfunction\s+([a-zA-Z_$][a-zA-Z0-9_$]*)\s*\(/g)].map((m) => m[1]))];
  const varDecls = [...new Set([...cleanCode.matchAll(/\b(?:const|let|var)\s+([a-zA-Z_$][a-zA-Z0-9_$]*)\s*=/g)].map((m) => m[1]))];
  const allDecls = [...new Set([...fnDecls, ...varDecls])];
  if (allDecls.length === 0) return '';

  return allDecls
    .map(
      (n) =>
        `try { if (typeof ${n} !== 'undefined') { if (typeof window !== 'undefined') window[${JSON.stringify(n)}] = ${n}; if (typeof globalThis !== 'undefined') globalThis[${JSON.stringify(n)}] = ${n}; if (typeof document !== 'undefined' && document.defaultView) document.defaultView[${JSON.stringify(n)}] = ${n}; } } catch {}`
    )
    .join(' ');
}

export function executeInlineScripts(
  container: HTMLElement,
  mockConsole: ReturnType<typeof createMockConsole>
): string | null {
  let firstError: string | null = null;
  const inlineScripts = Array.from(container.querySelectorAll('script'));

  for (const scriptEl of inlineScripts) {
    const scriptCode = (scriptEl.textContent || '').trim();
    scriptEl.remove();
    if (!scriptCode || scriptEl.src) continue;
    try {
      const cleanInline = protectLoops(stripTypeScriptTypes(scriptCode));
      const exportSnippet = buildWindowExportSnippet(cleanInline);
      const inlineRunner = new Function('console', `${cleanInline}\n${exportSnippet}`);
      inlineRunner(mockConsole);
    } catch (e: any) {
      if (!firstError) firstError = e.message;
    }
  }

  return firstError;
}

export function bindJsdomInlineClickHandlers(container: HTMLElement): void {
  if (typeof navigator === 'undefined' || !navigator.userAgent?.includes('jsdom')) return;
  container.querySelectorAll('[onclick]').forEach((el) => {
    const code = el.getAttribute('onclick');
    if (code) {
      (el as HTMLElement).onclick = () => {
        new Function(code)();
      };
    }
  });
}
