import masterCurriculum from '../data/master_curriculum.json';
import type { Lesson } from './curriculum';
import {
  normalizeTrackLessons,
  extractSvgAssets,
  extractImages,
  extractIframes,
  extractInlineSvgs,
  checkSvgSnippetHealth
} from './curriculumCore';

export interface ExerciseProfile {
  levelId: string;
  levelTitle: string;
  levelNumber: number;
  trackId: string;
  trackTitle: string;
  trackSource: string;
  lessonId: string;
  lessonTitle: string;
  hasBody: boolean;
  bodyLength: number;
  hasTask: boolean;
  taskLength: number;
  hintCount: number;
  hints: string[];
  isTaskOnly: boolean;
  hasMultipleHints: boolean;
  hasNoHints: boolean;
  hasInlineSvg: boolean;
  inlineSvgMatches: string[];
  hasSvgAssets: boolean;
  svgAssetPaths: string[];
  hasIframe: boolean;
  iframeSrcs: string[];
  hasImages: boolean;
  imageSrcs: string[];
  testCount: number;
  testDescriptions: string[];
  hasSolution: boolean;
  solutionLanguages: string[];
  svgHealth: 'healthy' | 'warning' | 'none';
  svgIssues: string[];
  // Snippets for quick preview
  bodySnippet: string;
  taskSnippet: string;
}

export interface CurriculumAuditStats {
  totalLessons: number;
  totalTracks: number;
  totalLevels: number;
  withInlineSvg: number;
  withSvgAssets: number;
  withAnySvg: number;
  brokenSvgCount: number;
  withIframes: number;
  withImages: number;
  noHintsCount: number;
  singleHintCount: number;
  multipleHintsCount: number;
  taskOnlyCount: number;
  testsTotal: number;
  withSolutionCount: number;
  missingSolutionCount: number;
}

// Vite glob for client/browser loading
const curriculumFiles = import.meta.glob<{ default: any }>('../data/curriculum/**/*.json', { eager: true });

export function profileCurriculum() {
  const profiles: ExerciseProfile[] = [];

  const stats: CurriculumAuditStats = {
    totalLessons: 0,
    totalTracks: 0,
    totalLevels: masterCurriculum.levels.length,
    withInlineSvg: 0,
    withSvgAssets: 0,
    withAnySvg: 0,
    brokenSvgCount: 0,
    withIframes: 0,
    withImages: 0,
    noHintsCount: 0,
    singleHintCount: 0,
    multipleHintsCount: 0,
    taskOnlyCount: 0,
    testsTotal: 0,
    withSolutionCount: 0,
    missingSolutionCount: 0
  };

  masterCurriculum.levels.forEach((level, lIdx) => {
    level.tracks.forEach(trackMeta => {
      stats.totalTracks++;
      const cleanPath = trackMeta.source.replace(/^curriculum\//, '');
      const key = `../data/curriculum/${cleanPath}`;
      const mod = curriculumFiles[key];

      if (!mod) return;
      const rawTrack = mod.default || mod;

      const lessonList = normalizeTrackLessons<Lesson>(rawTrack);

      lessonList.forEach(lesson => {
        stats.totalLessons++;
        const body = lesson.body || '';
        const task = lesson.task || '';
        const combinedContent = `${body}\n${task}`;
        const hints = Array.isArray(lesson.hints) ? lesson.hints : [];
        const hintCount = hints.length;

        const inlineSvgs = extractInlineSvgs(combinedContent);
        const svgAssets = extractSvgAssets(combinedContent);
        const iframes = extractIframes(combinedContent);
        const images = extractImages(combinedContent);
        const tests = Array.isArray(lesson.tests) ? lesson.tests : [];

        stats.testsTotal += tests.length;

        const sols = lesson.solutionCodes || {};
        const solutionLanguages = (['html', 'css', 'js', 'ts'] as const).filter(
          (lang) => typeof sols[lang] === 'string' && sols[lang].trim().length > 0
        );
        const hasSolution = solutionLanguages.length > 0;

        if (hasSolution) stats.withSolutionCount++;
        else stats.missingSolutionCount++;

        const hasInlineSvg = inlineSvgs.length > 0;
        const hasSvgAssets = svgAssets.length > 0;
        const hasAnySvg = hasInlineSvg || hasSvgAssets;
        const hasIframe = iframes.length > 0 || combinedContent.includes('<iframe');
        const hasImages = images.length > 0;

        if (hasInlineSvg) stats.withInlineSvg++;

        if (hasSvgAssets) stats.withSvgAssets++;

        if (hasAnySvg) stats.withAnySvg++;

        if (hasIframe) stats.withIframes++;

        if (hasImages) stats.withImages++;

        const isTaskOnly = (!body || body.trim().length === 0) && (task && task.trim().length > 0);

        if (isTaskOnly) stats.taskOnlyCount++;

        if (hintCount === 0) stats.noHintsCount++;
        else if (hintCount === 1) stats.singleHintCount++;
        else stats.multipleHintsCount++;

        // Validate SVG Health
        const svgIssues: string[] = [];

        for (const s of inlineSvgs) {
          const check = checkSvgSnippetHealth(s);

          if (!check.valid) {
            svgIssues.push(check.issue || 'Invalid inline SVG syntax');
          }
        }

        let svgHealth: 'healthy' | 'warning' | 'none' = 'none';

        if (hasAnySvg) {
          if (svgIssues.length > 0) {
            svgHealth = 'warning';
            stats.brokenSvgCount++;
          } else {
            svgHealth = 'healthy';
          }
        }

        const bodySnippet = body ? body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160) : '';
        const taskSnippet = task ? task.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160) : '';

        profiles.push({
          levelId: level.id,
          levelTitle: level.title,
          levelNumber: lIdx + 1,
          trackId: trackMeta.id,
          trackTitle: trackMeta.title,
          trackSource: trackMeta.source,
          lessonId: lesson.id,
          lessonTitle: lesson.title || 'Untitled Lesson',
          hasBody: Boolean(body && body.trim().length > 0),
          bodyLength: body.length,
          hasTask: Boolean(task && task.trim().length > 0),
          taskLength: task.length,
          hintCount,
          hints,
          isTaskOnly: Boolean(isTaskOnly),
          hasMultipleHints: hintCount > 1,
          hasNoHints: hintCount === 0,
          hasInlineSvg,
          inlineSvgMatches: inlineSvgs,
          hasSvgAssets,
          svgAssetPaths: svgAssets,
          hasIframe,
          iframeSrcs: iframes,
          hasImages,
          imageSrcs: images,
          testCount: tests.length,
          testDescriptions: tests.map((t: any) => t.description || 'Test'),
          hasSolution,
          solutionLanguages,
          svgHealth,
          svgIssues,
          bodySnippet,
          taskSnippet
        });
      });
    });
  });

  return { profiles, stats };
}
