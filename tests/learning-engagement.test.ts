import { describe, it, expect, beforeEach } from 'vitest';
import {
  markCompleted,
  isCompleted,
  saveDraft,
  getDraft,
  exportProgress,
  importProgress,
  resetAllProgress
} from '../src/lib/storage';

describe('Learning & Engagement Features', () => {
  beforeEach(() => {
    resetAllProgress();
  });

  describe('Progress Export & Import (JSON)', () => {
    it('exports and restores completed lessons and drafts', () => {
      markCompleted('lesson-1');
      saveDraft('track-html', 'lesson-1', { html: '<h1>Hi</h1>' });

      const json = exportProgress();
      resetAllProgress();

      expect(isCompleted('lesson-1')).toBe(false);
      expect(getDraft('track-html', 'lesson-1')).toBeNull();

      const ok = importProgress(json);

      expect(ok).toBe(true);
      expect(isCompleted('lesson-1')).toBe(true);
      expect(getDraft('track-html', 'lesson-1')).toEqual({ html: '<h1>Hi</h1>' });
    });

    it('rejects invalid JSON without throwing', () => {
      expect(importProgress('{not-valid-json')).toBe(false);
      expect(importProgress('null')).toBe(false);
    });
  });

  describe('Interactive Console Message Normalization', () => {
    function normalizeConsoleLevel(level: string | undefined): 'log' | 'warn' | 'error' | 'info' {
      return level === 'warn' || level === 'error' || level === 'info' ? level : 'log';
    }

    it('normalizes valid and unknown console levels', () => {
      expect(normalizeConsoleLevel('error')).toBe('error');
      expect(normalizeConsoleLevel('warn')).toBe('warn');
      expect(normalizeConsoleLevel('info')).toBe('info');
      expect(normalizeConsoleLevel('debug')).toBe('log');
      expect(normalizeConsoleLevel(undefined)).toBe('log');
    });
  });

  describe('Lesson Search Filtering', () => {
    const items = [
      { title: 'Flexbox Alignment', track: 'CSS Layout', level: 'Level 2', searchText: 'flexbox alignment css layout level 2' },
      { title: 'Grid Template Areas', track: 'CSS Layout', level: 'Level 2', searchText: 'grid template areas css layout level 2' },
      { title: 'Array Map & Filter', track: 'JavaScript Basics', level: 'Level 3', searchText: 'array map & filter javascript basics level 3' }
    ];

    function filterLessons(query: string) {
      const q = query.trim().toLowerCase();

      if (!q) return items;

      const terms = q.split(/\s+/);

      return items.filter((item) => terms.every((t) => item.searchText.includes(t)));
    }

    it('matches multi-term queries across lesson, track, and level', () => {
      expect(filterLessons('css grid')).toHaveLength(1);
      expect(filterLessons('css grid')[0].title).toBe('Grid Template Areas');
      expect(filterLessons('level 2')).toHaveLength(2);
      expect(filterLessons('nonexistent')).toHaveLength(0);
    });
  });

  describe('Progressive Hints Reveal', () => {
    function revealNext(current: number, total: number): number {
      return Math.min(total, current + 1);
    }

    it('increments revealed count up to total hints', () => {
      expect(revealNext(1, 3)).toBe(2);
      expect(revealNext(2, 3)).toBe(3);
      expect(revealNext(3, 3)).toBe(3);
    });
  });
});
