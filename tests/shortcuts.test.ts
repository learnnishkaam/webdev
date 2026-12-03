import { describe, it, expect, vi } from 'vitest';

export interface ShortcutEvent {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
  altKey?: boolean;
  targetTag?: string;
}

export function handleShortcutAction(
  e: ShortcutEvent,
  actions: {
    onRun: () => void;
    onPreview: () => void;
    onNext: () => void;
    onPrev: () => void;
    onHint: () => void;
    onShortcuts: () => void;
    onEscape: () => void;
  }
): boolean {
  if (e.key === 'Escape') {
    actions.onEscape();

    return true;
  }

  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
    actions.onRun();

    return true;
  }

  if (e.key === 'Enter' && e.shiftKey) {
    actions.onPreview();

    return true;
  }

  if (e.altKey && e.key === 'ArrowRight') {
    actions.onNext();

    return true;
  }

  if (e.altKey && e.key === 'ArrowLeft') {
    actions.onPrev();

    return true;
  }

  if (e.altKey && (e.key === 'h' || e.key === 'H')) {
    actions.onHint();

    return true;
  }

  if (e.key === '?' || (e.shiftKey && e.key === '/')) {
    if (e.targetTag !== 'input' && e.targetTag !== 'textarea') {
      actions.onShortcuts();

      return true;
    }
  }

  return false;
}

describe('Studio Keyboard Shortcuts Engine', () => {
  it('triggers onRun when Ctrl+Enter or Cmd+Enter is pressed', () => {
    const onRun = vi.fn();

    const actions = {
      onRun,
      onPreview: vi.fn(),
      onNext: vi.fn(),
      onPrev: vi.fn(),
      onHint: vi.fn(),
      onShortcuts: vi.fn(),
      onEscape: vi.fn(),
    };

    const ctrlEnter = handleShortcutAction({ key: 'Enter', ctrlKey: true }, actions);
    expect(ctrlEnter).toBe(true);
    expect(onRun).toHaveBeenCalledTimes(1);

    const cmdEnter = handleShortcutAction({ key: 'Enter', metaKey: true }, actions);
    expect(cmdEnter).toBe(true);
    expect(onRun).toHaveBeenCalledTimes(2);
  });

  it('triggers onPreview when Shift+Enter is pressed', () => {
    const onPreview = vi.fn();

    const actions = {
      onRun: vi.fn(),
      onPreview,
      onNext: vi.fn(),
      onPrev: vi.fn(),
      onHint: vi.fn(),
      onShortcuts: vi.fn(),
      onEscape: vi.fn(),
    };

    const handled = handleShortcutAction({ key: 'Enter', shiftKey: true }, actions);
    expect(handled).toBe(true);
    expect(onPreview).toHaveBeenCalledTimes(1);
  });

  it('triggers lesson navigation on Alt+ArrowRight and Alt+ArrowLeft', () => {
    const onNext = vi.fn();
    const onPrev = vi.fn();

    const actions = {
      onRun: vi.fn(),
      onPreview: vi.fn(),
      onNext,
      onPrev,
      onHint: vi.fn(),
      onShortcuts: vi.fn(),
      onEscape: vi.fn(),
    };

    expect(handleShortcutAction({ key: 'ArrowRight', altKey: true }, actions)).toBe(true);
    expect(onNext).toHaveBeenCalledTimes(1);

    expect(handleShortcutAction({ key: 'ArrowLeft', altKey: true }, actions)).toBe(true);
    expect(onPrev).toHaveBeenCalledTimes(1);
  });

  it('triggers hint toggle on Alt+H (both lowercase and uppercase)', () => {
    const onHint = vi.fn();

    const actions = {
      onRun: vi.fn(),
      onPreview: vi.fn(),
      onNext: vi.fn(),
      onPrev: vi.fn(),
      onHint,
      onShortcuts: vi.fn(),
      onEscape: vi.fn(),
    };

    expect(handleShortcutAction({ key: 'h', altKey: true }, actions)).toBe(true);
    expect(handleShortcutAction({ key: 'H', altKey: true }, actions)).toBe(true);
    expect(onHint).toHaveBeenCalledTimes(2);
  });

  it('triggers shortcuts modal on ? or Shift+/ only when not inside text inputs', () => {
    const onShortcuts = vi.fn();

    const actions = {
      onRun: vi.fn(),
      onPreview: vi.fn(),
      onNext: vi.fn(),
      onPrev: vi.fn(),
      onHint: vi.fn(),
      onShortcuts,
      onEscape: vi.fn(),
    };

    // Outside input
    expect(handleShortcutAction({ key: '?', targetTag: 'div' }, actions)).toBe(true);
    expect(handleShortcutAction({ key: '/', shiftKey: true, targetTag: 'body' }, actions)).toBe(true);
    expect(onShortcuts).toHaveBeenCalledTimes(2);

    // Inside input / textarea should be ignored
    expect(handleShortcutAction({ key: '?', targetTag: 'input' }, actions)).toBe(false);
    expect(handleShortcutAction({ key: '?', targetTag: 'textarea' }, actions)).toBe(false);
    expect(onShortcuts).toHaveBeenCalledTimes(2);
  });

  it('triggers onEscape when Escape key is pressed', () => {
    const onEscape = vi.fn();

    const actions = {
      onRun: vi.fn(),
      onPreview: vi.fn(),
      onNext: vi.fn(),
      onPrev: vi.fn(),
      onHint: vi.fn(),
      onShortcuts: vi.fn(),
      onEscape,
    };

    expect(handleShortcutAction({ key: 'Escape' }, actions)).toBe(true);
    expect(onEscape).toHaveBeenCalledTimes(1);
  });
});
