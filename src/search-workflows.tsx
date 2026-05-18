import { Icon, List } from "@raycast/api";
import { useMemo, useState } from "react";
import { FolderListItem } from "./components/folder-list-item.js";
import { WorkflowListItem } from "./components/workflow-list-item.js";
import { WorkflowStatusFilter } from "./catalog/types.js";
import { useCatalogSync } from "./hooks/use-catalog-sync.js";
import {
  useFolderSearch,
  useWorkflowSearch,
} from "./hooks/use-catalog-search.js";
import { usePinned } from "./hooks/use-pinned.js";
import { useRecents } from "./hooks/use-recents.js";

type Filter =
  | "all"
  | "type:workflows"
  | "type:folders"
  | "status:active"
  | "status:archived";

export default function SearchWorkflows() {
  const [filter, setFilter] = useState<Filter>("all");
  const [searchText, setSearchText] = useState("");
  const sync = useCatalogSync();
  const pinned = usePinned();
  const recents = useRecents();

  const showWorkflows = filter !== "type:folders";
  const showFolders = filter === "all" || filter === "type:folders";
  const status: WorkflowStatusFilter =
    filter === "status:active"
      ? "active"
      : filter === "status:archived"
        ? "archived"
        : "all";

  const workflows = useWorkflowSearch({
    query: searchText,
    status,
    syncToken: sync.syncToken,
    enabled: showWorkflows,
  });
  const folders = useFolderSearch({
    query: searchText,
    syncToken: sync.syncToken,
    enabled: showFolders,
  });

  const workflowRows = useMemo(() => workflows.data ?? [], [workflows.data]);
  const folderRows = useMemo(() => folders.data ?? [], [folders.data]);

  const pinnedSet = useMemo(
    () => new Set(pinned.pinnedIds),
    [pinned.pinnedIds],
  );
  const recentSet = useMemo(
    () => new Set(recents.recentIds),
    [recents.recentIds],
  );

  const pinnedRows = workflowRows.filter((row) => pinnedSet.has(row.id));
  const recentRows = workflowRows.filter(
    (row) => recentSet.has(row.id) && !pinnedSet.has(row.id),
  );
  const otherRows = workflowRows.filter(
    (row) => !pinnedSet.has(row.id) && !recentSet.has(row.id),
  );

  const isLoading =
    sync.isSyncing ||
    pinned.isLoading ||
    recents.isLoading ||
    workflows.isLoading ||
    folders.isLoading;

  const hasResults = workflowRows.length > 0 || folderRows.length > 0;

  return (
    <List
      isLoading={isLoading}
      searchBarPlaceholder="Search workflows and folders..."
      onSearchTextChange={setSearchText}
      throttle
      pagination={showWorkflows ? workflows.pagination : folders.pagination}
      searchBarAccessory={
        <List.Dropdown
          tooltip="Filter"
          onChange={(value) => setFilter(value as Filter)}
          storeValue
        >
          <List.Dropdown.Item title="All" value="all" />
          <List.Dropdown.Section title="Type">
            <List.Dropdown.Item title="Workflows" value="type:workflows" />
            <List.Dropdown.Item title="Folders" value="type:folders" />
          </List.Dropdown.Section>
          <List.Dropdown.Section title="Status">
            <List.Dropdown.Item title="Active" value="status:active" />
            <List.Dropdown.Item title="Archived" value="status:archived" />
          </List.Dropdown.Section>
        </List.Dropdown>
      }
    >
      {!isLoading && !hasResults && (
        <List.EmptyView
          title="No results"
          description="Check your n8n instance URL and API key in extension preferences."
          icon={Icon.MagnifyingGlass}
        />
      )}
      {showWorkflows && pinnedRows.length > 0 && (
        <List.Section title="Pinned" subtitle={String(pinnedRows.length)}>
          {pinnedRows.map((row) => (
            <WorkflowListItem
              key={row.id}
              workflow={row}
              isPinned
              onTogglePin={() => pinned.togglePin(row.id)}
              onVisit={() => recents.recordVisit(row.id)}
              onRefresh={sync.resync}
            />
          ))}
        </List.Section>
      )}
      {showWorkflows && recentRows.length > 0 && (
        <List.Section title="Recent" subtitle={String(recentRows.length)}>
          {recentRows.map((row) => (
            <WorkflowListItem
              key={row.id}
              workflow={row}
              isPinned={false}
              onTogglePin={() => pinned.togglePin(row.id)}
              onVisit={() => recents.recordVisit(row.id)}
              onRefresh={sync.resync}
            />
          ))}
        </List.Section>
      )}
      {showWorkflows && (
        <List.Section title="Workflows" subtitle={String(workflowRows.length)}>
          {otherRows.map((row) => (
            <WorkflowListItem
              key={row.id}
              workflow={row}
              isPinned={false}
              onTogglePin={() => pinned.togglePin(row.id)}
              onVisit={() => recents.recordVisit(row.id)}
              onRefresh={sync.resync}
            />
          ))}
        </List.Section>
      )}
      {showFolders && (
        <List.Section title="Folders" subtitle={String(folderRows.length)}>
          {folderRows.map((row) => (
            <FolderListItem key={row.id} folder={row} onRefresh={sync.resync} />
          ))}
        </List.Section>
      )}
    </List>
  );
}
