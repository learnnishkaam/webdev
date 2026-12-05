import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getSoundUrl, isSoundEnabled, playSound, setSoundEnabled, type SoundEffect } from '../src/lib/sound';

const EFFECTS: SoundEffect[] = ['click', 'tick', 'pop', 'success', 'error'];

interface MockDesktopWindow extends Window {
  __TAURI_INTERNALS__?: {
    invoke?: (cmd: string, args?: { effect: SoundEffect }) => Promise<void>;
  };
  AudioContext?: typeof AudioContext;
}

describe('Sound effects module & bundled CC0 assets', () => {
  const originalUserAgent = navigator.userAgent;
  const originalAudioContext = window.AudioContext;

  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    // SAFETY: Restore jsdom test globals after Linux Tauri simulation.
    delete (window as MockDesktopWindow).__TAURI_INTERNALS__;
    Object.defineProperty(navigator, 'userAgent', { value: originalUserAgent, configurable: true });
    // SAFETY: Restore original AudioContext property on jsdom window.
    (window as MockDesktopWindow).AudioContext = originalAudioContext;
    vi.restoreAllMocks();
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

  it('uses Web Audio synthesis instead of HTMLAudioElement on Linux Tauri desktop', () => {
    const startSpy = vi.fn();
    const stopSpy = vi.fn();
    const audioSpy = vi.spyOn(globalThis, 'Audio');

    class MockAudioContext {
      currentTime = 0;
      state = 'running';
      destination = {};

      createOscillator() {
        return {
          type: 'sine',
          frequency: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
          connect: vi.fn(),
          start: startSpy,
          stop: stopSpy
        };
      }

      createGain() {
        return {
          gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
          connect: vi.fn()
        };
      }
    }

    // SAFETY: Extend jsdom window with Tauri internals and MockAudioContext for Linux desktop test.
    (window as MockDesktopWindow).__TAURI_INTERNALS__ = {};
    Object.defineProperty(navigator, 'userAgent', {
      value: 'Mozilla/5.0 (X11; Linux x86_64)',
      configurable: true
    });
    Object.defineProperty(window, 'AudioContext', {
      value: MockAudioContext,
      configurable: true
    });

    for (const effect of EFFECTS) {
      playSound(effect);
    }

    expect(startSpy).toHaveBeenCalledTimes(EFFECTS.length);
    expect(stopSpy).toHaveBeenCalledTimes(EFFECTS.length);
    expect(audioSpy).not.toHaveBeenCalled();
  });

  it('invokes native Tauri play_ui_sound on Linux desktop when invoke is available', () => {
    const invokeSpy = vi.fn().mockResolvedValue(undefined);
    const audioSpy = vi.spyOn(globalThis, 'Audio');

    // SAFETY: Extend jsdom window with Tauri internals invoke for Linux native audio test.
    (window as MockDesktopWindow).__TAURI_INTERNALS__ = { invoke: invokeSpy };
    Object.defineProperty(navigator, 'userAgent', {
      value: 'Mozilla/5.0 (X11; Linux x86_64)',
      configurable: true
    });

    playSound('pop');

    expect(invokeSpy).toHaveBeenCalledWith('play_ui_sound', { effect: 'pop' });
    expect(audioSpy).not.toHaveBeenCalled();
  });
});
