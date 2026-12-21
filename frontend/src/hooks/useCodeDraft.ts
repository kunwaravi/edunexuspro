import { useCallback, useMemo, useState } from 'react';
import { clearDraft, loadDraft, saveDraft, type DraftStorage } from '../lib/codeDraft';

const browserStorage = (): DraftStorage | null => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

/** Load/save/clear a localStorage code draft for a stable key. */
export const useCodeDraft = (key: string | null) => {
  const [savedAt, setSavedAt] = useState<number | null>(null);

  const load = useCallback((): string | null => {
    const storage = browserStorage();
    if (!key || !storage) return null;
    return loadDraft(storage, key);
  }, [key]);

  const save = useCallback(
    (code: string) => {
      const storage = browserStorage();
      if (!key || !storage) return;
      if (saveDraft(storage, key, code)) setSavedAt(Date.now());
    },
    [key]
  );

  const clear = useCallback(() => {
    const storage = browserStorage();
    if (key && storage) clearDraft(storage, key);
    setSavedAt(null);
  }, [key]);

  // Memoized so effects can depend on the stable load/save/clear callbacks.
  return useMemo(() => ({ load, save, clear, savedAt }), [load, save, clear, savedAt]);
};
