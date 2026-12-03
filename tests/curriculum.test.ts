import { describe, it, expect } from 'vitest';
import {
  getLevels,
  getLevel,
  getTrack,
  getLesson,
  getLessonProjectInfo,
  isConceptualReadingLesson
} from '../src/lib/curriculum';

describe('Curriculum Loader', () => {
  it('loads all 13 core curriculum levels', () => {
    const levels = getLevels();
    expect(levels).toBeDefined();
    expect(levels.length).toBe(13);
    expect(levels[0].id).toBe('level_1_html_craftsperson');
    expect(levels[0].title).toContain('HTML Craftsperson');
  });

  it('retrieves a specific level by id with its tracks', () => {
    const level1 = getLevel('level_1_html_craftsperson');
    expect(level1).toBeDefined();
    expect(level1?.tracks.length).toBeGreaterThan(0);
    expect(level1?.tracks[0].id).toBe('html_fundamentals');
  });

  it('retrieves a track and its lessons by track id', async () => {
    const track = await getTrack('html_fundamentals');
    expect(track).toBeDefined();
    expect(track?.id).toBe('html_fundamentals');
    expect(track?.lessons.length).toBeGreaterThan(0);
    
    const firstLesson = track?.lessons[0];
    expect(firstLesson).toBeDefined();
    expect(firstLesson?.id).toBeDefined();
    expect(firstLesson?.title).toBeDefined();
    expect(firstLesson?.task).toBeDefined();
    expect(Array.isArray(firstLesson?.tests)).toBe(true);
  });

  it('retrieves a specific lesson by trackId and lessonId', async () => {
    const track = await getTrack('html_fundamentals');
    const targetLessonId = track?.lessons[0].id;
    expect(targetLessonId).toBeDefined();

    const lesson = await getLesson('html_fundamentals', targetLessonId!);
    expect(lesson).toBeDefined();
    expect(lesson?.id).toBe(targetLessonId);
    expect(lesson?.starterCodes).toBeDefined();
  });

  it('classifies multi-lesson progressive projects with deterministic projectIds', async () => {
    const track = await getTrack('html_fundamentals');
    expect(track).toBeDefined();

    const recipeStep = track?.lessons.find(l => l.id === 'recipe_title_and_description');
    expect(recipeStep).toBeDefined();

    const projectInfo = getLessonProjectInfo(recipeStep!, track!);
    expect(projectInfo).toBeDefined();
    expect(projectInfo?.type).toBe('multi-lesson');
    expect(projectInfo?.projectName).toBe('Recipe Page');
    expect(projectInfo?.projectId).toBe('html_fundamentals:recipe_page');
    expect(projectInfo?.totalSteps).toBe(3);

    // Ensure it is NOT marked as conceptual reading
    expect(isConceptualReadingLesson(recipeStep!, track!)).toBe(false);
  });

  it('distinguishes between multi-lesson projects and single-lesson capstones', async () => {
    const htmlTrack = await getTrack('html_fundamentals');
    expect(htmlTrack).toBeDefined();

    // recipe_title_and_description is part of a multi-lesson project
    const projectStart = htmlTrack?.lessons.find(l => l.id === 'recipe_title_and_description');
    expect(projectStart).toBeDefined();
    const projInfo = getLessonProjectInfo(projectStart!, htmlTrack!);
    expect(projInfo).toBeDefined();
    expect(projInfo?.type).toBe('multi-lesson');
    expect(isConceptualReadingLesson(projectStart!, htmlTrack!)).toBe(false);

    // Single-lesson capstone drill (e.g. simple_profile_card)
    const capstoneLesson = htmlTrack?.lessons.find(l => l.id === 'simple_profile_card');

    if (capstoneLesson) {
      const capstoneInfo = getLessonProjectInfo(capstoneLesson, htmlTrack!);
      expect(capstoneInfo).toBeDefined();
      expect(capstoneInfo?.type).toBe('single-lesson');
      expect(isConceptualReadingLesson(capstoneLesson, htmlTrack!)).toBe(false);
    }
  });
});
