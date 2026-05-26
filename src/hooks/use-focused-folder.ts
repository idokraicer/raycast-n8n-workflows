import { useLocalStorage } from "@raycast/utils";

const STORAGE_KEY = "focused-folder-id";

export interface FocusedFolderState {
  focusedFolderId: string | null;
  isLoading: boolean;
  setFocus: (folderId: string) => Promise<void>;
  clearFocus: () => Promise<void>;
}

export function useFocusedFolder(): FocusedFolderState {
  const { value, setValue, isLoading } = useLocalStorage<string>(
    STORAGE_KEY,
    "",
  );
  return {
    focusedFolderId: value ? value : null,
    isLoading,
    setFocus: (folderId: string) => setValue(folderId),
    clearFocus: () => setValue(""),
  };
}
