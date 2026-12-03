export type SoundEffect = 'click' | 'tick' | 'pop' | 'whoosh' | 'success' | 'error';

const SOUND_PREF_KEY = 'webdev_sound_enabled';

const SOUND_VOLUMES: Record<SoundEffect, number> = {
  click: 0.35,
  tick: 0.25,
  pop: 0.45,
  whoosh: 0.25,
  success: 0.5,
  error: 0.35,
};

const audioCache = new Map<SoundEffect, HTMLAudioElement>();

export function isSoundEnabled(): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return true;
    }

    const stored = window.localStorage.getItem(SOUND_PREF_KEY);
    return stored !== 'false';
  } catch {
    return true;
  }
}

export function setSoundEnabled(enabled: boolean): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(SOUND_PREF_KEY, enabled ? 'true' : 'false');
    }
  } catch {
    // ignore storage errors
  }
}

export function getSoundUrl(effect: SoundEffect): string {
  const base = import.meta.env?.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}sounds/${effect}.ogg`;
}

export function playSound(effect: SoundEffect): void {
  if (!isSoundEnabled()) return;
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return;

  try {
    let audio = audioCache.get(effect);

    if (!audio) {
      audio = new Audio(getSoundUrl(effect));
      audio.preload = 'auto';
      audioCache.set(effect, audio);
    }

    audio.volume = SOUND_VOLUMES[effect];
    audio.currentTime = 0;

    const result = audio.play();
    if (result && typeof result.catch === 'function') {
      result.catch(() => {
        // Ignore browser autoplay restrictions
      });
    }
  } catch {
    // Ignore unsupported audio playback in headless environments
  }
}
