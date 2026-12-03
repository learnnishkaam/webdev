import { stripCssComments } from './css';

/**
 * Strips basic TypeScript syntax (interfaces, type aliases, enums, type annotations)
 * so TypeScript code can execute in a standard JavaScript engine.
 */
export function stripTypeScriptTypes(code: string): string {
  if (!code || (!code.includes('interface ') && !code.includes('type ') && !code.includes('enum ') && !code.includes(': ') && !code.includes('as '))) {
    return code;
  }

  // Preserve string literals and template literals untouched
  const strings: string[] = [];
  let s = code.replace(/("([^"\\]|\\.)*"|'([^'\\]|\\.)*'|`([^`\\]|\\.)*`)/g, (m) => {
    strings.push(m);

    return `___STR_${strings.length - 1}___`;
  });

  // 1. Remove interfaces
  s = s.replace(/\binterface\s+[A-Za-z0-9_$]+(?:\s*<[^>]*>)?(?:\s+extends\s+[A-Za-z0-9_$,\s<>]+)?\s*\{[\s\S]*?\}/g, '');
  // 2. Remove type aliases
  s = s.replace(/\btype\s+[A-Za-z0-9_$]+(?:\s*<[^>]*>)?\s*=[\s\S]*?;/g, '');
  // 3. Convert enums to object literals
  s = s.replace(/\benum\s+([A-Za-z0-9_$]+)\s*\{([^}]+)\}/g, (_m, name, body) => {
    const pairs = body.split(',').map((item: string) => item.trim()).filter(Boolean);
    const objPairs: string[] = [];
    let cur = 0;

    for (const p of pairs) {
      if (p.includes('=')) {
        const [k, v] = p.split('=').map((x: string) => x.trim());

        objPairs.push(`${k}: ${v}`);
        const n = Number(v);

        if (!isNaN(n)) cur = n + 1;
      } else {
        objPairs.push(`${p}: ${cur++}`);
      }
    }

    return `const ${name} = { ${objPairs.join(', ')} };`;
  });
  // 4. Remove type annotations on variables: let x: string = "foo" -> let x = "foo"
  s = s.replace(/\b(let|const|var)\s+([A-Za-z0-9_$]+)\s*:\s*[A-Za-z0-9_$<>[\]|&\s]+(\s*=)/g, '$1 $2$3');
  // 5. Remove return type annotations on functions
  s = s.replace(/(\bfunction\b[^{()]*\([^)]*\)|\([^)]*\)\s*=>)\s*:\s*([A-Za-z0-9_$<>[\]|&\s]+)(?=\s*\{|\s*=>)/g, '$1');
  // 6. Remove parameter type annotations in functions
  s = s.replace(/(\bfunction\b[^(]*\([^)]*\)|\([^)]*\)\s*=>)/g, (fnSig) => {
    return fnSig.replace(/([a-zA-Z0-9_$]+)\s*:\s*[^,)=]+/g, '$1');
  });
  // 7. Remove 'as Type' type assertions
  s = s.replace(/\bas\s+[A-Za-z0-9_$<>\[\]|&]+/g, '');
  // 8. Remove readonly modifiers
  s = s.replace(/\breadonly\s+/g, '');

  // Restore string literals
  s = s.replace(/___STR_(\d+)___/g, (_m, idx) => strings[Number(idx)] || '');

  return s;
}

/**
 * Strips comments from JavaScript code while safely preserving string literals
 * and template strings containing comment-like markers.
 */
export function stripJsComments(code: string): string {
  if (!code) return '';

  return code.replace(
    /("([^"\\]|\\.)*"|'([^'\\]|\\.)*'|`([^`\\]|\\.)*`)|(\/\/[^\n]*|\/\*[\s\S]*?\*\/)/g,
    (match, str) => (str ? str : '')
  );
}

/**
 * Strips HTML comments.
 */
export function stripHtmlComments(html: string): string {
  if (!html) return '';

  return html.replace(/<!--[\s\S]*?-->/g, '');
}

/**
 * Checks whether user code contains non-empty, non-comment content.
 */
export function hasExecutableCode(html: string, css: string, js: string): boolean {
  const cleanHtml = stripHtmlComments(html).trim();
  const cleanCss = stripCssComments(css).trim();
  const cleanJs = stripJsComments(js).trim();

  return cleanHtml.length > 0 || cleanCss.length > 0 || cleanJs.length > 0;
}

export function decodeBase64(value: string): string {
  try {
    if (typeof atob !== 'undefined') {
      return atob(value.trim());
    }

    if (typeof Buffer !== 'undefined') {
      return Buffer.from(value.trim(), 'base64').toString('utf8');
    }
  } catch {
    // fallback to raw value
  }

  return value;
}

export function formatArg(arg: any): string {
  if (arg !== null && arg instanceof Object) {
    try {
      return JSON.stringify(arg);
    } catch {
      return String(arg);
    }
  }

  return String(arg);
}

/**
 * Normalizes console output formatting (spacing in arrays, line breaks, UTF encoding).
 */
export function normalizeConsoleOutput(s: string): string {
  return (s || '')
    .replace(/\r\n/g, '\n')
    .replace(/Â°/g, '°')
    .replace(/\[\s+/g, '[')
    .replace(/\s+\]/g, ']')
    .replace(/,\s*/g, ', ')
    .trim();
}
