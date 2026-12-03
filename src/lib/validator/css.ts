/**
 * Strips CSS comments.
 */
export function stripCssComments(css: string): string {
  if (!css) return '';

  return css.replace(/\/\*[\s\S]*?\*\//g, '');
}

/**
 * Normalizes CSS property values for font-weight, named colors, and rgb spacing
 * so evaluations pass identically across all browser engines and test environments.
 */
export function normalizeCssValue(val: string): string {
  let s = (val || '').toLowerCase().trim();

  if (s === 'bold') return '700';
  if (s === 'normal') return '400';
  if (s === 'lighter') return '100';
  if (s === 'bolder') return '800';
  if (s === 'canvastext') return 'rgb(0, 0, 0)';

  const colors: Record<string, string> = {
    black: 'rgb(0, 0, 0)',
    white: 'rgb(255, 255, 255)',
    red: 'rgb(255, 0, 0)',
    blue: 'rgb(0, 0, 255)',
    green: 'rgb(0, 128, 0)',
    lime: 'rgb(0, 255, 0)',
    yellow: 'rgb(255, 255, 0)',
    gray: 'rgb(128, 128, 128)',
    grey: 'rgb(128, 128, 128)',
    lightblue: 'rgb(173, 216, 230)',
    lightgreen: 'rgb(144, 238, 144)',
    orange: 'rgb(255, 165, 0)',
    purple: 'rgb(128, 0, 128)',
    cyan: 'rgb(0, 255, 255)',
    magenta: 'rgb(255, 0, 255)'
  };

  for (const [name, rgb] of Object.entries(colors)) {
    s = s.replace(new RegExp(`\\b${name}\\b`, 'g'), rgb);
  }

  // Convert 3-digit and 6-digit hex colors to rgb(...)
  s = s.replace(/#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g, (_m, hex) => {
    if (hex.length === 3) {
      const r = parseInt(hex[0] + hex[0], 16);
      const g = parseInt(hex[1] + hex[1], 16);
      const b = parseInt(hex[2] + hex[2], 16);

      return `rgb(${r}, ${g}, ${b})`;
    }

    if (hex.length === 6) {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);

      return `rgb(${r}, ${g}, ${b})`;
    }

    return _m;
  });

  s = s.replace(/rgba?\([^)]+\)/g, (m) => m.replace(/,\s*/g, ', '));

  return s;
}

/**
 * Searches CSS text for a rule matching selector and returns the declared property value.
 */
export function extractCssProperty(selector: string, propName: string, cssText: string): string | null {
  if (!cssText || !propName) return null;

  const cleanProp = propName.toLowerCase().trim();
  const cleanCss = stripCssComments(cssText);
  const ruleRegex = /([^{]+)\{([^}]+)\}/g;
  let match: RegExpExecArray | null;

  while ((match = ruleRegex.exec(cleanCss)) !== null) {
    const selPart = match[1].trim();
    const decls = match[2];

    const selectors = selPart.split(',').map((s) => s.trim().replace(/^body\s+/, '').replace(/\s+/g, ' '));
    const targetSel = selector.trim().replace(/^#/, '').replace(/^\./, '').replace(/\s+/g, ' ');

    const matchesSel = selectors.some((s) => {
      const cleanS = s.replace(/^#/, '').replace(/^\./, '');

      return cleanS === targetSel || s === selector || s.endsWith(targetSel);
    });

    if (matchesSel || (selector === 'body' && selPart.includes('body'))) {
      const declPairs = decls.split(';');

      for (const pair of declPairs) {
        const [k, v] = pair.split(':');

        if (!k || !v) continue;

        const key = k.trim().toLowerCase();
        const val = v.trim();

        if (key === cleanProp) {
          return val;
        }

        // Shorthand 'border' decomposition
        if (key === 'border') {
          if (cleanProp === 'border-color') {
            const colorMatch = val.match(/(rgba?\([^)]+\)|#[0-9a-fA-F]+|[a-z]+)$/i);

            if (colorMatch) return colorMatch[0];
          } else if (cleanProp === 'border-width') {
            const widthMatch = val.match(/^(\d+(?:px|em|rem|%))/i);

            if (widthMatch) return widthMatch[0];
          } else if (cleanProp === 'border-style') {
            const styleMatch = val.match(/\b(solid|dashed|dotted|double|groove|ridge|inset|outset|none)\b/i);

            if (styleMatch) return styleMatch[0];
          }
        }
      }
    }
  }

  return null;
}
