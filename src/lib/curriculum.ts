import masterCurriculum from '../data/master_curriculum.json';
import { normalizeTrackLessons } from './curriculumCore';

export interface TrackMetadata {
  id: string;
  title: string;
  source: string;
  lessonCount: number;
  testCount: number;
}

export interface Level {
  id: string;
  folder: string;
  title: string;
  tagline: string;
  type: string;
  tracks: TrackMetadata[];
}

export interface LessonTest {
  expected?: {
    type?: string;
    value?: any;
    inverse?: boolean;
    property?: string;
  };
  properties?: {
    byValue?: string;
    by?: string;
    type?: string;
    attribute?: string;
    attr?: string;
    operator?: string;
    code?: string;
    stdin?: string;
    regex?: string;
    flags?: string;
    property?: string;
    selector?: string;
    action?: string;
    actionValue?: any;
    width?: string;
    height?: string;
    typeValue?: string;
  };
  description?: string;
}

export interface Lesson {
  id: string;
  sectionId?: string;
  chapterIndex?: number;
  chapterTitle?: string;
  title: string;
  body: string;
  task: string;
  hints?: string[];
  starterCodes?: Record<string, string>;
  solutionCodes?: Record<string, string>;
  tests: LessonTest[];
  questions?: any[];
}

export interface Track {
  id: string;
  title: string;
  description?: string;
  chapters?: Array<{
    index: number;
    title: string;
    lessonCount: number;
    lessonIds: string[];
  }>;
  lessons: Lesson[];
}

// Map of all curriculum files in Vite/Vitest
const curriculumModules = import.meta.glob<{ default: any }>('../data/curriculum/**/*.json');

export function getLevels(): Level[] {
  // SAFETY: masterCurriculum JSON data schema is verified at build time
  return masterCurriculum.levels as Level[];
}

export function getLevel(levelId: string): Level | undefined {
  return getLevels().find(l => l.id === levelId);
}

export interface TrackLocationInfo {
  levelNumber: number;
  levelTitle: string;
  levelId: string;
  trackNumber: number;
  trackTotal: number;
  trackTitle: string;
  trackId: string;
}

export function getTrackLocation(trackId: string): TrackLocationInfo | undefined {
  const levels = getLevels();

  for (let lIdx = 0; lIdx < levels.length; lIdx++) {
    const lvl = levels[lIdx];
    const tIdx = lvl.tracks.findIndex(t => t.id === trackId);

    if (tIdx !== -1) {
      return {
        levelNumber: lIdx + 1,
        levelTitle: lvl.title,
        levelId: lvl.id,
        trackNumber: tIdx + 1,
        trackTotal: lvl.tracks.length,
        trackTitle: lvl.tracks[tIdx].title,
        trackId: lvl.tracks[tIdx].id
      };
    }
  }

  return undefined;
}

