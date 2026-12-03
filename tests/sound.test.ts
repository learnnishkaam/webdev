import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { getSoundUrl, isSoundEnabled, playSound, setSoundEnabled, type SoundEffect } from '../src/lib/sound';

const EFFECTS: SoundEffect[] = ['click', 'tick', 'pop', 'whoosh', 'success', 'error'];

describe('Sound effects module & bundled CC0 assets', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('includes all 6 CC0 OGG files in public/sounds', () => {
    const soundsDir = path.resolve(__dirname, '..', 'public', 'sounds');

    for (const effect of EFFECTS) {
      const filePath = path.join(soundsDir, `${effect}.ogg`);
      expect(fs.existsSync(filePath)).toBe(true);
      expect(fs.statSync(filePath).size).toBeGreaterThan(0);
    }
  });

  it('defaults to enabled and persists mute preference in localStorage', () => {
    expect(isSoundEnabled()).toBe(true);

    setSoundEnabled(false);
    expect(isSoundEnabled()).toBe(false);

    setSoundEnabled(true);
    expect(isSoundEnabled()).toBe(true);
  });

  it('builds base-aware sound URLs and plays safely in jsdom', () => {
    for (const effect of EFFECTS) {
      expect(getSoundUrl(effect)).toMatch(new RegExp(`sounds/${effect}\\.ogg$`));
      expect(() => playSound(effect)).not.toThrow();
    }
  });
});
