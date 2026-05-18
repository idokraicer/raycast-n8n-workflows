import { useLocalStorage } from "@raycast/utils";

const STORAGE_KEY = "pinned-folder-id";

export interface PinnedFolderState {
  pinnedFolderId: string | null;
  isLoading: boolean;
  pinFolder: (id: string) => void;
  unpinFolder: () => void;
}

export function usePinnedFolder(): PinnedFolderState {
  const { value, setValue, isLoading } = useLocalStorage<string>(
    STORAGE_KEY,
    "",
  );
  return {
    pinnedFolderId: value ? value : null,
    isLoading,
    pinFolder: (id) => setValue(id),
    unpinFolder: () => setValue(""),
  };
}
