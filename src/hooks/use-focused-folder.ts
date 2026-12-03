import { LocalStorage } from "@raycast/api";
import { useEffect, useSyncExternalStore } from "react";
import { isDemoMode } from "../demo/index.js";
import { createFocusStore, FocusStore } from "../navigation/focus-store.js";

export interface FocusedFolderState {
  focusedFolderId: string | null;
  isLoading: boolean;
  setFocus: (folderId: string) => Promise<void>;
  clearFocus: () => Promise<void>;
}

let store: FocusStore | null = null;

/** One store per command process, so every view sees the same focus. */
function getStore(): FocusStore {
  if (!store) {
    // Demo mode keeps its own key so screenshot runs never change the real focus.
    const prefix = isDemoMode() ? "demo:" : "";
    store = createFocusStore({
      getItem: (key) => LocalStorage.getItem<string>(`${prefix}${key}`),
      setItem: (key, value) => LocalStorage.setItem(`${prefix}${key}`, value),
      removeItem: (key) => LocalStorage.removeItem(`${prefix}${key}`),
    });
  }
  return store;
}

export function useFocusedFolder(): FocusedFolderState {
  const focusStore = getStore();
  const snapshot = useSyncExternalStore(
    focusStore.subscribe,
    focusStore.getSnapshot,
  );

  useEffect(() => {
    void focusStore.load();
  }, [focusStore]);

  return {
    focusedFolderId: snapshot.focusedId,
    isLoading: snapshot.loading,
    setFocus: focusStore.setFocus,
    clearFocus: focusStore.clearFocus,
  };
}
