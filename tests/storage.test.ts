import { describe, it, expect, beforeEach } from 'vitest';
import {
  markCompleted,
  isCompleted,
  markAssisted,
  isAssisted,
  getCompletedCount,
  saveDraft,
  getDraft,
  saveProjectCode,
  getProjectCode,
  setCurrentLesson,
  getCurrentLesson,
  exportProgress,
  importProgress,
  resetAllProgress
} from '../src/lib/storage';

describe('Local Progress Storage Engine', () => {
  beforeEach(() => {
    localStorage.clear();
    resetAllProgress();
  });

  it('marks lessons as completed and tracks completed count', () => {
    expect(isCompleted('lesson_1')).toBe(false);
    expect(getCompletedCount()).toBe(0);

    markCompleted('lesson_1');
    expect(isCompleted('lesson_1')).toBe(true);
    expect(getCompletedCount()).toBe(1);

    markCompleted('lesson_2');
    expect(getCompletedCount()).toBe(2);
  });

  it('marks lessons as assisted when solution is viewed', () => {
    expect(isAssisted('lesson_1')).toBe(false);

    markAssisted('lesson_1');
    expect(isAssisted('lesson_1')).toBe(true);
  });

  it('saves and retrieves student code drafts per lesson', () => {
    const draftCode = { html: '<h1>Draft</h1>', css: 'h1 { color: red; }' };
    saveDraft('track_html', 'lesson_1', draftCode);

    const saved = getDraft('track_html', 'lesson_1');
    expect(saved).toEqual(draftCode);

    const empty = getDraft('track_html', 'non_existent');
    expect(empty).toBeNull();
  });

  it('saves and carries forward cumulative code across multi-lesson projects', () => {
    const step1Code = { html: '<h1>Recipe Page</h1>', css: '', js: '' };
    saveProjectCode('html_fundamentals:recipe_page', step1Code);

    const fetched = getProjectCode('html_fundamentals:recipe_page');
    expect(fetched).toEqual(step1Code);

    const step2Code = { html: '<h1>Recipe Page</h1>\n<p>Description</p>', css: '', js: '' };
    saveProjectCode('html_fundamentals:recipe_page', step2Code);

    expect(getProjectCode('html_fundamentals:recipe_page')).toEqual(step2Code);
  });

  it('saves and restores active lesson coordinates', () => {
    setCurrentLesson('level_1', 'track_1', 'lesson_5');
    const current = getCurrentLesson();
    expect(current).toEqual({
      levelId: 'level_1',
      trackId: 'track_1',
      lessonId: 'lesson_5',
    });
  });

  it('exports and imports student progress cleanly for offline backups', () => {
    markCompleted('lesson_1');
    markCompleted('lesson_2');
    markAssisted('lesson_2');
    saveDraft('t1', 'l1', { html: '<code>hello</code>' });
    saveProjectCode('t1:proj', { html: '<code>pipeline</code>' });

    const exported = exportProgress();
    expect(exported).toBeTypeOf('string');

    // Clear and restore
    resetAllProgress();
    expect(getCompletedCount()).toBe(0);

    const success = importProgress(exported);
    expect(success).toBe(true);
    expect(isCompleted('lesson_1')).toBe(true);
    expect(isCompleted('lesson_2')).toBe(true);
    expect(isAssisted('lesson_2')).toBe(true);
    expect(getDraft('t1', 'l1')).toEqual({ html: '<code>hello</code>' });
    expect(getProjectCode('t1:proj')).toEqual({ html: '<code>pipeline</code>' });
  });
});
