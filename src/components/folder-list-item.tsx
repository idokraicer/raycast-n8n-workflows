import { Action, ActionPanel, Color, Icon, List } from "@raycast/api";
import { memo } from "react";
import { FolderRow } from "../catalog/types.js";

export const FolderListItem = memo(function FolderListItem({
  folder,
  onRefresh,
}: {
  folder: FolderRow;
  onRefresh: () => void;
}) {
  const accessories: List.Item.Accessory[] = [
    {
      text: `${folder.workflowCount} workflow${folder.workflowCount === 1 ? "" : "s"}`,
    },
  ];
  if (folder.projectName) {
    accessories.push({
      tag: { value: folder.projectName, color: Color.Purple },
    });
  }

  return (
    <List.Item
      title={folder.name}
      subtitle={folder.path.length > 1 ? folder.path.join(" / ") : undefined}
      keywords={folder.path}
      icon={{ source: Icon.Folder, tintColor: Color.Blue }}
      accessories={accessories}
      actions={
        <ActionPanel>
          {folder.url && (
            <Action.OpenInBrowser title="Open Folder in N8n" url={folder.url} />
          )}
          {folder.url && (
            <Action.CopyToClipboard
              title="Copy Folder URL"
              content={folder.url}
              shortcut={{ modifiers: ["cmd"], key: "c" }}
            />
          )}
          <Action
            title="Refresh"
            icon={Icon.ArrowClockwise}
            shortcut={{ modifiers: ["cmd"], key: "r" }}
            onAction={onRefresh}
          />
        </ActionPanel>
      }
    />
  );
});
