/**
 * Lightweight, zero-dependency code formatter for HTML, CSS, and JS/TS.
 */
export function formatCode(code: string, lang: 'html' | 'css' | 'js' | 'ts'): string {
  if (!code || !code.trim()) return code;

  if (lang === 'css') {
    return formatCss(code);
  }

  if (lang === 'js' || lang === 'ts') {
    return formatBraceLanguage(code);
  }

  return formatHtml(code);
}

function formatCss(code: string): string {
  const lines = code
    .replace(/\r\n/g, '\n')
    .replace(/\{\s*/g, ' {\n')
    .replace(/;\s*/g, ';\n')
    .replace(/\s*\}\s*/g, '\n}\n')
    .split('\n');

  let indent = 0;
  const out: string[] = [];

  for (const raw of lines) {
    const line = raw.trim();

    if (!line) continue;

    if (line.startsWith('}')) {
      indent = Math.max(0, indent - 1);
    }

    out.push(`${'  '.repeat(indent)}${line}`);

    if (line.endsWith('{')) {
      indent++;
    }
  }

  return out.join('\n') + '\n';
}

function formatBraceLanguage(code: string): string {
  const lines = code.replace(/\r\n/g, '\n').split('\n');
  let indent = 0;
  const out: string[] = [];

  for (const raw of lines) {
    const line = raw.trim();

    if (!line) {
      if (out.length > 0 && out[out.length - 1] !== '') {
        out.push('');
      }

      continue;
    }

    if (line.startsWith('}') || line.startsWith(']') || line.startsWith(')')) {
      indent = Math.max(0, indent - 1);
    }

    out.push(`${'  '.repeat(indent)}${line}`);

    if (line.endsWith('{') || line.endsWith('[') || line.endsWith('(')) {
      indent++;
    }
  }

  return out.join('\n').trimEnd() + '\n';
}

function formatHtml(code: string): string {
  const tokens = code
    .replace(/\r\n/g, '\n')
    .replace(/>\s*</g, '>\n<')
    .split('\n');

  let indent = 0;
  const out: string[] = [];
  const voidTags = /^<(area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)\b/i;

  for (const raw of tokens) {
    const line = raw.trim();

    if (!line) continue;

    if (line.startsWith('</')) {
      indent = Math.max(0, indent - 1);
    }

    out.push(`${'  '.repeat(indent)}${line}`);

    const isOpeningTag = line.startsWith('<') && !line.startsWith('</') && !line.startsWith('<!') && !line.endsWith('/>');
    const hasInlineClose = /^<([a-zA-Z0-9-]+)[^>]*>.*<\/\1>$/.test(line);

    if (isOpeningTag && !hasInlineClose && !voidTags.test(line)) {
      indent++;
    }
  }

  return out.join('\n') + '\n';
}
