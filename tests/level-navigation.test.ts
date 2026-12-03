import { describe, it, expect } from 'vitest';
import { getLevels, getTrackLocation } from '../src/lib/curriculum';

describe('Level and Track Navigation Resolution', () => {
  it('maps every track in curriculum to its exact parent level without defaulting to HTML', () => {
    const levels = getLevels();
    expect(levels.length).toBe(13);

    // Test specific tracks across multiple distinct levels
    const testCases = [
      { trackId: 'html_fundamentals', expectedLevel: 'level_1_html_craftsperson', expectedLevelNumber: 1 },
      { trackId: 'cool_tags', expectedLevel: 'level_1_html_craftsperson', expectedLevelNumber: 1 },
      { trackId: 'css_styling', expectedLevel: 'level_2_css_mastery', expectedLevelNumber: 2 },
      { trackId: 'css_selectors', expectedLevel: 'level_2_css_mastery', expectedLevelNumber: 2 },
      { trackId: 'css_animations', expectedLevel: 'level_3_animations_and_clones', expectedLevelNumber: 3 },
      { trackId: 'tailwind_fundamentals', expectedLevel: 'level_4_tailwind_branch', expectedLevelNumber: 4 },
      { trackId: 'js_fundamentals', expectedLevel: 'level_5_js_fundamentals_and_logic', expectedLevelNumber: 5 },
      { trackId: 'intro_typescript', expectedLevel: 'level_8_typescript_and_oop', expectedLevelNumber: 8 },
      { trackId: 'svelte5_reactive_ui', expectedLevel: 'level_12_svelte_modern_ui', expectedLevelNumber: 12 },
      { trackId: 'tauri2_desktop_bridge', expectedLevel: 'level_13_tauri_native_desktop', expectedLevelNumber: 13 },
    ];

    for (const tc of testCases) {
      const loc = getTrackLocation(tc.trackId);
      expect(loc).toBeDefined();
      expect(loc?.levelId).toBe(tc.expectedLevel);
      expect(loc?.levelNumber).toBe(tc.expectedLevelNumber);
    }
  });

  it('returns undefined for non-existent track IDs', () => {
    const loc = getTrackLocation('non_existent_track_xyz');
    expect(loc).toBeUndefined();
  });
});
