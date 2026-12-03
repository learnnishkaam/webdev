import { exportProgress } from './storage';

export type UpdateChannel = 'stable' | 'beta';

export interface AppUpdateInfo {
  available: boolean;
  channel?: UpdateChannel;
  version?: string;
  body?: string;
}

const PREF_WAIT_STABLE_VERSION = 'webdev_wait_stable_for_beta';

interface TauriInternals {
  invoke: <T = void>(cmd: string, args?: { channel: UpdateChannel }) => Promise<T>;
}

interface TauriWindow extends Window {
  __TAURI_INTERNALS__?: TauriInternals;
}

function getTauriInternals(): TauriInternals | null {
  if (typeof window === 'undefined') return null;

  // SAFETY: Tauri injects __TAURI_INTERNALS__ on the browser window in desktop builds.
  return (window as TauriWindow).__TAURI_INTERNALS__ ?? null;
}

export function isTauriDesktop(): boolean {
  return getTauriInternals() !== null;
}

export function dismissBetaVersion(version: string): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(PREF_WAIT_STABLE_VERSION, version);
    }
  } catch {
    // ignore
  }
}

export function isBetaVersionDismissed(version: string): boolean {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(PREF_WAIT_STABLE_VERSION) === version;
    }
  } catch {
    // ignore
  }

  return false;
}

async function invokeChannelCheck(
  internals: TauriInternals,
  channel: UpdateChannel
): Promise<{ version: string; body?: string; channel: UpdateChannel } | null> {
  try {
    return await internals.invoke<{
      version: string;
      body?: string;
      channel: UpdateChannel;
    } | null>('check_channel_update', { channel });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);

    // Treat missing release manifest (404 / no release on channel yet) as no update available.
    if (/404|not found|status.*404|could not fetch/i.test(msg)) {
      return null;
    }

    throw err;
  }
}

/**
 * Checks stable release channel first, then beta channel if no stable update is found.
 * Returns `{ available: false }` when running in a standard web browser.
 */
export async function checkForAppUpdate(includeBeta = true): Promise<AppUpdateInfo> {
  const internals = getTauriInternals();

  if (!internals) {
    return { available: false };
  }

  let stableError: Error | string | null = null;

  try {
    const stable = await invokeChannelCheck(internals, 'stable');

    if (stable) {
      return {
        available: true,
        channel: 'stable',
        version: stable.version,
        body: stable.body
      };
    }
  } catch (err) {
    stableError = err instanceof Error ? err : String(err);
  }

  if (!includeBeta) {
    if (stableError) throw stableError;

    return { available: false };
  }

  try {
    const beta = await invokeChannelCheck(internals, 'beta');

    if (beta) {
      return {
        available: true,
        channel: 'beta',
        version: beta.version,
        body: beta.body
      };
    }
  } catch (err) {
    if (stableError) throw stableError;
    throw err;
  }

  if (stableError) {
    throw stableError;
  }

  return { available: false };
}

/**
 * Backs up user progress to localStorage, downloads & installs the update
 * from the chosen channel ('stable' or 'beta'), and relaunches the app.
 */
export async function installAppUpdate(channel: UpdateChannel = 'stable'): Promise<void> {
  const internals = getTauriInternals();

  if (!internals) return;

  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem('webdev_pre_update_backup', exportProgress());
    }
  } catch {
    // Non-fatal: WebView localStorage persists across Tauri updates
  }

  await internals.invoke('install_channel_update', { channel });
}
