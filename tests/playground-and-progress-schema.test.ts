import { describe, it, expect, beforeEach } from 'vitest';
import {
  PROGRESS_SCHEMA_ID,
  PROGRESS_SCHEMA_VERSION,
  markCompleted,
  isCompleted,
  getCompletedIds,
  createPlaygroundProject,
  savePlaygroundProject,
  getPlaygroundProjects,
  deletePlaygroundProject,
  exportProgress,
  importProgress,
  resetAllProgress
} from '../src/lib/storage';

describe('Playground & Standardized Progress Schema', () => {
  beforeEach(() => {
    resetAllProgress();

    for (const p of getPlaygroundProjects()) {
      deletePlaygroundProject(p.id);
    }
  });

  it('exports standardized v3 schema including playground projects', () => {
    markCompleted('html-1');
    const proj = createPlaygroundProject('Demo Card');

    const exported = JSON.parse(exportProgress());

    expect(exported.schema).toBe(PROGRESS_SCHEMA_ID);
    expect(exported.version).toBe(PROGRESS_SCHEMA_VERSION);
    expect(exported.completed).toContain('html-1');
    expect(exported.playgroundProjects).toHaveLength(1);
    expect(exported.playgroundProjects[0].id).toBe(proj.id);
  });

  it('merges backups without losing existing or removed-lesson IDs', () => {
    markCompleted('legacy-lesson-removed-in-v2');
    createPlaygroundProject('Local Project');

    const legacyBackup = JSON.stringify({
      version: 1,
      completed: ['new-lesson-added-in-v2', 123, ''],
      drafts: { 'track:new-lesson': { html: '<p>Draft</p>' } }
    });

    const ok = importProgress(legacyBackup);

    expect(ok).toBe(true);
    expect(isCompleted('legacy-lesson-removed-in-v2')).toBe(true);
    expect(isCompleted('new-lesson-added-in-v2')).toBe(true);
    expect(getCompletedIds()).toEqual(['legacy-lesson-removed-in-v2', 'new-lesson-added-in-v2']);
    expect(getPlaygroundProjects()).toHaveLength(1);
  });

  it('supports create, update, and delete for playground projects', () => {
    const p1 = createPlaygroundProject('First');
    savePlaygroundProject({ ...p1, html: '<h1>Updated</h1>' });

    const list = getPlaygroundProjects();

    expect(list).toHaveLength(1);
    expect(list[0].html).toBe('<h1>Updated</h1>');

    deletePlaygroundProject(p1.id);
    expect(getPlaygroundProjects()).toHaveLength(0);
  });

  it('preserves playground projects when resetting curriculum progress', () => {
    markCompleted('html-1');
    const saved = createPlaygroundProject('Keep Me');

    resetAllProgress();

    expect(isCompleted('html-1')).toBe(false);
    expect(getPlaygroundProjects().map((p) => p.id)).toEqual([saved.id]);
  });
});
