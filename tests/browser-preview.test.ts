import { describe, it, expect } from 'vitest';

export function extractDocumentTitle(html: string): string {
  if (!html || !html.trim()) return '';
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);

  return match ? match[1].trim() : '';
}

export interface BrowserAddressInfo {
  url: string;
  hasTitle: boolean;
}

export function formatBrowserAddressBar(documentTitle: string): BrowserAddressInfo {
  if (documentTitle) {
    return {
      url: `http://localhost:3000/${documentTitle}`,
      hasTitle: true
    };
  }

  return {
    url: 'http://localhost:3000/',
    hasTitle: false
  };
}

describe('BrowserPreview Document Title & Tab Logic', () => {
  it('extracts title correctly from clean HTML documents', () => {
    const html = '<html><head><title>My First Web Page</title></head><body><h1>Hello</h1></body></html>';
    expect(extractDocumentTitle(html)).toBe('My First Web Page');
  });

  it('trims excess whitespace and newlines from title tag', () => {
    const html = '<title>\n   WebDev Playground \n</title>';
    expect(extractDocumentTitle(html)).toBe('WebDev Playground');
  });

  it('returns empty string when no title tag exists in markup', () => {
    const html = '<div class="card"><h1>No Title Here</h1></div>';
    expect(extractDocumentTitle(html)).toBe('');
  });

  it('returns empty string when html input is empty, null-like, or only whitespace', () => {
    expect(extractDocumentTitle('')).toBe('');
    expect(extractDocumentTitle('   \n  ')).toBe('');
  });

  it('returns empty string for JavaScript-only code without HTML', () => {
    const jsOnly = 'console.log("Hello JavaScript!"); const x = 42;';
    expect(extractDocumentTitle(jsOnly)).toBe('');
  });

  it('formats address bar without appending any task title when title is empty', () => {
    const withoutTitle = formatBrowserAddressBar('');
    expect(withoutTitle.url).toBe('http://localhost:3000/');
    expect(withoutTitle.hasTitle).toBe(false);

    const withTitle = formatBrowserAddressBar('Modern Flexbox');
    expect(withTitle.url).toBe('http://localhost:3000/Modern Flexbox');
    expect(withTitle.hasTitle).toBe(true);
  });
});
