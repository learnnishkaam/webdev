import { describe, it, expect } from 'vitest';
import { formatCode } from '../src/lib/formatter';
import { getNextUnsolvedLessonInLevel } from '../src/lib/curriculum';

describe('Editor & Studio Polish', () => {
  describe('formatCode', () => {
    it('formats nested HTML tags with 2-space indentation', () => {
      const input = '<div><h1>Hello</h1><p>World</p></div>';
      const formatted = formatCode(input, 'html');

      expect(formatted).toBe('<div>\n  <h1>Hello</h1>\n  <p>World</p>\n</div>\n');
    });

    it('formats CSS rules and declarations cleanly', () => {
      const input = '.card{color:red;padding:8px;}';
      const formatted = formatCode(input, 'css');

      expect(formatted).toBe('.card {\n  color:red;\n  padding:8px;\n}\n');
    });

    it('formats JS blocks with proper indentation', () => {
      const input = 'function greet() {\nconst x = 1;\nreturn x;\n}';
      const formatted = formatCode(input, 'js');

      expect(formatted).toBe('function greet() {\n  const x = 1;\n  return x;\n}\n');
    });

    it('returns empty or whitespace-only input unchanged', () => {
      expect(formatCode('', 'html')).toBe('');
      expect(formatCode('   ', 'css')).toBe('   ');
    });
  });

  describe('Editor Font Size Clamping', () => {
    function clampFontSize(size: number): number {
      return Math.min(20, Math.max(12, size));
    }

    it('clamps font size between 12 and 20', () => {
      expect(clampFontSize(10)).toBe(12);
      expect(clampFontSize(15)).toBe(15);
      expect(clampFontSize(24)).toBe(20);
    });
  });

  describe('Playground Expand Layout & Console Signature Guard', () => {
    function getPlaygroundColumnClasses(focusMode: boolean) {
      return {
        sidebar: focusMode ? null : 'md:col-span-3',
        editor: focusMode ? 'md:col-span-8' : 'md:col-span-5',
        preview: 'md:col-span-4'
      };
    }

    it('expands only the code editor into the scratchpad space without resizing preview', () => {
      const normal = getPlaygroundColumnClasses(false);
      expect(normal.sidebar).toBe('md:col-span-3');
      expect(normal.editor).toBe('md:col-span-5');
      expect(normal.preview).toBe('md:col-span-4');

      const expanded = getPlaygroundColumnClasses(true);
      expect(expanded.sidebar).toBeNull();
      expect(expanded.editor).toBe('md:col-span-8');
      expect(expanded.preview).toBe('md:col-span-4');
    });

    it('skips redundant recompile and preserves console entries when signature is unchanged', () => {
      let lastSignature = '';
      let consoleEntries = ['Hello Playground'];

      function maybeCompile(html: string, css: string, js: string, refreshKey: number) {
        const sig = `${html}\0${css}\0${js}\0${refreshKey}`;

        if (sig === lastSignature) return false;

        lastSignature = sig;
        consoleEntries = [];

        return true;
      }

      expect(maybeCompile('<p>Hi</p>', '', 'console.log(1)', 0)).toBe(true);
      consoleEntries = ['1'];

      // Duplicate effect run with same inputs should not wipe consoleEntries
      expect(maybeCompile('<p>Hi</p>', '', 'console.log(1)', 0)).toBe(false);
      expect(consoleEntries).toEqual(['1']);

      // Explicit Run increments refreshKey -> recompiles
      expect(maybeCompile('<p>Hi</p>', '', 'console.log(1)', 1)).toBe(true);
    });
  });

  describe('Level Next Unsolved Lesson Navigation', () => {
    it('skips already-completed lessons and jumps to the next unsolved lesson in the level', async () => {
      const first = await getNextUnsolvedLessonInLevel('level_1_html_craftsperson', () => false);
      expect(first?.lessonId).toBe('basic_structure_of_an_html');

      const next = await getNextUnsolvedLessonInLevel(
        'level_1_html_craftsperson',
        (id) => id === 'basic_structure_of_an_html'
      );

      expect(next).not.toBeNull();
      expect(next?.lessonId).not.toBe('basic_structure_of_an_html');
    });
  });
});
