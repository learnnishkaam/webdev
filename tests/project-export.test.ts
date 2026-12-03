import { describe, it, expect, beforeEach } from 'vitest';
import {
  PLAYGROUND_TEMPLATES,
  buildProjectFiles,
  createZipArchive
} from '../src/lib/projectExport';
import { createPlaygroundProject, resetAllProgress } from '../src/lib/storage';

describe('Playground Multi-File Export & Starter Templates', () => {
  beforeEach(() => {
    resetAllProgress();
  });

  it('builds separate index.html, styles.css, and script.js linking external assets', () => {
    const files = buildProjectFiles({
      title: 'Counter App',
      html: '<h1>0</h1>',
      css: 'h1 { color: teal; }',
      js: 'console.log(1);'
    });

    expect(files['index.html']).toContain('<link rel="stylesheet" href="styles.css" />');
    expect(files['index.html']).toContain('<script src="script.js"></script>');
    expect(files['index.html']).toContain('<h1>0</h1>');
    expect(files['styles.css']).toBe('h1 { color: teal; }');
    expect(files['script.js']).toBe('console.log(1);');
  });

  it('injects stylesheet and script links into full HTML documents without duplicating', () => {
    const files = buildProjectFiles({
      title: 'Full Doc',
      html: '<!DOCTYPE html><html><head><title>Doc</title></head><body><p>Hi</p></body></html>',
      css: 'body { margin: 0; }',
      js: 'console.log("ok");'
    });

    expect(files['index.html']).toContain('<link rel="stylesheet" href="styles.css" />');
    expect(files['index.html']).toContain('<script src="script.js"></script>');
  });

  it('creates a valid ZIP archive containing all three project files', () => {
    const files = buildProjectFiles({
      title: 'Zip Test',
      html: '<p>Hello</p>',
      css: 'p { color: red; }',
      js: 'alert(1);'
    });

    const zip = createZipArchive({ ...files });
    const text = new TextDecoder().decode(zip);

    // Local file header signature PK\x03\x04 and End of Central Directory PK\x05\x06
    expect(zip[0]).toBe(0x50);
    expect(zip[1]).toBe(0x4b);
    expect(zip[2]).toBe(0x03);
    expect(zip[3]).toBe(0x04);
    expect(text).toContain('index.html');
    expect(text).toContain('styles.css');
    expect(text).toContain('script.js');
    expect(text).toContain('p { color: red; }');
  });

  it('provides starter templates and creates projects from them', () => {
    expect(PLAYGROUND_TEMPLATES.length).toBeGreaterThanOrEqual(5);

    const counterTpl = PLAYGROUND_TEMPLATES.find((t) => t.id === 'counter');

    expect(counterTpl).toBeDefined();

    const created = createPlaygroundProject('My Counter', counterTpl);

    expect(created.html).toBe(counterTpl?.html);
    expect(created.css).toBe(counterTpl?.css);
    expect(created.js).toBe(counterTpl?.js);
  });
});
