import levelLessonMap from '../data/level_lesson_map.json';

const STORAGE_KEY_COMPLETED = 'webdev_completed_lessons';
const STORAGE_KEY_ASSISTED = 'webdev_assisted_lessons';
const STORAGE_KEY_CURRENT = 'webdev_current_lesson';
const STORAGE_KEY_DRAFTS = 'webdev_drafts';
const STORAGE_KEY_PROJECT_CODE = 'webdev_project_code';

export interface CurrentLessonCoordinates {
  levelId: string;
  trackId: string;
  lessonId: string;
}

let inMemoryCompleted = new Set<string>();
let inMemoryAssisted = new Set<string>();
let inMemoryDrafts: Record<string, Record<string, string>> = {};
let inMemoryProjectCode: Record<string, Record<string, string>> = {};
let inMemoryCurrent: CurrentLessonCoordinates | null = null;

function hasStorage(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

function loadState(): void {
  if (!hasStorage()) return;

  try {
    const comp = localStorage.getItem(STORAGE_KEY_COMPLETED);

    if (comp) inMemoryCompleted = new Set(JSON.parse(comp));

    const assist = localStorage.getItem(STORAGE_KEY_ASSISTED);

    if (assist) inMemoryAssisted = new Set(JSON.parse(assist));

    const drafts = localStorage.getItem(STORAGE_KEY_DRAFTS);

    if (drafts) inMemoryDrafts = JSON.parse(drafts);

    const projCode = localStorage.getItem(STORAGE_KEY_PROJECT_CODE);

    if (projCode) inMemoryProjectCode = JSON.parse(projCode);

    const curr = localStorage.getItem(STORAGE_KEY_CURRENT);

    if (curr) inMemoryCurrent = JSON.parse(curr);
  } catch (e) {
    console.error('Failed to load local storage state:', e);
  }
}

// Initial load
loadState();

export function markCompleted(lessonId: string): void {
  inMemoryCompleted.add(lessonId);

  if (hasStorage()) {
    localStorage.setItem(STORAGE_KEY_COMPLETED, JSON.stringify(Array.from(inMemoryCompleted)));
  }
}

export function isCompleted(lessonId: string): boolean {
  return inMemoryCompleted.has(lessonId);
}

export function getCompletedIds(): string[] {
  return Array.from(inMemoryCompleted);
}

export function getCompletedCount(): number {
  return inMemoryCompleted.size;
}

export interface LevelCompletionProgress {
  completed: number;
  total: number;
  percent: number;
}

export function getLevelCompletion(levelId: string, fallbackTotal = 0): LevelCompletionProgress {
  const entry = Object.entries(levelLessonMap).find(([k]) => k === levelId);
  const ids = entry ? entry[1] : [];
  const total = ids.length || fallbackTotal;

  if (total === 0) {
    return { completed: 0, total: 0, percent: 0 };
  }

  let completed = 0;

  for (const id of ids) {
    if (inMemoryCompleted.has(id)) {
      completed++;
    }
  }

  const percent = Math.min(100, Math.round((completed / total) * 100));

  return { completed, total, percent };
}

export function markAssisted(lessonId: string): void {
  inMemoryAssisted.add(lessonId);

  if (hasStorage()) {
    localStorage.setItem(STORAGE_KEY_ASSISTED, JSON.stringify(Array.from(inMemoryAssisted)));
  }
}

export function isAssisted(lessonId: string): boolean {
  return inMemoryAssisted.has(lessonId);
}

export function saveDraft(trackId: string, lessonId: string, code: Record<string, string>): void {
  const key = `${trackId}:${lessonId}`;
  inMemoryDrafts[key] = code;

  if (hasStorage()) {
    localStorage.setItem(STORAGE_KEY_DRAFTS, JSON.stringify(inMemoryDrafts));
  }
}

export function getDraft(trackId: string, lessonId: string): Record<string, string> | null {
  const key = `${trackId}:${lessonId}`;

  return inMemoryDrafts[key] || null;
}

export function saveProjectCode(projectId: string, code: Record<string, string>): void {
  inMemoryProjectCode[projectId] = code;

  if (hasStorage()) {
    localStorage.setItem(STORAGE_KEY_PROJECT_CODE, JSON.stringify(inMemoryProjectCode));
  }
}

export function getProjectCode(projectId: string): Record<string, string> | null {
  return inMemoryProjectCode[projectId] || null;
}

export function setCurrentLesson(levelId: string, trackId: string, lessonId: string): void {
  inMemoryCurrent = { levelId, trackId, lessonId };

  if (hasStorage()) {
    localStorage.setItem(STORAGE_KEY_CURRENT, JSON.stringify(inMemoryCurrent));
  }
}

export function getCurrentLesson(): CurrentLessonCoordinates | null {
  return inMemoryCurrent;
}

export function exportProgress(): string {
  return JSON.stringify({
    version: 2,
    exportedAt: new Date().toISOString(),
    completed: Array.from(inMemoryCompleted),
    assisted: Array.from(inMemoryAssisted),
    drafts: inMemoryDrafts,
    projectCode: inMemoryProjectCode,
    current: inMemoryCurrent,
  }, null, 2);
}

export function importProgress(jsonString: string): boolean {
  try {
    const data = JSON.parse(jsonString);

    if (!data || !(data instanceof Object)) return false;

    if (Array.isArray(data.completed)) {
      inMemoryCompleted = new Set(data.completed);

      if (hasStorage()) {
        localStorage.setItem(STORAGE_KEY_COMPLETED, JSON.stringify(Array.from(inMemoryCompleted)));
      }
    }

    if (Array.isArray(data.assisted)) {
      inMemoryAssisted = new Set(data.assisted);

      if (hasStorage()) {
        localStorage.setItem(STORAGE_KEY_ASSISTED, JSON.stringify(Array.from(inMemoryAssisted)));
      }
    }

    if (data.drafts && data.drafts instanceof Object && !Array.isArray(data.drafts)) {
      inMemoryDrafts = data.drafts;

      if (hasStorage()) {
        localStorage.setItem(STORAGE_KEY_DRAFTS, JSON.stringify(inMemoryDrafts));
      }
    }

    if (data.projectCode && data.projectCode instanceof Object && !Array.isArray(data.projectCode)) {
      inMemoryProjectCode = data.projectCode;

      if (hasStorage()) {
        localStorage.setItem(STORAGE_KEY_PROJECT_CODE, JSON.stringify(inMemoryProjectCode));
      }
    }

    if (data.current && data.current instanceof Object && !Array.isArray(data.current)) {
      inMemoryCurrent = data.current;

      if (hasStorage()) {
        localStorage.setItem(STORAGE_KEY_CURRENT, JSON.stringify(inMemoryCurrent));
      }
    }

    return true;
  } catch (e) {
    console.error('Failed to import progress:', e);

    return false;
  }
}

export function resetAllProgress(): void {
  inMemoryCompleted = new Set<string>();
  inMemoryAssisted = new Set<string>();
  inMemoryDrafts = {};
  inMemoryProjectCode = {};
  inMemoryCurrent = null;

  if (hasStorage()) {
    localStorage.removeItem(STORAGE_KEY_COMPLETED);
    localStorage.removeItem(STORAGE_KEY_ASSISTED);
    localStorage.removeItem(STORAGE_KEY_DRAFTS);
    localStorage.removeItem(STORAGE_KEY_PROJECT_CODE);
    localStorage.removeItem(STORAGE_KEY_CURRENT);
  }
}

const STORAGE_KEY_THEME = 'webdev_theme';

export function getStoredTheme(): 'dark' | 'light' {
  if (hasStorage()) {
    const val = localStorage.getItem(STORAGE_KEY_THEME);

    if (val === 'dark' || val === 'light') return val;

    if (window.matchMedia('(prefers-color-scheme: dark)').matches) return 'dark';
  }

  return 'light';
}

export function setStoredTheme(theme: 'dark' | 'light'): void {
  if (hasStorage()) {
    localStorage.setItem(STORAGE_KEY_THEME, theme);
  }
}
