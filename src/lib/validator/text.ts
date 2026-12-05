import { stripCssComments } from './css';

/**
 * Strips basic TypeScript syntax (interfaces, type aliases, enums, type annotations)
 * so TypeScript code can execute in a standard JavaScript engine.
 */
export function stripTypeScriptTypes(code: string): string {
  if (!code || (!code.includes('interface ') && !code.includes('type ') && !code.includes('enum ') && !code.includes(': ') && !code.includes('as ') && !code.includes('<') && !code.includes('import '))) {
    return code;
  }

  // Strip comments first so words like `function` or `:` in comments never match TS regexes
  let s = stripJsComments(code);

  // Preserve string literals and template literals (stripping TS inside ${...} interpolations)
  const strings: string[] = [];

  s = s.replace(/("([^"\\]|\\.)*"|'([^'\\]|\\.)*'|`([^`\\]|\\.)*`)/g, (m) => {
    if (m.startsWith('`') && m.includes('${')) {
      const cleanedTpl = m.replace(/\$\{([^}]+)\}/g, (_all, expr) => `\${${stripTypeScriptTypes(expr)}}`);
      strings.push(cleanedTpl);
    } else {
      strings.push(m);
    }

    return `___STR_${strings.length - 1}___`;
  });

  // 0. Remove TypeScript-only import statements and convert fs imports to require("fs")
  s = s.replace(/^\s*import\s+type\s+[\s\S]*?;\s*$/gm, '');
  s = s.replace(/^\s*import\s+(?:\*\s+as\s+)?([A-Za-z0-9_$]+)\s+from\s+___STR_(\d+)___\s*;?\s*$/gm, (_m, name, idx) => {
    const mod = strings[Number(idx)] || '';

    if (mod === '"fs"' || mod === "'fs'") {
      return `const ${name} = require("fs");`;
    }

    if (mod === '"readline"' || mod === "'readline'") {
      return `const ${name} = require("readline");`;
    }

    return '';
  });
  s = s.replace(/^\s*import\s+[\s\S]*?from\s+___STR_\d+___\s*;?\s*$/gm, '');

  // 1. Remove interfaces (including nested braces)
  s = s.replace(/\b(?:export\s+)?interface\s+[A-Za-z0-9_$]+(?:\s*<[^>{}]*>)?(?:\s+extends\s+[^{]+)?\s*\{/g, () => {
    return '__RM_INTERFACE__';
  });

  while (s.includes('__RM_INTERFACE__')) {
    const idx = s.indexOf('__RM_INTERFACE__');
    let depth = 1;
    let end = idx + '__RM_INTERFACE__'.length;

    while (end < s.length && depth > 0) {
      if (s[end] === '{') depth++;
      else if (s[end] === '}') depth--;
      end++;
    }

    s = s.slice(0, idx) + s.slice(end);
  }

  // 2. Remove type aliases (balanced braces so inner semicolons don't truncate)
  s = s.replace(/\b(?:export\s+)?type\s+[A-Za-z0-9_$]+(?:\s*<[^>{}=]*>)?\s*=/g, () => '__RM_TYPE__');

  while (s.includes('__RM_TYPE__')) {
    const idx = s.indexOf('__RM_TYPE__');
    let braceDepth = 0;
    let end = idx + '__RM_TYPE__'.length;

    while (end < s.length) {
      const ch = s[end];

      if (ch === '{' || ch === '(' || ch === '[') braceDepth++;
      else if (ch === '}' || ch === ')' || ch === ']') braceDepth = Math.max(0, braceDepth - 1);
      else if (ch === ';' && braceDepth === 0) {
        end++;
        break;
      }

      end++;
    }

    s = s.slice(0, idx) + s.slice(end);
  }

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

  // 4. Strip generic type parameters on functions/classes and generic call arguments
  s = s.replace(/\b(function\s+[A-Za-z0-9_$]+|class\s+[A-Za-z0-9_$]+)\s*<[^<>()=;{}]+>/g, '$1');
  s = s.replace(/([A-Za-z0-9_$]+)\s*<[A-Za-z0-9_$.,\s|&[\]]+>\s*(?=\()/g, '$1');
  s = s.replace(/<([A-Za-z0-9_$]+(?:\s+extends\s+[^>,]+)?(?:\s*,\s*[A-Za-z0-9_$]+(?:\s+extends\s+[^>,]+)?)*,?)>\s*(?=\()/g, '');

  // 5. Remove type annotations on variables (balanced {} / <> / [] so inline object/generic types strip cleanly)
  s = s.replace(
    /\b(let|const|var)\s+([A-Za-z0-9_$]+)\s*:\s*(?:[A-Za-z0-9_$]+<[^>\n]*(?:\{[^}]*\}[^>\n]*)*>(?:\[\])*|\{[^}]*\}(?:\[\])*|\[[^\]]*\](?:\[\])*|[A-Za-z0-9_$<>[\]|&.,\s()"']+?)(?=\s*(?:=|;|\n|$))/g,
    '$1 $2'
  );

  // 6. Remove return type annotations on functions
  s = s.replace(/(\bfunction\b[^{()]*\([^)]*\)|\((?!\{)[^)]*\))\s*:\s*(?:\{[^}]*\}|[A-Za-z0-9_$<>[\]|&.,\s]+?)(?=\s*(?:\{|=>))/g, '$1');

  // 7. Remove parameter type annotations (and optional `?` / rest `...`) in functions
  s = s.replace(/(\bfunction\b[^(]*\([^)]*\)|\((?!\{)[^)]*\))(?=\s*(?:\{|=>))/g, (fnSig) => {
    return fnSig.replace(/(\.\.\.)?([a-zA-Z0-9_$]+)\??\s*:\s*(?:\{[^}]*\}|\[[^\]]*\]|[^,)=[\]{}]+)(?:\[\])*/g, '$1$2');
  });

  // 8. Remove 'as Type' type assertions (including chained `as unknown as T`)
  for (let pass = 0; pass < 2; pass++) {
    s = s.replace(/\bas\s+(?:const\b|\{[^}]*\}|[A-Za-z0-9_$<>[\]|&.]+)(?!\s*:)/g, '');
  }

  // 9. Remove access/readonly modifiers on class members and non-null assertions (!. / ![)
  s = s.replace(/\b(?:readonly|public|private|protected|override)\s+/g, '');
  s = s.replace(/([A-Za-z0-9_$)\]])!(?=\s*[.[\]])/g, '$1');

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
    .replace(/\[([^\]]*)\]/g, (_m, inner) => `[${inner.replace(/'([^']*)'/g, '"$1"')}]`)
    .replace(/([,{]\s*)([a-zA-Z_$][a-zA-Z0-9_$]*)\s*:/g, '$1"$2":')
    .replace(/"\s*:\s*/g, '": ')
    .replace(/\{\s*/g, '{ ')
    .replace(/\s*\}/g, ' }')
    .replace(/\[\s+/g, '[')
    .replace(/\s+\]/g, ']')
    .replace(/,\s*/g, ', ')
    .trim();
}
