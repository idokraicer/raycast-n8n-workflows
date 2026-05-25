import { showToast, Toast } from "@raycast/api";
import { useCallback, useEffect, useRef, useState } from "react";
import { catalogExists, syncCatalog } from "../catalog/service.js";

export interface CatalogSync {
  isSyncing: boolean;
  syncToken: number;
  resync: () => void;
}

export function useCatalogSync(): CatalogSync {
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncToken, setSyncToken] = useState(0);
  const runningRef = useRef(false);

  const run = useCallback(async (force: boolean) => {
    if (runningRef.current) return;
    runningRef.current = true;
    setIsSyncing(true);
    try {
      const didSync = await syncCatalog({ force });
      if (didSync) setSyncToken(Date.now());
    } catch (error) {
      await showToast({
        style: Toast.Style.Failure,
        title: "Catalog sync failed",
        message: error instanceof Error ? error.message : String(error),
      });
    } finally {
      runningRef.current = false;
      setIsSyncing(false);
    }
  }, []);

  useEffect(() => {
    void run(!catalogExists());
  }, [run]);

  return {
    isSyncing,
    syncToken,
    resync: () => void run(true),
  };
}
