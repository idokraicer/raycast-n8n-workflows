import { useLocalStorage } from "@raycast/utils";

const STORAGE_KEY = "pinned-workflow-ids";

export interface PinnedState {
  pinnedIds: string[];
  isLoading: boolean;
  isPinned: (id: string) => boolean;
  togglePin: (id: string) => void;
}

export function usePinned(): PinnedState {
  const { value, setValue, isLoading } = useLocalStorage<string[]>(
    STORAGE_KEY,
    [],
  );
  const pinnedIds = value ?? [];
  return {
    pinnedIds,
    isLoading,
    isPinned: (id) => pinnedIds.includes(id),
    togglePin: (id) =>
      setValue(
        pinnedIds.includes(id)
          ? pinnedIds.filter((entry) => entry !== id)
          : [id, ...pinnedIds],
      ),
  };
}
