import { beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultPreferences, STORAGE_KEY } from './storage';
import { preferencesSnapshot, subscribePreferences, updatePreferences } from './store';

describe('preferences store', () => {
  beforeEach(() => localStorage.clear());

  it('gives the same object until the stored preferences change', () => {
    const first = preferencesSnapshot();
    expect(first).toEqual(defaultPreferences);
    expect(preferencesSnapshot()).toBe(first);
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ faction: 'alliance' }));
    const second = preferencesSnapshot();
    expect(second.faction).toBe('alliance');
    expect(preferencesSnapshot()).toBe(second);
  });

  it('saves changes and tells subscribers', () => {
    const listener = vi.fn();
    const unsubscribe = subscribePreferences(listener);
    updatePreferences((prev) => ({ ...prev, gameMode: 'pve' }));
    expect(listener).toHaveBeenCalledOnce();
    expect(preferencesSnapshot().gameMode).toBe('pve');
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)).toMatchObject({ gameMode: 'pve' });
    unsubscribe();
  });

  it('does nothing when nothing changes', () => {
    const listener = vi.fn();
    const unsubscribe = subscribePreferences(listener);
    const before = preferencesSnapshot();
    updatePreferences((prev) => ({ ...prev }));
    expect(listener).not.toHaveBeenCalled();
    expect(preferencesSnapshot()).toBe(before);
    unsubscribe();
  });

  it('follows another tab', () => {
    const listener = vi.fn();
    const unsubscribe = subscribePreferences(listener);
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ assetStyle: 'classic' }));
    window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY }));
    expect(listener).toHaveBeenCalledOnce();
    expect(preferencesSnapshot().assetStyle).toBe('classic');
    unsubscribe();
  });

  it('keeps changes for the visit when storage refuses them', () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full');
    });
    updatePreferences((prev) => ({ ...prev, faction: 'alliance' }));
    expect(preferencesSnapshot().faction).toBe('alliance');
    setItem.mockRestore();
    updatePreferences((prev) => ({ ...prev, faction: 'horde' }));
    expect(preferencesSnapshot().faction).toBe('horde');
  });
});
