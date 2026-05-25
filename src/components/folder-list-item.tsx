import { Action, ActionPanel, Color, Icon, List } from "@raycast/api";
import { memo } from "react";
import { FolderRow } from "../catalog/types.js";

export const FolderListItem = memo(function FolderListItem({
  folder,
  isFocused,
  onToggleFocus,
  onRefresh,
}: {
  folder: FolderRow;
  isFocused: boolean;
  onToggleFocus: () => void;
  onRefresh: () => void;
}) {
  const accessories: List.Item.Accessory[] = [];
  if (isFocused) {
    accessories.push({ tag: { value: "Focused", color: Color.Green } });
  }
  accessories.push({
    text: `${folder.workflowCount} workflow${folder.workflowCount === 1 ? "" : "s"}`,
  });
  if (folder.projectName) {
    accessories.push({
      tag: { value: folder.projectName, color: Color.Purple },
    });
  }

  return (
    <List.Item
      id={folder.id}
      title={folder.name}
      subtitle={folder.path.length > 1 ? folder.path.join(" / ") : undefined}
      keywords={folder.path}
      icon={{
        source: isFocused ? Icon.Eye : Icon.Folder,
        tintColor: isFocused ? Color.Green : Color.Blue,
      }}
      accessories={accessories}
      actions={
        <ActionPanel>
          <Action
            title={isFocused ? "Exit Folder Focus" : "Focus This Folder"}
            icon={isFocused ? Icon.XMarkCircle : Icon.Eye}
            onAction={onToggleFocus}
          />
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
