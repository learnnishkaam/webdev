export type SoundEffect = 'click' | 'tick' | 'pop' | 'success' | 'error';

const SOUND_PREF_KEY = 'webdev_sound_enabled';

const SOUND_VOLUMES: Record<SoundEffect, number> = {
  click: 0.22,
  tick: 0.18,
  pop: 0.22,
  success: 0.3,
  error: 0.22,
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

    if (result instanceof Promise) {
      result.catch(() => {
        // Ignore browser autoplay restrictions
      });
    }
  } catch {
    // Ignore unsupported audio playback in headless environments
  }
}

export function installButtonSoundListener(): () => void {
  if (typeof document === 'undefined') {
    return () => {};
  }

  const handleClick = (event: MouseEvent) => {
    const target = event.target;

    if (!(target instanceof Element)) return;

    const button = target.closest('button, [data-sound], [role="button"], a[href]');

    if (!button || button.hasAttribute('disabled') || button.getAttribute('aria-disabled') === 'true') return;

    const override = button instanceof HTMLElement ? button.dataset.sound : undefined;

    if (override === 'none') return;

    if (override === 'click' || override === 'tick' || override === 'pop') {
      playSound(override);

      return;
    }

    const role = button.getAttribute('role');

    if (role === 'tab' || button.getAttribute('aria-label')?.toLowerCase().includes('close')) {
      playSound('tick');

      return;
    }

    playSound('click');
  };

  document.addEventListener('click', handleClick, true);

  return () => document.removeEventListener('click', handleClick, true);
}
