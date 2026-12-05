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

  if (s === 'flow-end') return 'flex-end';

  if (s === 'flow-start') return 'flex-start';

  const colors = {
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
    magenta: 'rgb(255, 0, 255)',
    seagreen: 'rgb(46, 139, 87)',
    coral: 'rgb(255, 127, 80)',
    tomato: 'rgb(255, 99, 71)',
    dodgerblue: 'rgb(30, 144, 255)',
    gold: 'rgb(255, 215, 0)',
    orangered: 'rgb(255, 69, 0)',
    steelblue: 'rgb(70, 130, 180)',
    crimson: 'rgb(220, 20, 60)',
    teal: 'rgb(0, 128, 128)',
    navy: 'rgb(0, 0, 128)',
    maroon: 'rgb(128, 0, 0)',
    olive: 'rgb(128, 128, 0)',
    silver: 'rgb(192, 192, 192)',
    pink: 'rgb(255, 192, 203)',
    skyblue: 'rgb(135, 206, 235)',
    whitesmoke: 'rgb(245, 245, 245)'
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
  // Normalize trailing .0 decimals (e.g. brightness(2.0) -> brightness(2))
  s = s.replace(/(\d+)\.0+(?=\D|$)/g, '$1');

  // Normalize percentage filter arguments to decimal (grayscale(100%) -> grayscale(1), sepia(70%) -> sepia(0.7))
  s = s.replace(/\b(grayscale|sepia|invert|opacity|brightness|contrast|saturate)\((\d+(?:\.\d+)?)%\)/g, (_m, fn, num) => {
    const val = Number((parseFloat(num) / 100).toFixed(4));

    return `${fn}(${val})`;
  });

  // Normalize transform-origin keywords
  if (s === 'top left' || s === 'left top') return '0px 0px';

  if (s === 'center' || s === 'center center') return '50% 50%';

  // Normalize linear-gradient computed wrapper
  const gradMatch = s.match(/linear-gradient\([^)]+\)/);

  if (gradMatch && s.includes('repeat scroll')) {
    return gradMatch[0].replace(/\bto bottom,\s*/g, '');
  }

  if (s.startsWith('linear-gradient(')) {
    return s.replace(/\bto bottom,\s*/g, '');
  }

  // Strip local origin from url(...) so url("http://localhost/assets/...") matches url("/assets/...")
  s = s.replace(/url\(\s*(['"]?)https?:\/\/[^/)]+(\/[^)]+)\1\s*\)/g, 'url("$2")');

  // Normalize computed background shorthand suffix ("rgb(...) none repeat scroll 0% 0% / auto padding-box border-box")
  s = s.replace(/\s+none repeat scroll 0% 0% \/ auto padding-box border-box$/, '');

  return s;
}

/**
 * Resolves CSS custom properties (var(--name)) from declared rules in cssText.
 */
export function resolveCssVars(val: string, cssText: string): string {
  if (!val || !val.includes('var(') || !cssText) return val;

  const vars: Record<string, string> = {};
  const cleanCss = stripCssComments(cssText);
  const varRegex = /(--[a-zA-Z0-9_-]+)\s*:\s*([^;{}]+)/g;
  let m: RegExpExecArray | null;

  while ((m = varRegex.exec(cleanCss)) !== null) {
    vars[m[1].trim()] = m[2].trim();
  }

  let out = val;

  for (let pass = 0; pass < 3; pass++) {
    out = out.replace(/var\(\s*(--[a-zA-Z0-9_-]+)(?:\s*,\s*([^)]+))?\s*\)/g, (_all, name, fallback) => {
      return vars[name] ?? fallback?.trim() ?? _all;
    });
  }

  return out;
}

/**
 * Converts simple 2D CSS transform functions into a computed matrix(...) string.
 */
export function transformToMatrix(val: string): string | null {
  const s = (val || '').trim();

  if (!s || s === 'none' || s.startsWith('matrix(')) return null;

  const fnRegex = /(translate|translateX|translateY|scale|scaleX|scaleY|rotate|skew|skewX|skewY)\(([^)]+)\)/gi;
  let match: RegExpExecArray | null;
  let a = 1, b = 0, c = 0, d = 1, tx = 0, ty = 0;
  let matchedAny = false;

  const mul = (a2: number, b2: number, c2: number, d2: number, tx2: number, ty2: number) => {
    const na = a * a2 + c * b2;
    const nb = b * a2 + d * b2;
    const nc = a * c2 + c * d2;
    const nd = b * c2 + d * d2;
    const ntx = a * tx2 + c * ty2 + tx;
    const nty = b * tx2 + d * ty2 + ty;
    a = na; b = nb; c = nc; d = nd; tx = ntx; ty = nty;
  };

  const toRad = (raw: string) => {
    const v = parseFloat(raw);

    if (raw.endsWith('rad')) return v;

    if (raw.endsWith('turn')) return v * Math.PI * 2;

    return (v * Math.PI) / 180;
  };

  while ((match = fnRegex.exec(s)) !== null) {
    matchedAny = true;
    const fn = match[1].toLowerCase();
    const args = match[2].split(',').map((x) => x.trim());

    if (fn === 'translate') {
      mul(1, 0, 0, 1, parseFloat(args[0]) || 0, parseFloat(args[1] || '0') || 0);
    } else if (fn === 'translatex') {
      mul(1, 0, 0, 1, parseFloat(args[0]) || 0, 0);
    } else if (fn === 'translatey') {
      mul(1, 0, 0, 1, 0, parseFloat(args[0]) || 0);
    } else if (fn === 'scale') {
      const sx = parseFloat(args[0]) || 1;
      const sy = args[1] !== undefined ? parseFloat(args[1]) || 1 : sx;
      mul(sx, 0, 0, sy, 0, 0);
    } else if (fn === 'scalex') {
      mul(parseFloat(args[0]) || 1, 0, 0, 1, 0, 0);
    } else if (fn === 'scaley') {
      mul(1, 0, 0, parseFloat(args[0]) || 1, 0, 0);
    } else if (fn === 'rotate') {
      const r = toRad(args[0]);
      mul(Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0);
    } else if (fn === 'skew') {
      const ax = Math.tan(toRad(args[0]));
      const ay = args[1] !== undefined ? Math.tan(toRad(args[1])) : 0;
      mul(1, ay, ax, 1, 0, 0);
    } else if (fn === 'skewx') {
      mul(1, 0, Math.tan(toRad(args[0])), 1, 0, 0);
    } else if (fn === 'skewy') {
      mul(1, Math.tan(toRad(args[0])), 0, 1, 0, 0);
    }
  }

  if (!matchedAny) return null;

  const fmt = (n: number) => Number(n.toFixed(6));

  return `matrix(${fmt(a)}, ${fmt(b)}, ${fmt(c)}, ${fmt(d)}, ${fmt(tx)}, ${fmt(ty)})`;
}

/**
 * Normalizes box-shadow so color-first and color-last forms match.
 */
export function normalizeBoxShadow(val: string): string {
  // Split at top-level commas (outside rgb()/rgba() parens) so multi-shadow values normalize uniformly
  const parts: string[] = [];
  let cur = '';
  let depth = 0;

  for (const ch of val || '') {
    if (ch === '(') depth++;
    else if (ch === ')') depth = Math.max(0, depth - 1);

    if (ch === ',' && depth === 0) {
      parts.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }

  if (cur.trim()) parts.push(cur.trim());

  const normSingle = (raw: string): string => {
    const s = normalizeCssValue(raw);
    const colorRe = /(rgba?\([^)]+\))/;
    const cm = s.match(colorRe);

    if (!cm) return s;

    const color = cm[1];

    const rest = s
      .replace(colorRe, '')
      .replace(/\s+/g, ' ')
      .trim()
      .split(' ')
      .filter(Boolean)
      .map((tok) => (tok === '0' ? '0px' : tok));

    if (rest.length === 3) rest.push('0px');

    return `${color} ${rest.join(' ')}`;
  };

  return parts.map(normSingle).join(', ');
}

/**
 * Searches CSS text for a rule matching selector and returns the declared property value.
 * Supports optional `:hover`/`:focus`/`:active` pseudo-state and `viewportWidth` for `@media` rules.
 */
export function extractCssProperty(
  selector: string,
  propName: string,
  cssText: string,
  pseudoState?: string,
  viewportWidth?: number | null
): string | null {
  if (!cssText || !propName) return null;

  const cleanProp = propName.toLowerCase().trim();
  let cleanCss = stripCssComments(cssText);

  // If viewportWidth is provided, extract matching @media blocks first
  if (viewportWidth !== undefined && viewportWidth !== null) {
    const mediaRegex = /@media\s*([^{]+)\{([\s\S]*?\})\s*\}/g;
    let mediaMatch: RegExpExecArray | null;
    const matchingMediaCss: string[] = [];

    while ((mediaMatch = mediaRegex.exec(cleanCss)) !== null) {
      const cond = mediaMatch[1];
      const minM = cond.match(/min-width\s*:\s*(\d+)px/i);
      const maxM = cond.match(/max-width\s*:\s*(\d+)px/i);
      const minOk = !minM || viewportWidth >= Number(minM[1]);
      const maxOk = !maxM || viewportWidth <= Number(maxM[1]);

      if (minOk && maxOk) {
        matchingMediaCss.push(mediaMatch[2]);
      }
    }

    if (matchingMediaCss.length > 0) {
      const mediaVal = extractCssProperty(selector, propName, matchingMediaCss.join('\n'), pseudoState, null);

      if (mediaVal) return mediaVal;
    }
  }

  // Strip @media blocks from base CSS pass when evaluating base/pseudo rules
  cleanCss = cleanCss.replace(/@media\s*[^{]+\{[\s\S]*?\}\s*\}/g, '');

  const ruleRegex = /([^{]+)\{([^}]+)\}/g;
  let match: RegExpExecArray | null;
  let lastMatchedVal: string | null = null;

  while ((match = ruleRegex.exec(cleanCss)) !== null) {
    const selPart = match[1].trim();
    const decls = match[2];

    const selectors = selPart.split(',').map((s) => s.trim().replace(/^body\s+/, '').replace(/\s+/g, ' '));
    const targetSel = selector.trim().replace(/^#/, '').replace(/^\./, '').replace(/\s+/g, ' ');

    const matchesSel = selectors.some((s) => {
      if (pseudoState) {
        if (!s.includes(`:${pseudoState}`)) return false;

        const baseS = s.replace(new RegExp(`:${pseudoState}\\b`, 'g'), '').trim();
        const cleanBase = baseS.replace(/^#/, '').replace(/^\./, '');

        return cleanBase === targetSel || baseS === selector || baseS.endsWith(targetSel);
      }

      if (/:(hover|focus|active)\b/.test(s)) return false;

      const cleanS = s.replace(/^#/, '').replace(/^\./, '');

      return cleanS === targetSel || s === selector || s.endsWith(targetSel);
    });

    if (matchesSel || (!pseudoState && selector === 'body' && selPart.includes('body'))) {
      const declPairs = decls.split(';');

      for (const pair of declPairs) {
        const colonIdx = pair.indexOf(':');

        if (colonIdx === -1) continue;

        const key = pair.slice(0, colonIdx).trim().toLowerCase();
        const val = pair.slice(colonIdx + 1).trim();

        if (!key || !val) continue;

        if (key === cleanProp) {
          lastMatchedVal = val;
        }

        // Shorthand 'animation' decomposition
        if (key === 'animation' && cleanProp.startsWith('animation-')) {
          const tokens = val.split(/\s+/);

          if (cleanProp === 'animation-duration') {
            const dur = tokens.find((t) => /^\d*\.?\d+m?s$/i.test(t));

            if (dur) lastMatchedVal = dur;
          } else if (cleanProp === 'animation-timing-function') {
            const timing = tokens.find((t) => /^(ease|ease-in|ease-out|ease-in-out|linear|step-start|step-end)$/i.test(t) || t.startsWith('cubic-bezier'));

            if (timing) lastMatchedVal = timing;
          } else if (cleanProp === 'animation-iteration-count') {
            const iter = tokens.find((t) => t === 'infinite' || /^\d+$/.test(t));

            if (iter) lastMatchedVal = iter;
          } else if (cleanProp === 'animation-name') {
            const name = tokens.find((t) => !/^\d*\.?\d+m?s$/i.test(t) && !/^(ease|ease-in|ease-out|ease-in-out|linear|infinite|alternate|normal|forwards|backwards|both|running|paused|\d+)$/i.test(t));

            if (name) lastMatchedVal = name;
          }
        }

        // Shorthand 'background' decomposition
        if (key === 'background' && (cleanProp === 'background-color' || cleanProp === 'background-image')) {
          if (cleanProp === 'background-image' && val.includes('gradient(')) {
            lastMatchedVal = val;
          }

          if (cleanProp === 'background-color' && !val.includes('gradient(')) {
            lastMatchedVal = val;
          }
        }

        // Shorthand 'border' decomposition
        if (key === 'border') {
          if (cleanProp === 'border-color') {
            const colorMatch = val.match(/(rgba?\([^)]+\)|#[0-9a-fA-F]+|[a-z]+)$/i);

            if (colorMatch) lastMatchedVal = colorMatch[0];
          } else if (cleanProp === 'border-width') {
            const widthMatch = val.match(/^(\d+(?:px|em|rem|%))/i);

            if (widthMatch) lastMatchedVal = widthMatch[0];
          } else if (cleanProp === 'border-style') {
            const styleMatch = val.match(/\b(solid|dashed|dotted|double|groove|ridge|inset|outset|none)\b/i);

            if (styleMatch) lastMatchedVal = styleMatch[0];
          }
        }
      }
    }
  }

  return lastMatchedVal;
}
