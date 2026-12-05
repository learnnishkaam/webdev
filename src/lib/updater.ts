import { exportProgress } from './storage';

export type UpdateChannel = 'stable' | 'beta';

export interface ChannelReleaseSummary {
  version: string;
  body?: string;
}

export interface AppUpdateInfo {
  available: boolean;
  channel?: UpdateChannel;
  version?: string;
  body?: string;
  stableUpdate?: ChannelReleaseSummary | null;
  betaUpdate?: ChannelReleaseSummary | null;
  hasStableRelease?: boolean;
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

interface ChannelCheckOutcome {
  info: { version: string; body?: string; channel: UpdateChannel } | null;
  manifestFound: boolean;
}

async function invokeChannelCheck(
  internals: TauriInternals,
  channel: UpdateChannel
): Promise<ChannelCheckOutcome> {
  try {
    const info = await internals.invoke<{
      version: string;
      body?: string;
      channel: UpdateChannel;
    } | null>('check_channel_update', { channel });

    return { info, manifestFound: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);

    // Treat missing release manifest (404 / no release on channel yet) as no update available.
    if (/404|not found|status.*404|could not fetch/i.test(msg)) {
      return { info: null, manifestFound: false };
    }

    throw err;
  }
}

/**
 * Checks both stable and beta release channels so the UI can let the user pick
 * stable vs beta and report accurately whether they are on latest stable or beta.
 * Returns `{ available: false }` when running in a standard web browser.
 */
export async function checkForAppUpdate(includeBeta = true): Promise<AppUpdateInfo> {
  const internals = getTauriInternals();

  if (!internals) {
    return { available: false };
  }

  let stableError: Error | string | null = null;
  let stableUpdate: ChannelReleaseSummary | null = null;
  let hasStableRelease = false;

  try {
    const stableRes = await invokeChannelCheck(internals, 'stable');
    hasStableRelease = stableRes.manifestFound;

    if (stableRes.info) {
      stableUpdate = { version: stableRes.info.version, body: stableRes.info.body };
    }
  } catch (err) {
    stableError = err instanceof Error ? err : String(err);
  }

  let betaUpdate: ChannelReleaseSummary | null = null;

  if (includeBeta) {
    try {
      const betaRes = await invokeChannelCheck(internals, 'beta');

      if (betaRes.info) {
        betaUpdate = { version: betaRes.info.version, body: betaRes.info.body };
      }
    } catch (err) {
      if (!stableUpdate) {
        if (stableError) throw stableError;
        throw err;
      }
    }
  }

  if (stableUpdate) {
    return {
      available: true,
      channel: 'stable',
      version: stableUpdate.version,
      body: stableUpdate.body,
      stableUpdate,
      betaUpdate,
      hasStableRelease
    };
  }

  if (betaUpdate) {
    return {
      available: true,
      channel: 'beta',
      version: betaUpdate.version,
      body: betaUpdate.body,
      stableUpdate: null,
      betaUpdate,
      hasStableRelease
    };
  }

  if (stableError && !includeBeta) {
    throw stableError;
  }

  return {
    available: false,
    stableUpdate: null,
    betaUpdate: null,
    hasStableRelease
  };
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
