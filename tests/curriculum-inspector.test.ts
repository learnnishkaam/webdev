import { describe, it, expect } from 'vitest';
import { profileCurriculum } from '../src/lib/curriculumInspector';

describe('CurriculumDevInspector', () => {
  it('successfully scans and profiles all curriculum lessons', () => {
    const { profiles, stats } = profileCurriculum();

    expect(profiles.length).toBe(1160);
    expect(stats.totalLessons).toBe(1160);
    expect(stats.totalLevels).toBe(13);
    expect(stats.totalTracks).toBe(53);
    expect(stats.withSolutionCount).toBe(1160);
    expect(stats.missingSolutionCount).toBe(0);

    // Verify SVG detection and health
    expect(stats.withAnySvg).toBeGreaterThan(0);
    expect(stats.brokenSvgCount).toBe(0); // Zero broken SVGs!

    // Verify hint distribution
    expect(stats.noHintsCount).toBeGreaterThan(0);
    expect(stats.multipleHintsCount).toBeGreaterThan(0);

    // Verify each profile structure
    const sample = profiles[0];
    expect(sample).toHaveProperty('levelId');
    expect(sample).toHaveProperty('trackId');
    expect(sample).toHaveProperty('lessonId');
    expect(sample).toHaveProperty('hasBody');
    expect(sample).toHaveProperty('hasTask');
    expect(sample).toHaveProperty('hintCount');
    expect(sample).toHaveProperty('hasSolution', true);
    expect(Array.isArray(sample.solutionLanguages)).toBe(true);
    expect(sample).toHaveProperty('svgHealth');
  });

  it('detects exercises with inline and asset SVGs accurately', () => {
    const { profiles } = profileCurriculum();

    const svgExercises = profiles.filter(p => p.hasInlineSvg || p.hasSvgAssets);
    expect(svgExercises.length).toBeGreaterThanOrEqual(30);

    for (const p of svgExercises) {
      expect(p.svgHealth).toBe('healthy');
      expect(p.svgIssues.length).toBe(0);
    }
  });
});
