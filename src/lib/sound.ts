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

let sharedAudioCtx: AudioContext | null = null;

function shouldUseWebAudioSynth(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;

  const isTauri = '__TAURI_INTERNALS__' in window;
  const isLinux = /Linux/i.test(navigator.userAgent);

  return isTauri && isLinux;
}

function playSynthSound(effect: SoundEffect): void {
  try {
    const AudioCtx = window.AudioContext;

    if (!AudioCtx) return;

    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }

    if (sharedAudioCtx.state === 'suspended') {
      void sharedAudioCtx.resume();
    }

    const now = sharedAudioCtx.currentTime;
    const osc = sharedAudioCtx.createOscillator();
    const gain = sharedAudioCtx.createGain();
    osc.connect(gain);
    gain.connect(sharedAudioCtx.destination);

    const vol = SOUND_VOLUMES[effect];

    if (effect === 'tick') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(620, now);
      gain.gain.setValueAtTime(vol * 0.4, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
      osc.start(now);
      osc.stop(now + 0.045);
    } else if (effect === 'pop') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.07);
      gain.gain.setValueAtTime(vol * 0.45, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.start(now);
      osc.stop(now + 0.085);
    } else if (effect === 'success') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.07);
      gain.gain.setValueAtTime(vol * 0.5, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.start(now);
      osc.stop(now + 0.23);
    } else if (effect === 'error') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.14);
      gain.gain.setValueAtTime(vol * 0.5, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.start(now);
      osc.stop(now + 0.16);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(480, now);
      gain.gain.setValueAtTime(vol * 0.35, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
      osc.start(now);
      osc.stop(now + 0.04);
    }
  } catch {
    // Ignore unsupported Web Audio playback
  }
}

interface TauriSoundWindow extends Window {
  __TAURI_INTERNALS__?: {
    invoke?: (cmd: string, args?: { effect: SoundEffect }) => Promise<void>;
  };
}

function getTauriSoundInvoke(): ((cmd: string, args?: { effect: SoundEffect }) => Promise<void>) | null {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return null;

  // SAFETY: Tauri injects __TAURI_INTERNALS__ in desktop builds.
  const internals = (window as TauriSoundWindow).__TAURI_INTERNALS__;
  const isLinux = /Linux/i.test(navigator.userAgent);

  if (!internals || !isLinux || !internals.invoke) return null;

  return internals.invoke;
}

export function playSound(effect: SoundEffect): void {
  if (!isSoundEnabled()) return;

  if (typeof window === 'undefined') return;

  const nativeInvoke = getTauriSoundInvoke();

  if (nativeInvoke) {
    void nativeInvoke('play_ui_sound', { effect }).catch(() => {});

    return;
  }

  if (shouldUseWebAudioSynth()) {
    playSynthSound(effect);

    return;
  }

  if (typeof Audio === 'undefined') return;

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
