import {
  Action,
  ActionPanel,
  Clipboard,
  Color,
  Icon,
  Keyboard,
  List,
  showToast,
  Toast,
} from "@raycast/api";
import { memo, ReactNode } from "react";
import { WorkflowRow } from "../catalog/types.js";
import { ExecutionsView } from "./executions-view.js";

export const WorkflowListItem = memo(function WorkflowListItem({
  workflow,
  isPinned,
  onTogglePin,
  onVisit,
  onRefresh,
  focusedFolderName,
  onUnfocusFolder,
  archivedToggle,
}: {
  workflow: WorkflowRow;
  isPinned: boolean;
  onTogglePin: () => void;
  onVisit: () => void;
  onRefresh: () => void;
  focusedFolderName?: string;
  onUnfocusFolder?: () => void;
  archivedToggle?: ReactNode;
}) {
  const webhook = workflow.webhooks[0];

  const statusIcon = workflow.isArchived
    ? { source: Icon.Tray, tintColor: Color.SecondaryText }
    : workflow.active
      ? { source: Icon.CircleFilled, tintColor: Color.Green }
      : { source: Icon.CircleDisabled, tintColor: Color.SecondaryText };

  const accessories: List.Item.Accessory[] = [];
  if (isPinned) {
    accessories.push({ icon: { source: Icon.Star, tintColor: Color.Yellow } });
  }
  if (workflow.folderName) {
    accessories.push({
      icon: { source: Icon.Folder, tintColor: Color.Blue },
      tooltip: workflow.folderName,
    });
  }
  for (const tag of workflow.tags.slice(0, 3)) {
    accessories.push({ tag });
  }
  if (workflow.isArchived) {
    accessories.push({
      tag: { value: "Archived", color: Color.SecondaryText },
    });
  }

  async function copyWebhookUrl() {
    if (!webhook) {
      await showToast({
        style: Toast.Style.Failure,
        title: "This workflow has no webhook",
      });
      return;
    }
    await Clipboard.copy(webhook.productionUrl);
    await showToast({
      style: Toast.Style.Success,
      title: "Webhook URL copied",
    });
  }

  return (
    <List.Item
      id={workflow.id}
      title={workflow.name || "(untitled workflow)"}
      subtitle={workflow.folderName ?? workflow.id}
      keywords={webhook ? [webhook.path] : undefined}
      icon={statusIcon}
      accessories={accessories}
      actions={
        <ActionPanel>
          <Action.OpenInBrowser
            title="Open in N8n"
            url={workflow.url}
            onOpen={onVisit}
          />
          <Action.Push
            title="View Executions"
            icon={Icon.Clock}
            shortcut={{ key: "tab", modifiers: [] }}
            target={<ExecutionsView workflow={workflow} />}
            onPush={onVisit}
          />
          <Action
            title={isPinned ? "Unpin Workflow" : "Pin Workflow"}
            icon={isPinned ? Icon.StarDisabled : Icon.Star}
            shortcut={Keyboard.Shortcut.Common.Pin}
            onAction={onTogglePin}
          />
          {onUnfocusFolder && (
            <Action
              title={`Exit Folder Focus${focusedFolderName ? ` (${focusedFolderName})` : ""}`}
              icon={Icon.XMarkCircle}
              shortcut={{ modifiers: ["cmd", "shift"], key: "f" }}
              onAction={onUnfocusFolder}
            />
          )}
          <Action.CopyToClipboard
            title="Copy Workflow URL"
            content={workflow.url}
            shortcut={{ modifiers: ["cmd"], key: "c" }}
          />
          {webhook && (
            <Action
              title="Copy Webhook URL"
              icon={Icon.Link}
              shortcut={{ modifiers: ["cmd", "shift"], key: "c" }}
              onAction={copyWebhookUrl}
            />
          )}
          <Action
            title="Refresh"
            icon={Icon.ArrowClockwise}
            shortcut={{ modifiers: ["cmd"], key: "r" }}
            onAction={onRefresh}
          />
          {archivedToggle}
        </ActionPanel>
      }
    />
  );
});
