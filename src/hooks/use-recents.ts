import { useLocalStorage } from "@raycast/utils";

const STORAGE_KEY = "recent-workflow-ids";
const MAX_RECENTS = 15;

export interface RecentsState {
  recentIds: string[];
  isLoading: boolean;
  recordVisit: (id: string) => void;
}

export function useRecents(): RecentsState {
  const { value, setValue, isLoading } = useLocalStorage<string[]>(
    STORAGE_KEY,
    [],
  );
  const recentIds = value ?? [];
  return {
    recentIds,
    isLoading,
    recordVisit: (id) =>
      setValue(
        [id, ...recentIds.filter((entry) => entry !== id)].slice(
          0,
          MAX_RECENTS,
        ),
      ),
  };
}
