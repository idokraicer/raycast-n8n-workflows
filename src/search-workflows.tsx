import {
  Action,
  ActionPanel,
  Color,
  Icon,
  List,
  useNavigation,
} from "@raycast/api";
import { useCachedPromise, useLocalStorage } from "@raycast/utils";
import { useEffect, useMemo, useRef, useState } from "react";
import { folderDescendantIds } from "./catalog/folder-tree.js";
import { getPrimaryProjectId } from "./catalog/service.js";
import { WorkflowStatusFilter } from "./catalog/types.js";
import { FolderBrowser } from "./components/folder-browser.js";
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

  const projectIdQuery = useCachedPromise(
    (token: number) => {
      void token;
      return getPrimaryProjectId();
    },
    [sync.syncToken],
  );
  const { value: lastFolderId, isLoading: lastFolderLoading } =
    useLocalStorage<string>("last-folder-id", "0");
  const {
    value: showArchivedValue,
    setValue: setShowArchived,
    isLoading: showArchivedLoading,
  } = useLocalStorage<boolean>("show-archived", false);
  const showArchived = showArchivedValue ?? false;
  const { push } = useNavigation();
  const restoredRef = useRef(false);

  useEffect(() => {
    if (restoredRef.current) return;
    if (lastFolderLoading || projectIdQuery.isLoading) return;
    restoredRef.current = true;
    const startFolderId =
      lastFolderId && lastFolderId !== "0" ? lastFolderId : "0";
    push(
      <FolderBrowser
        projectId={projectIdQuery.data ?? null}
        folderId={startFolderId}
        folderName={startFolderId === "0" ? "All Folders" : "Folder"}
        syncToken={sync.syncToken}
        onRefresh={sync.resync}
        isPushed
      />,
    );
  }, [
    lastFolderId,
    lastFolderLoading,
    projectIdQuery.data,
    projectIdQuery.isLoading,
    push,
    sync.syncToken,
    sync.resync,
  ]);

  const browseFoldersAction = (
    <Action
      title="Browse Folders"
      icon={Icon.Folder}
      shortcut={{ modifiers: ["cmd"], key: "b" }}
      onAction={() =>
        push(
          <FolderBrowser
            projectId={projectIdQuery.data ?? null}
            folderId="0"
            folderName="All Folders"
            syncToken={sync.syncToken}
            onRefresh={sync.resync}
            isPushed
          />,
        )
      }
    />
  );

  const toggleArchivedAction = (
    <Action
      title={
        showArchived ? "Hide Archived Workflows" : "Show Archived Workflows"
      }
      icon={showArchived ? Icon.EyeDisabled : Icon.Eye}
      shortcut={{ modifiers: ["cmd", "shift"], key: "a" }}
      onAction={() => setShowArchived(!showArchived)}
    />
  );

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

  const folderQueryMode = searchText.startsWith(">");
  const effectiveQuery = folderQueryMode
    ? searchText.slice(1).trimStart()
    : searchText;

  const showWorkflows = !folderQueryMode && filter !== "type:folders";
  const showFolders =
    folderQueryMode ||
    (!pinnedFolder.pinnedFolderId &&
      (filter === "all" || filter === "type:folders"));
  const status: WorkflowStatusFilter =
    filter === "status:active"
      ? "active"
      : filter === "status:archived"
        ? "archived"
        : "all";

  const workflows = useWorkflowSearch({
    query: effectiveQuery,
    status,
    folderIds,
    visits: visits.visits,
    showArchived,
    syncToken: sync.syncToken,
    enabled: showWorkflows,
  });
  const folders = useFolderSearch({
    query: effectiveQuery,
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
    showArchivedLoading ||
    workflows.isLoading ||
    folders.isLoading;

  const hasResults = workflowRows.length > 0 || folderRows.length > 0;
  // Hold back the Folders section until the workflow search has resolved once,
  // so a fast folder fetch can't claim the initial selection above workflows.
  const workflowsReady = !showWorkflows || workflows.data !== undefined;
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
          : 'Search workflows and folders (">" for folders only)...'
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
      {pinnedFolder.pinnedFolderId && (
        <List.Section title="Folder Focus">
          <List.Item
            id="folder-focus-banner"
            title={
              focusedFolder
                ? `Focused: ${focusedFolder.name}`
                : "Folder focus active"
            }
            subtitle={
              focusedFolder ? focusedFolder.path.join(" / ") : undefined
            }
            icon={{ source: Icon.Eye, tintColor: Color.Green }}
            accessories={[{ text: "Enter to exit" }]}
            actions={
              <ActionPanel>
                {browseFoldersAction}
                <Action
                  title="Exit Folder Focus"
                  icon={Icon.XMarkCircle}
                  onAction={() => pinnedFolder.unpinFolder()}
                />
                <Action
                  title="Refresh"
                  icon={Icon.ArrowClockwise}
                  shortcut={{ modifiers: ["cmd"], key: "r" }}
                  onAction={sync.resync}
                />
              </ActionPanel>
            }
          />
        </List.Section>
      )}
      {hasResults && !searchText && (
        <List.Section title="Browse">
          <List.Item
            id="browse-folders-entry"
            title="Browse Folders"
            icon={{ source: Icon.Folder, tintColor: Color.Blue }}
            accessories={[{ text: "Open the folder browser" }]}
            actions={
              <ActionPanel>
                {browseFoldersAction}
                {toggleArchivedAction}
              </ActionPanel>
            }
          />
        </List.Section>
      )}
      {!isLoading && !hasResults && (
        <List.EmptyView
          title={focusName ? `No workflows in "${focusName}"` : "No results"}
          description={
            focusName
              ? "This folder has no workflows, or folder data is unavailable (add your n8n login in preferences)."
              : "Check your n8n instance URL and API key in extension preferences."
          }
          icon={Icon.MagnifyingGlass}
          actions={
            <ActionPanel>
              {browseFoldersAction}
              {pinnedFolder.pinnedFolderId && (
                <Action
                  title="Exit Folder Focus"
                  icon={Icon.XMarkCircle}
                  onAction={() => pinnedFolder.unpinFolder()}
                />
              )}
              <Action
                title="Refresh"
                icon={Icon.ArrowClockwise}
                shortcut={{ modifiers: ["cmd"], key: "r" }}
                onAction={sync.resync}
              />
              {toggleArchivedAction}
            </ActionPanel>
          }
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
              archivedToggle={toggleArchivedAction}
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
              archivedToggle={toggleArchivedAction}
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
              archivedToggle={toggleArchivedAction}
            />
          ))}
        </List.Section>
      )}
      {showFolders && workflowsReady && (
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
