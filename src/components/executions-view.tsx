import { Action, ActionPanel, Color, Icon, List } from "@raycast/api";
import { useState } from "react";
import { getInstanceUrl } from "../api/preferences.js";
import { WorkflowRow } from "../catalog/types.js";
import { useExecutionList } from "../hooks/use-execution-list.js";
import { formatDuration, formatTimestamp } from "../utils/format.js";
import { buildExecutionUrl } from "../utils/url.js";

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

export function ExecutionsView({ workflow }: { workflow: WorkflowRow }) {
  const [status, setStatus] = useState("all");
  const baseUrl = getInstanceUrl();
  const executions = useExecutionList({
    workflowId: workflow.id,
    status: status === "all" ? undefined : status,
  });

  return (
    <List
      isLoading={executions.isLoading}
      navigationTitle={workflow.name || workflow.id}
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
        title={executions.isLoading ? "Loading executions..." : "No executions"}
        description={
          executions.isLoading
            ? undefined
            : "This workflow has no matching executions."
        }
      />
      {(executions.data ?? []).map((execution) => {
        const meta = statusMeta(execution.status);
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
            title={
              formatTimestamp(execution.startedAt) ||
              `Execution ${execution.id}`
            }
            subtitle={execution.mode}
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
                  url={workflow.url}
                  shortcut={{ modifiers: ["cmd"], key: "o" }}
                />
                <Action
                  title="Refresh"
                  icon={Icon.ArrowClockwise}
                  shortcut={{ modifiers: ["cmd"], key: "r" }}
                  onAction={executions.revalidate}
                />
              </ActionPanel>
            }
          />
        );
      })}
    </List>
  );
}
