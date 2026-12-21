/** Local code-draft persistence helpers (P3-002). Safe against unavailable storage. */

export interface DraftStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const DRAFT_PREFIX = 'edunexus_code_draft_v1';

export const draftKey = (scope: string, id: string | number): string => `${DRAFT_PREFIX}:${scope}:${id}`;

/** Small deterministic hash for scoping anonymous playground drafts. */
export const hashDraftSeed = (value: string): string => {
  let hash = 5381;
  for (let i = 0; i < value.length; i++) {
    hash = ((hash << 5) + hash + value.charCodeAt(i)) | 0;
  }
  return (hash >>> 0).toString(36);
};

export const loadDraft = (storage: DraftStorage, key: string): string | null => {
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
};

export const saveDraft = (storage: DraftStorage, key: string, value: string): boolean => {
  try {
    storage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
};

export const clearDraft = (storage: DraftStorage, key: string): boolean => {
  try {
    storage.removeItem(key);
    return true;
  } catch {
    return false;
  }
};
