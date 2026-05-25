import { Action, ActionPanel, Color, Icon, List } from "@raycast/api";
import { useState } from "react";
import { getInstanceUrl } from "../api/preferences.js";
import { WorkflowRow } from "../catalog/types.js";
import { useEagerExecutions } from "../hooks/use-eager-executions.js";
import {
  matchesQuery,
  parseExecutionQuery,
} from "../utils/execution-search.js";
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
  const [searchText, setSearchText] = useState("");
  const baseUrl = getInstanceUrl();
  const executions = useEagerExecutions({
    workflowId: workflow.id,
    status: status === "all" ? undefined : status,
  });

  const rows = executions.executions;
  const query = parseExecutionQuery(searchText);

  const visible = rows.filter((execution) => {
    const meta = statusMeta(execution.status);
    const metaText = [
      formatTimestamp(execution.startedAt),
      execution.mode,
      meta.label,
      execution.id,
    ].join(" ");
    return matchesQuery(query, metaText, executions.records.get(execution.id));
  });

  const loadedCount = rows.length;
  const searchable = executions.hydratedCount;
  const fullyReady = !executions.isLoading && searchable >= loadedCount;
  const placeholder = fullyReady
    ? `Filter ${loadedCount} executions · prefix > for trigger only`
    : `Loading ${searchable}/${loadedCount || "?"} executions...`;

  return (
    <List
      isLoading={executions.isLoading}
      filtering={false}
      onSearchTextChange={setSearchText}
      navigationTitle={workflow.name || workflow.id}
      searchBarPlaceholder={placeholder}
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
        title={
          executions.isLoading
            ? "Loading executions..."
            : query.term
              ? "No matching executions"
              : "No executions"
        }
        description={
          executions.isLoading
            ? `Loaded ${loadedCount} so far.`
            : query.term
              ? executions.hasMore
                ? `Searched ${loadedCount} most recent executions. Refresh to retry; older executions beyond this page cap are not loaded.`
                : `Searched all ${loadedCount} executions.`
              : "This workflow has no matching executions."
        }
      />
      {visible.map((execution) => {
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
