import { describe, it, expect } from 'vitest';
import { getLevels, getTrack } from '../src/lib/curriculum';
import { evaluateCode } from '../src/lib/validator';

describe('Curriculum Structure & Integrity Suite', () => {
  const levels = getLevels();

  it('contains all 13 core levels with valid tracks', () => {
    expect(levels.length).toBe(13);

    for (const level of levels) {
      expect(level.id).toBeTruthy();
      expect(level.title).toBeTruthy();
      expect(level.tracks.length).toBeGreaterThan(0);

      for (const track of level.tracks) {
        expect(track.id).toBeTruthy();
        expect(track.title).toBeTruthy();
        expect(track.source).toBeTruthy();
      }
    }
  });

  it('ensures every lesson in every track has required schema fields', async () => {
    let totalLessonsCounted = 0;
    let readingLessonsCount = 0;
    let testedLessonsCount = 0;

    for (const level of levels) {
      for (const trackMeta of level.tracks) {
        const track = await getTrack(trackMeta.id);
        expect(track, `Track '${trackMeta.id}' should load successfully`).toBeDefined();

        if (!track) continue;

        expect(track.lessons.length, `Track '${track.id}' must have lessons`).toBeGreaterThan(0);

        for (const lesson of track.lessons) {
          totalLessonsCounted++;
          expect(lesson.id, `Lesson in ${track.id} must have an ID`).toBeTruthy();
          expect(lesson.title, `Lesson ${lesson.id} must have a title`).toBeTruthy();
          expect(lesson.body, `Lesson ${lesson.id} body must be string`).toEqual(expect.any(String));
          expect(Array.isArray(lesson.tests), `Lesson ${lesson.id} tests must be an array`).toBe(true);

          const sols = lesson.solutionCodes || {};

          const hasSolution = Boolean(
            (sols.html || '').trim() ||
            (sols.css || '').trim() ||
            (sols.js || '').trim() ||
            (sols.ts || '').trim()
          );

          expect(hasSolution, `Lesson ${lesson.id} in ${track.id} must have non-empty solutionCodes`).toBe(true);

          if (!lesson.tests || lesson.tests.length === 0) {
            readingLessonsCount++;
          } else {
            testedLessonsCount++;

            // Each test must have expected or properties
            for (const test of lesson.tests) {
              expect(
                Boolean(test.expected || test.properties),
                `Test in lesson ${lesson.id} must have expected or properties`
              ).toBe(true);
            }
          }
        }
      }
    }

    expect(totalLessonsCounted).toBeGreaterThan(1000);
    expect(readingLessonsCount).toBe(0);
    expect(testedLessonsCount).toBe(totalLessonsCounted);
  });

  it('validates that solutions pass their test suites for key foundation tracks', async () => {
    // Audit core & newly added tracks: HTML, CSS, JS, Fetch/AJAX, Security, Offline, Performance, Svelte 5, Tauri 2
    const foundationTracks = [
      'html_fundamentals',
      'cool_tags',
      'contact_form',
      'video_player_project',
      'css_flexbox',
      'css_selectors',
      'js_fundamentals',
      'js_30_days_logic',
      'js_practice_problems',
      'array_methods',
      'tricky_parts_es6',
      'async_javascript',
      'intro_typescript',
      'intermediate_typescript',
      'oop_js',
      'ajax_post',
      'frontend_security',
      'offline_first',
      'rendering_performance',
      'svelte5_reactive_ui',
      'tauri2_desktop_bridge'
    ];

    let validatedLessons = 0;

    const allFailures: string[] = [];

    for (const trackId of foundationTracks) {
      const track = await getTrack(trackId);

      if (!track) continue;

      for (const lesson of track.lessons) {
        if (!lesson.tests || lesson.tests.length === 0) continue;
        const sols = lesson.solutionCodes;

        if (!sols) continue;

        const html = sols.html || '';
        const css = sols.css || '';
        const js = sols.js || sols.ts || '';

        // Only test lessons that provide a solution code
        if (!html.trim() && !css.trim() && !js.trim()) continue;

        const results = await evaluateCode(html, css, js, lesson.tests);
        const failures = results.filter(r => !r.passed);

        if (failures.length > 0) {
          const failureMsgs = failures.map(f => `[${f.description}] error: ${f.error || 'mismatch'}, expected: ${JSON.stringify(f.expected)}, got: ${JSON.stringify(f.received)}`).join('; ');
          allFailures.push(`Lesson '${lesson.title}' (${lesson.id}) in track '${trackId}' solution failed tests: ${failureMsgs}`);
        }

        validatedLessons++;
      }
    }

    if (allFailures.length > 0) {
      expect.fail(`Integrity validation failures (${allFailures.length}):\n${allFailures.join('\n')}`);
    }

    expect(validatedLessons).toBeGreaterThan(50);
  });

  it('ensures no lesson title contains Recap and no proprietary branding remains in task requirements', async () => {
    for (const level of levels) {
      for (const trackMeta of level.tracks) {
        const track = await getTrack(trackMeta.id);

        if (!track) continue;

        for (const lesson of track.lessons) {
          // Invariant: No project/lesson named Recap
          expect(lesson.title.toLowerCase(), `Lesson ${lesson.id} in ${track.id} must not contain 'recap' in title`).not.toMatch(/\brecap\b/);

          // Invariant: No proprietary platform domains or branding in tasks, body, or titles
          const stripUrls = (str: string) => str.replace(/https?:\/\/[^\s"'<>]+/g, '');
          const bannedRegex = /\b(coddy|coody|firebase)\b/i;
          expect(lesson.title, `Lesson ${lesson.id} in ${track.id} must not reference proprietary platform brand`).not.toMatch(bannedRegex);

          if (lesson.task) {
            expect(lesson.task, `Lesson ${lesson.id} task must not reference proprietary platform domain`).not.toContain('coddy.tech');
            expect(lesson.task, `Lesson ${lesson.id} task must not reference external Google Fonts`).not.toContain('fonts.googleapis.com');
            expect(stripUrls(lesson.task), `Lesson ${lesson.id} task text must not reference proprietary platform brand`).not.toMatch(bannedRegex);
          }

          if (lesson.body) {
            expect(lesson.body, `Lesson ${lesson.id} body must not reference external Google Fonts`).not.toContain('fonts.googleapis.com');
            expect(stripUrls(lesson.body), `Lesson ${lesson.id} body text must not reference proprietary platform brand`).not.toMatch(bannedRegex);
          }
        }
      }
    }
  });
});
