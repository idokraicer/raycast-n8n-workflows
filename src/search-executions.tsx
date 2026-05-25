import { Action, ActionPanel, Color, Icon, List } from "@raycast/api";
import { useState } from "react";
import { getInstanceUrl } from "./api/preferences.js";
import { useCatalogSync } from "./hooks/use-catalog-sync.js";
import { useWorkflowMap } from "./hooks/use-catalog-search.js";
import { useExecutionList } from "./hooks/use-execution-list.js";
import { formatDuration, formatTimestamp } from "./utils/format.js";
import { buildExecutionUrl, buildWorkflowUrl } from "./utils/url.js";

const STATUS_META: Record<string, { icon: Icon; color: Color; label: string }> =
  {
    success: { icon: Icon.CheckCircle, color: Color.Green, label: "Success" },
    error: { icon: Icon.XMarkCircle, color: Color.Red, label: "Error" },
    waiting: { icon: Icon.Clock, color: Color.Yellow, label: "Waiting" },
    running: { icon: Icon.CircleProgress, color: Color.Blue, label: "Running" },
    canceled: {
      icon: Icon.MinusCircle,
      color: Color.SecondaryText,
      label: "Canceled",
    },
    crashed: { icon: Icon.Warning, color: Color.Red, label: "Crashed" },
  };

function statusMeta(status: string) {
  return (
    STATUS_META[status] ?? {
      icon: Icon.Circle,
      color: Color.SecondaryText,
      label: status,
    }
  );
}

export default function SearchExecutions() {
  const [status, setStatus] = useState("all");
  const baseUrl = getInstanceUrl();
  const sync = useCatalogSync();
  const workflowMap = useWorkflowMap(sync.syncToken);
  const executions = useExecutionList({
    status: status === "all" ? undefined : status,
  });

  const isLoading =
    executions.isLoading || workflowMap.isLoading || sync.isSyncing;

  return (
    <List
      isLoading={isLoading}
      searchBarPlaceholder="Filter executions..."
      pagination={executions.pagination}
      searchBarAccessory={
        <List.Dropdown tooltip="Status" onChange={setStatus} storeValue>
          <List.Dropdown.Item title="All Statuses" value="all" />
          <List.Dropdown.Item title="Success" value="success" />
          <List.Dropdown.Item title="Error" value="error" />
          <List.Dropdown.Item title="Waiting" value="waiting" />
        </List.Dropdown>
      }
    >
      <List.EmptyView
        title={isLoading ? "Loading executions..." : "No executions"}
        description={
          isLoading
            ? undefined
            : "Check your n8n instance URL and API key in extension preferences."
        }
      />
      {(executions.data ?? []).map((execution) => {
        const meta = statusMeta(execution.status);
        const workflow = workflowMap.data?.[execution.workflowId];
        const workflowName = workflow?.name || execution.workflowId;
        const duration = formatDuration(
          execution.startedAt,
          execution.stoppedAt,
        );
        const accessories: List.Item.Accessory[] = [];
        if (duration) accessories.push({ text: duration });
        accessories.push({ tag: { value: meta.label, color: meta.color } });

        return (
          <List.Item
            key={execution.id}
            id={execution.id}
            title={workflowName}
            subtitle={formatTimestamp(execution.startedAt)}
            icon={{ source: meta.icon, tintColor: meta.color }}
            accessories={accessories}
            actions={
              <ActionPanel>
                <Action.OpenInBrowser
                  title="Open Execution in N8n"
                  url={buildExecutionUrl(
                    baseUrl,
                    execution.workflowId,
                    execution.id,
                  )}
                />
                <Action.OpenInBrowser
                  title="Open Workflow in N8n"
                  url={
                    workflow?.url ??
                    buildWorkflowUrl(baseUrl, execution.workflowId)
                  }
                  shortcut={{ modifiers: ["cmd"], key: "o" }}
                />
                <Action
                  title="Refresh"
                  icon={Icon.ArrowClockwise}
                  shortcut={{ modifiers: ["cmd"], key: "r" }}
                  onAction={() => {
                    executions.revalidate();
                    sync.resync();
                  }}
                />
              </ActionPanel>
            }
          />
        );
      })}
    </List>
  );
}