export async function getTrack(trackId: string): Promise<Track | undefined> {
  const levels = getLevels();
  let trackMeta: TrackMetadata | undefined;

  for (const lvl of levels) {
    const found = lvl.tracks.find(t => t.id === trackId);

    if (found) {
      trackMeta = found;
      break;
    }
  }

  if (!trackMeta) return undefined;

  // Source path from master curriculum, e.g. "curriculum/level_01_html/01_fundamentals.json"
  const cleanPath = trackMeta.source.replace(/^curriculum\//, '');
  const moduleKey = `../data/curriculum/${cleanPath}`;
  const loadModule = curriculumModules[moduleKey];

  if (!loadModule) {
    throw new Error(`Curriculum module not found for key: ${moduleKey}`);
  }

  const moduleData = await loadModule();
  const rawTrack = moduleData.default || moduleData;

  // Normalize lessons into array
  const lessonsList = normalizeTrackLessons<Lesson>(rawTrack);

  return {
    id: rawTrack.id || trackMeta.id,
    title: rawTrack.title || trackMeta.title,
    description: rawTrack.description || '',
    chapters: rawTrack.chapters || [],
    lessons: lessonsList,
  };
}

export async function getLesson(trackId: string, lessonId: string): Promise<Lesson | undefined> {
  const track = await getTrack(trackId);

  if (!track) return undefined;

  return track.lessons.find(l => l.id === lessonId);
}

export type ProjectKind = 'multi-lesson' | 'single-lesson' | 'concept';

export interface ProjectInfo {
  type: ProjectKind;
  projectName: string;
  projectId: string;
  step?: number;
  totalSteps?: number;
}

/**
 * Classifies whether a lesson is a multi-lesson progressive project,
 * a standalone single-lesson capstone project, or a conceptual lesson.
 */
export function getLessonProjectInfo(lesson?: Lesson, track?: Track): ProjectInfo | null {
  if (!lesson) return null;

  // 1. Dedicated Multi-Lesson Project Track
  if (track) {
    const isDedicatedTrack = /^(project:|major milestone:|ui drill:)/i.test(track.title) || /clone/i.test(track.title);

    if (isDedicatedTrack) {
      const idx = track.lessons.findIndex(l => l.id === lesson.id);
      const cleanName = track.title.replace(/^(project:\s*|major milestone:\s*|ui drill:\s*)/i, '').trim();
      const slugId = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');

      return {
        type: 'multi-lesson',
        projectName: cleanName,
        projectId: `${track.id}:${slugId}`,
        step: idx !== -1 ? idx + 1 : undefined,
        totalSteps: track.lessons.length
      };
    }
  }

  // 2. Embedded Multi-Lesson Project (e.g. "Project: Recipe Page - Ingredients")
  if (/^project:\s*/i.test(lesson.title)) {
    const parts = lesson.title.replace(/^project:\s*/i, '').split(/\s*[-–—:]\s*/);
    const projectName = parts[0]?.trim() || 'Project';
    const slugId = projectName.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
    const trackPrefix = track?.id || 'track';

    if (track) {
      const siblings = track.lessons.filter(l => 
        (lesson.chapterIndex !== undefined && l.chapterIndex === lesson.chapterIndex) || 
        l.title.toLowerCase().startsWith(`project: ${projectName.toLowerCase()}`)
      );

      const stepIdx = siblings.findIndex(l => l.id === lesson.id);

      return {
        type: 'multi-lesson',
        projectName,
        projectId: `${trackPrefix}:${slugId}`,
        step: stepIdx !== -1 ? stepIdx + 1 : undefined,
        totalSteps: siblings.length
      };
    }

    return {
      type: 'multi-lesson',
      projectName,
      projectId: `${trackPrefix}:${slugId}`
    };
  }

  // 2b. Chapter-based project overview (e.g. Chapter 7 "Project Overview" in JS Logic & Control Flow)
  if (track && (/^project\b/i.test(lesson.title) || /^project\b/i.test(lesson.id))) {
    const chapter = track.chapters?.find(ch => ch.index === lesson.chapterIndex || ch.lessonIds?.includes(lesson.id));

    if (chapter && chapter.lessonIds && chapter.lessonIds.length > 1) {
      const projectName = chapter.title.replace(/^(chapter\s*\d+\s*[-–—:]\s*)/i, '').trim() || 'Project';
      const slugId = projectName.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
      const stepIdx = chapter.lessonIds.indexOf(lesson.id);

      return {
        type: 'multi-lesson',
        projectName,
        projectId: `${track.id}:${slugId}`,
        step: stepIdx !== -1 ? stepIdx + 1 : undefined,
        totalSteps: chapter.lessonIds.length
      };
    }
  }

  // 3. Single-Lesson Project Capstone
  if (/^(practice\s*-\s*|challenge:\s*)/i.test(lesson.title) || /card|clone|calculator|accordion|stopwatch/i.test(lesson.title)) {
    if (lesson.task && lesson.tests && lesson.tests.length >= 1) {
      const cleanName = lesson.title.replace(/^(practice\s*-\s*|challenge:\s*)/i, '').trim();
      const slugId = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
      const trackPrefix = track?.id || 'track';

      return {
        type: 'single-lesson',
        projectName: cleanName,
        projectId: `${trackPrefix}:capstone:${slugId}:${lesson.id}`
      };
    }
  }

  return null;
}

/**
 * Determines whether a lesson is a conceptual reading lesson
 * (has theory/body content or no interactive tests, and is not a project).
 */
export function isConceptualReadingLesson(lesson?: Lesson, track?: Track): boolean {
  if (!lesson) return false;

  const proj = getLessonProjectInfo(lesson, track);

  if (proj) return false;

  const hasTests = Boolean(lesson.tests && lesson.tests.length > 0);
  const hasTask = Boolean(lesson.task && lesson.task.trim().length > 0);

  // If there are no automated tests, it's a reading/theory lesson
  if (!hasTests) return true;

  // If there's no coding task requirement, it's conceptual reading
  if (!hasTask) return true;

  return false;
}

/**
 * Finds the first uncompleted lesson in a level (across all its tracks in order).
 * If every lesson in the level is completed, falls back to the first lesson of the first track.
 */
export async function getNextUnsolvedLessonInLevel(
  levelId: string,
  isLessonCompleted: (lessonId: string) => boolean
): Promise<{ trackId: string; lessonId: string } | null> {
  const level = getLevel(levelId);

  if (!level) return null;

  let firstFallback: { trackId: string; lessonId: string } | null = null;

  for (const trackMeta of level.tracks) {
    const track = await getTrack(trackMeta.id);

    if (!track || track.lessons.length === 0) continue;

    if (!firstFallback) {
      firstFallback = { trackId: track.id, lessonId: track.lessons[0].id };
    }

    for (const lesson of track.lessons) {
      if (!isLessonCompleted(lesson.id)) {
        return { trackId: track.id, lessonId: lesson.id };
      }
    }
  }

  return firstFallback;
}
