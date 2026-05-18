import { Icon, List } from "@raycast/api";
import { useMemo, useState } from "react";
import { folderDescendantIds } from "./catalog/folder-tree.js";
import { WorkflowStatusFilter } from "./catalog/types.js";
import { FolderListItem } from "./components/folder-list-item.js";
import { WorkflowListItem } from "./components/workflow-list-item.js";
import {
  useAllFolders,
  useFolderSearch,
  useWorkflowSearch,
} from "./hooks/use-catalog-search.js";
import { useCatalogSync } from "./hooks/use-catalog-sync.js";
import { usePinned } from "./hooks/use-pinned.js";
import { usePinnedFolder } from "./hooks/use-pinned-folder.js";
import { useVisits } from "./hooks/use-visits.js";

type Filter =
  | "all"
  | "type:workflows"
  | "type:folders"
  | "status:active"
  | "status:archived";

const RECENT_COUNT = 3;

export default function SearchWorkflows() {
  const [filter, setFilter] = useState<Filter>("all");
  const [searchText, setSearchText] = useState("");
  const sync = useCatalogSync();
  const pinned = usePinned();
  const visits = useVisits();
  const pinnedFolder = usePinnedFolder();
  const allFolders = useAllFolders(sync.syncToken);

  const focusedFolder = useMemo(
    () =>
      pinnedFolder.pinnedFolderId
        ? ((allFolders.data ?? []).find(
            (f) => f.id === pinnedFolder.pinnedFolderId,
          ) ?? null)
        : null,
    [allFolders.data, pinnedFolder.pinnedFolderId],
  );

  const folderIds = useMemo(
    () =>
      pinnedFolder.pinnedFolderId
        ? [
            ...folderDescendantIds(
              allFolders.data ?? [],
              pinnedFolder.pinnedFolderId,
            ),
          ]
        : undefined,
    [allFolders.data, pinnedFolder.pinnedFolderId],
  );

  const showWorkflows = filter !== "type:folders";
  const showFolders =
    !pinnedFolder.pinnedFolderId &&
    (filter === "all" || filter === "type:folders");
  const status: WorkflowStatusFilter =
    filter === "status:active"
      ? "active"
      : filter === "status:archived"
        ? "archived"
        : "all";

  const workflows = useWorkflowSearch({
    query: searchText,
    status,
    folderIds,
    visits: visits.visits,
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
    () => new Set(visits.recentIds(RECENT_COUNT)),
    [visits],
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
    visits.isLoading ||
    pinnedFolder.isLoading ||
    allFolders.isLoading ||
    workflows.isLoading ||
    folders.isLoading;

  const hasResults = workflowRows.length > 0 || folderRows.length > 0;
  const unfocus = pinnedFolder.pinnedFolderId
    ? () => pinnedFolder.unpinFolder()
    : undefined;
  const focusName = focusedFolder?.name;

  return (
    <List
      isLoading={isLoading}
      searchBarPlaceholder={
        focusName
          ? `Search workflows in "${focusName}"...`
          : "Search workflows and folders..."
      }
      navigationTitle={
        focusedFolder ? `Focused: ${focusedFolder.path.join(" / ")}` : undefined
      }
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
          title={focusName ? `No workflows in "${focusName}"` : "No results"}
          description={
            focusName
              ? "This folder has no workflows, or folder data is unavailable (add your n8n login in preferences)."
              : "Check your n8n instance URL and API key in extension preferences."
          }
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
              onVisit={() => visits.recordVisit(row.id)}
              onRefresh={sync.resync}
              focusedFolderName={focusName}
              onUnfocusFolder={unfocus}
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
              onVisit={() => visits.recordVisit(row.id)}
              onRefresh={sync.resync}
              focusedFolderName={focusName}
              onUnfocusFolder={unfocus}
            />
          ))}
        </List.Section>
      )}
      {showWorkflows && (
        <List.Section
          title={focusName ?? "Workflows"}
          subtitle={String(workflowRows.length)}
        >
          {otherRows.map((row) => (
            <WorkflowListItem
              key={row.id}
              workflow={row}
              isPinned={false}
              onTogglePin={() => pinned.togglePin(row.id)}
              onVisit={() => visits.recordVisit(row.id)}
              onRefresh={sync.resync}
              focusedFolderName={focusName}
              onUnfocusFolder={unfocus}
            />
          ))}
        </List.Section>
      )}
      {showFolders && (
        <List.Section title="Folders" subtitle={String(folderRows.length)}>
          {folderRows.map((row) => (
            <FolderListItem
              key={row.id}
              folder={row}
              isFocused={row.id === pinnedFolder.pinnedFolderId}
              onToggleFocus={() =>
                row.id === pinnedFolder.pinnedFolderId
                  ? pinnedFolder.unpinFolder()
                  : pinnedFolder.pinFolder(row.id)
              }
              onRefresh={sync.resync}
            />
          ))}
        </List.Section>
      )}
    </List>
  );
}
