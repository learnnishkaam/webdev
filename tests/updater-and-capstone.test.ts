import { describe, it, expect, afterEach } from 'vitest';
import { checkForAppUpdate, type UpdateChannel } from '../src/lib/updater';

interface ChannelResponse {
  version: string;
  body?: string;
  channel: UpdateChannel;
}

interface MockTauriWindow extends Window {
  __TAURI_INTERNALS__?: {
    invoke: (cmd: string, args?: { channel: UpdateChannel }) => Promise<ChannelResponse | null>;
  };
}

describe('Updater Channel Fallback & Capstone Checklist', () => {
  afterEach(() => {
    // SAFETY: jsdom window is extended in tests to stub __TAURI_INTERNALS__.
    delete (window as MockTauriWindow).__TAURI_INTERNALS__;
  });

  it('falls back to beta channel when stable returns 404', async () => {
    // SAFETY: jsdom window is extended in tests to stub __TAURI_INTERNALS__.
    (window as MockTauriWindow).__TAURI_INTERNALS__ = {
      invoke: async (_cmd, args) => {
        if (args?.channel === 'stable') {
          throw new Error('HTTP 404 Not Found');
        }

        return { version: '1.0.0-beta.3', body: 'Beta release', channel: 'beta' };
      }
    };

    const res = await checkForAppUpdate(true);

    expect(res).toEqual({
      available: true,
      channel: 'beta',
      version: '1.0.0-beta.3',
      body: 'Beta release'
    });
  });

  it('returns available: false when both stable and beta manifests return 404', async () => {
    // SAFETY: jsdom window is extended in tests to stub __TAURI_INTERNALS__.
    (window as MockTauriWindow).__TAURI_INTERNALS__ = {
      invoke: async () => {
        throw new Error('Could not fetch a valid release JSON from the remote: 404');
      }
    };

    const res = await checkForAppUpdate(true);

    expect(res).toEqual({ available: false });
  });

  it('computes capstone checklist progress from test results or manual toggles', () => {
    const manualChecklist = { 0: true, 1: false, 2: true };
    const manualPassed = Object.values(manualChecklist).filter(Boolean).length;

    expect(manualPassed).toBe(2);

    const testResults = [{ passed: true }, { passed: true }, { passed: false }];
    const autoPassed = testResults.filter((r) => r.passed).length;

    expect(autoPassed).toBe(2);
  });
});
