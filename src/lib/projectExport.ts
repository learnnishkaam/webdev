import type { PlaygroundProject } from './storage';

export interface PlaygroundTemplate {
  id: string;
  label: string;
  description: string;
  html: string;
  css: string;
  js: string;
}

export const PLAYGROUND_TEMPLATES: PlaygroundTemplate[] = [
  {
    id: 'blank',
    label: 'Blank',
    description: 'Empty HTML, CSS, and JS files',
    html: '<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n  <title>Playground</title>\n</head>\n<body>\n  \n</body>\n</html>\n',
    css: '',
    js: ''
  },
  {
    id: 'card',
    label: 'Starter Card',
    description: 'Clean centered card layout',
    html: '<main class="card">\n  <h1>Hello Playground</h1>\n  <p>Edit HTML, CSS, and JS to build anything offline.</p>\n</main>\n',
    css: 'body {\n  font-family: system-ui, sans-serif;\n  padding: 2rem;\n  background: #f8fafc;\n}\n\n.card {\n  max-width: 420px;\n  padding: 1.5rem;\n  background: #ffffff;\n  border: 2px solid #e2e8f0;\n  border-radius: 12px;\n}\n',
    js: 'console.log("Playground ready");\n'
  },
  {
    id: 'grid',
    label: 'Flexbox & Grid',
    description: 'Responsive 3-column card grid',
    html: '<section class="grid">\n  <article class="tile">01</article>\n  <article class="tile">02</article>\n  <article class="tile">03</article>\n</section>\n',
    css: '.grid {\n  display: grid;\n  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));\n  gap: 1rem;\n  padding: 1.5rem;\n}\n\n.tile {\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  height: 120px;\n  border: 2px solid #cbd5e1;\n  border-radius: 10px;\n  font: 700 1.25rem monospace;\n}\n',
    js: ''
  },
  {
    id: 'counter',
    label: 'Interactive Counter',
    description: 'Button state & DOM event handling',
    html: '<div class="counter">\n  <button id="dec">-</button>\n  <span id="val">0</span>\n  <button id="inc">+</button>\n</div>\n',
    css: '.counter {\n  display: inline-flex;\n  align-items: center;\n  gap: 1rem;\n  padding: 1rem;\n  font-family: system-ui, sans-serif;\n}\n\nbutton {\n  padding: 0.4rem 0.9rem;\n  font-weight: 700;\n  cursor: pointer;\n}\n',
    js: 'let count = 0;\nconst val = document.getElementById("val");\ndocument.getElementById("inc").addEventListener("click", () => {\n  count++;\n  val.textContent = String(count);\n});\ndocument.getElementById("dec").addEventListener("click", () => {\n  count--;\n  val.textContent = String(count);\n});\n'
  },
  {
    id: 'list',
    label: 'Dynamic DOM List',
    description: 'Render items from an array into the DOM',
    html: '<div class="app">\n  <h2>Tasks</h2>\n  <ul id="list"></ul>\n</div>\n',
    css: '.app {\n  font-family: system-ui, sans-serif;\n  padding: 1.5rem;\n}\n\nli {\n  margin: 0.4rem 0;\n}\n',
    js: 'const items = ["Design layout", "Style components", "Wire events"];\nconst list = document.getElementById("list");\nitems.forEach((text) => {\n  const li = document.createElement("li");\n  li.textContent = text;\n  list.appendChild(li);\n});\n'
  }
];

export interface ProjectFiles {
  'index.html': string;
  'styles.css': string;
  'script.js': string;
}

/**
 * Builds separate index.html, styles.css, and script.js files matching how the learner wrote them,
 * wiring <link rel="stylesheet" href="styles.css"> and <script src="script.js"></script> into index.html.
 */
export function buildProjectFiles(project: Pick<PlaygroundProject, 'title' | 'html' | 'css' | 'js'>): ProjectFiles {
  const rawHtml = project.html || '';
  const hasFullDoc = /<!doctype|<html/i.test(rawHtml);
  const styleLink = '<link rel="stylesheet" href="styles.css" />';
  const scriptTag = '<script src="script.js"></script>';

  let indexHtml: string;

  if (hasFullDoc) {
    indexHtml = rawHtml;

    if (project.css.trim() && !indexHtml.includes('styles.css')) {
      indexHtml = indexHtml.includes('</head>')
        ? indexHtml.replace('</head>', `  ${styleLink}\n</head>`)
        : `${styleLink}\n${indexHtml}`;
    }

    if (project.js.trim() && !indexHtml.includes('script.js')) {
      indexHtml = indexHtml.includes('</body>')
        ? indexHtml.replace('</body>', `  ${scriptTag}\n</body>`)
        : `${indexHtml}\n${scriptTag}`;
    }
  } else {
    indexHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${project.title || 'Playground Project'}</title>
  ${styleLink}
</head>
<body>
${rawHtml}
  ${scriptTag}
</body>
</html>
`;
  }

  return {
    'index.html': indexHtml,
    'styles.css': project.css || '',
    'script.js': project.js || ''
  };
}

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;

  for (let i = 0; i < bytes.length; i++) {
    crc ^= bytes[i];

    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }

  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * Creates an uncompressed (STORE) ZIP archive Uint8Array from a map of filename -> UTF-8 contents.
 */
export function createZipArchive(files: Record<string, string>): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const [name, content] of Object.entries(files)) {
    const nameBytes = encoder.encode(name);
    const dataBytes = encoder.encode(content);
    const crc = crc32(dataBytes);

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true);
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, dataBytes);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
  }

  const centralSize = centralParts.reduce((acc, part) => acc + part.length, 0);
  const endRecord = new Uint8Array(22);
  const ev = new DataView(endRecord.buffer);
  const entryCount = Object.keys(files).length;
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entryCount, true);
  ev.setUint16(10, entryCount, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalSize = offset + centralSize + endRecord.length;
  const archive = new Uint8Array(totalSize);
  let pos = 0;

  for (const part of localParts) {
    archive.set(part, pos);
    pos += part.length;
  }

  for (const part of centralParts) {
    archive.set(part, pos);
    pos += part.length;
  }

  archive.set(endRecord, pos);

  return archive;
}
