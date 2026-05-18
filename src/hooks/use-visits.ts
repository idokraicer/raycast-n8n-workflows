import { useLocalStorage } from "@raycast/utils";

const STORAGE_KEY = "workflow-visits";
const MAX_VISITS_PER_WORKFLOW = 10;

export interface VisitsState {
  visits: Record<string, number[]>;
  isLoading: boolean;
  recordVisit: (id: string) => void;
  recentIds: (count: number) => string[];
}

export function useVisits(): VisitsState {
  const { value, setValue, isLoading } = useLocalStorage<
    Record<string, number[]>
  >(STORAGE_KEY, {});
  const visits = value ?? {};

  return {
    visits,
    isLoading,
    recordVisit: (id) => {
      const next = { ...visits };
      const timestamps = [Date.now(), ...(next[id] ?? [])].slice(
        0,
        MAX_VISITS_PER_WORKFLOW,
      );
      next[id] = timestamps;
      setValue(next);
    },
    recentIds: (count) =>
      Object.entries(visits)
        .map(([id, timestamps]) => ({ id, last: timestamps[0] ?? 0 }))
        .sort((a, b) => b.last - a.last)
        .slice(0, count)
        .map((entry) => entry.id),
  };
}
