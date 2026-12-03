/**
 * One focus setting shared by every view of the command. Earlier each view read it
 * through its own useLocalStorage hook, so focusing inside a pushed folder only
 * changed a hidden copy. Views subscribe to this store instead; changes apply in
 * memory immediately and are written to storage in the background.
 */

export const FOCUS_STORAGE_KEY = "focused-folder-id";

export interface FocusStorage {
  getItem(key: string): Promise<string | undefined>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export interface FocusSnapshot {
  focusedId: string | null;
  loading: boolean;
}

export interface FocusStore {
  getSnapshot(): FocusSnapshot;
  subscribe(listener: () => void): () => void;
  load(): Promise<void>;
  setFocus(folderId: string): Promise<void>;
  clearFocus(): Promise<void>;
}

/** Accepts both a plain id and the JSON-encoded string useLocalStorage used to write. */
function decode(raw: string | undefined): string | null {
  if (raw === undefined || raw === "") return null;
  if (raw.startsWith('"')) {
    try {
      const parsed = JSON.parse(raw);
      return typeof parsed === "string" && parsed !== "" ? parsed : null;
    } catch {
      return raw;
    }
  }
  return raw;
}

export function createFocusStore(storage: FocusStorage): FocusStore {
  let snapshot: FocusSnapshot = { focusedId: null, loading: true };
  let loadPromise: Promise<void> | null = null;
  const listeners = new Set<() => void>();

  function update(next: FocusSnapshot) {
    if (
      next.focusedId === snapshot.focusedId &&
      next.loading === snapshot.loading
    ) {
      return;
    }
    snapshot = next;
    for (const listener of listeners) listener();
  }

  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    load() {
      loadPromise ??= storage
        .getItem(FOCUS_STORAGE_KEY)
        .then((raw) => update({ focusedId: decode(raw), loading: false }))
        .catch(() => update({ focusedId: null, loading: false }));
      return loadPromise;
    },
    async setFocus(folderId) {
      update({ focusedId: folderId, loading: false });
      await storage.setItem(FOCUS_STORAGE_KEY, folderId);
    },
    async clearFocus() {
      update({ focusedId: null, loading: false });
      await storage.removeItem(FOCUS_STORAGE_KEY);
    },
  };
}
