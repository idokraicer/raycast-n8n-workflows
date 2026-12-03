/**
 * Made-up n8n data for demo mode (Store screenshots). Every name, id and
 * address here is fictional; emails and hosts use example.com.
 *
 * Kept free of `@raycast/api` so vitest can import it.
 */
import { RawExecution, RawFolder, RawNode, RawWorkflow } from "../api/types.js";

export const DEMO_INSTANCE_URL = "https://n8n.example.com";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export interface DemoProject {
  id: string;
  name: string;
}

export const demoProjects: DemoProject[] = [
  { id: "Qm4tVx8LpR2nZc7K", name: "Operations" },
  { id: "Hd9sWb3YkN6eFj1T", name: "Marketing" },
];

const [OPS, MKT] = demoProjects;

export interface DemoFolder {
  id: string;
  name: string;
  projectId: string;
  parentFolderId: string | null;
}

export const demoFolders: DemoFolder[] = [
  {
    id: "fSa1esOps0000001",
    name: "Sales Ops",
    projectId: OPS.id,
    parentFolderId: null,
  },
  {
    id: "fLeadRout0000002",
    name: "Lead Routing",
    projectId: OPS.id,
    parentFolderId: "fSa1esOps0000001",
  },
  {
    id: "fSupport00000003",
    name: "Customer Support",
    projectId: OPS.id,
    parentFolderId: null,
  },
  {
    id: "fFinance00000004",
    name: "Finance",
    projectId: OPS.id,
    parentFolderId: null,
  },
  {
    id: "fInvoices0000005",
    name: "Invoices",
    projectId: OPS.id,
    parentFolderId: "fFinance00000004",
  },
  {
    id: "fInternal0000006",
    name: "Internal Tools",
    projectId: OPS.id,
    parentFolderId: null,
  },
  {
    id: "fCampaign0000007",
    name: "Campaigns",
    projectId: MKT.id,
    parentFolderId: null,
  },
];

type Trigger =
  | { kind: "webhook"; path: string; method: string }
  | { kind: "form"; path: string }
  | { kind: "chat"; webhookId: string }
  | { kind: "schedule" }
  | { kind: "manual" };

interface WorkflowSpec {
  id: string;
  name: string;
  projectId: string;
  folderId: string | null;
  active: boolean;
  archived?: boolean;
  tags: string[];
  trigger: Trigger;
  /** How long ago the workflow was last edited. */
  updatedAgoMs: number;
  /** Trigger payload used to make execution data searchable. */
  sample: Record<string, unknown>;
}

const workflowSpecs: WorkflowSpec[] = [
  {
    id: "Lp7qWm2XvB9rTk4N",
    name: "New lead → CRM + Slack alert",
    projectId: OPS.id,
    folderId: "fLeadRout0000002",
    active: true,
    tags: ["sales", "crm"],
    trigger: { kind: "webhook", path: "new-lead", method: "POST" },
    updatedAgoMs: 25 * MINUTE,
    sample: {
      email: "lead@example.com",
      company: "Example Co",
      source: "website",
    },
  },
  {
    id: "Rf3nYt8KcH1sDq6V",
    name: "Website form → lead enrichment",
    projectId: OPS.id,
    folderId: "fLeadRout0000002",
    active: true,
    tags: ["sales"],
    trigger: { kind: "form", path: "contact-us" },
    updatedAgoMs: 3 * HOUR,
    sample: { email: "hello@example.com", message: "Interested in a demo" },
  },
  {
    id: "Zx5cVb7NmA2sKj9P",
    name: "Round-robin lead assignment",
    projectId: OPS.id,
    folderId: "fLeadRout0000002",
    active: true,
    tags: ["sales"],
    trigger: { kind: "schedule" },
    updatedAgoMs: 2 * DAY,
    sample: { queue: "inbound", assigned: 4 },
  },
  {
    id: "Wd8gHj3KlQ5rTy1U",
    name: "Deal won → onboarding kickoff",
    projectId: OPS.id,
    folderId: "fSa1esOps0000001",
    active: true,
    tags: ["sales", "onboarding"],
    trigger: { kind: "webhook", path: "deal-won", method: "POST" },
    updatedAgoMs: 5 * HOUR,
    sample: { dealId: "D-1042", plan: "Business", owner: "sales@example.com" },
  },
  {
    id: "Ny2mBv6CxZ4lKp8R",
    name: "Weekly pipeline report",
    projectId: OPS.id,
    folderId: "fSa1esOps0000001",
    active: true,
    tags: ["reporting"],
    trigger: { kind: "schedule" },
    updatedAgoMs: 4 * DAY,
    sample: { week: 48, openDeals: 37, weightedValue: 182000 },
  },
  {
    id: "Ts9kLp1QwE7rYu3I",
    name: "Stale deal reminder",
    projectId: OPS.id,
    folderId: "fSa1esOps0000001",
    active: false,
    tags: ["sales"],
    trigger: { kind: "schedule" },
    updatedAgoMs: 12 * DAY,
    sample: { staleDays: 14, deals: 6 },
  },
  {
    id: "Ga4sDf6GhJ8kLz2X",
    name: "Support ticket triage (AI)",
    projectId: OPS.id,
    folderId: "fSupport00000003",
    active: true,
    tags: ["support", "ai"],
    trigger: { kind: "webhook", path: "ticket-intake", method: "POST" },
    updatedAgoMs: 45 * MINUTE,
    sample: {
      ticket: "T-5531",
      subject: "Cannot reset password",
      priority: "high",
    },
  },
  {
    id: "Cv1bNm3QwE5rTy7U",
    name: "Escalate urgent tickets to on-call",
    projectId: OPS.id,
    folderId: "fSupport00000003",
    active: true,
    tags: ["support"],
    trigger: { kind: "schedule" },
    updatedAgoMs: 1 * DAY,
    sample: { urgent: 2, oncall: "oncall@example.com" },
  },
  {
    id: "Io9pAs2DfG4hJk6L",
    name: "CSAT survey after ticket close",
    projectId: OPS.id,
    folderId: "fSupport00000003",
    active: true,
    tags: ["support"],
    trigger: { kind: "webhook", path: "ticket-closed", method: "POST" },
    updatedAgoMs: 6 * DAY,
    sample: { ticket: "T-5498", rating: 5 },
  },
  {
    id: "Zm8xCv5BnQ1wEr3T",
    name: "Help center chat assistant",
    projectId: OPS.id,
    folderId: "fSupport00000003",
    active: true,
    tags: ["support", "ai"],
    trigger: { kind: "chat", webhookId: "c3f1a9e2-help-center" },
    updatedAgoMs: 8 * HOUR,
    sample: { chatInput: "How do I export my invoices?" },
  },
  {
    id: "Yu6iOp8AsD2fGh4J",
    name: "Invoice PDF to accounting",
    projectId: OPS.id,
    folderId: "fInvoices0000005",
    active: true,
    tags: ["finance"],
    trigger: { kind: "webhook", path: "invoice-upload", method: "POST" },
    updatedAgoMs: 2 * HOUR,
    sample: { invoice: "INV-2026-0918", amount: 1240.5, currency: "EUR" },
  },
  {
    id: "Kl3zXc5VbN7mQw9E",
    name: "Overdue invoice reminders",
    projectId: OPS.id,
    folderId: "fInvoices0000005",
    active: true,
    tags: ["finance"],
    trigger: { kind: "schedule" },
    updatedAgoMs: 3 * DAY,
    sample: { overdue: 9, remindersSent: 9 },
  },
  {
    id: "Rt5yUi7OpA9sDf1G",
    name: "Payout reconciliation",
    projectId: OPS.id,
    folderId: "fFinance00000004",
    active: true,
    tags: ["finance"],
    trigger: { kind: "schedule" },
    updatedAgoMs: 1 * DAY + 4 * HOUR,
    sample: { payouts: 23, mismatches: 0 },
  },
  {
    id: "Hj2kLz4XcV6bNm8Q",
    name: "Monthly expense report",
    projectId: OPS.id,
    folderId: "fFinance00000004",
    active: false,
    tags: ["finance", "reporting"],
    trigger: { kind: "manual" },
    updatedAgoMs: 18 * DAY,
    sample: { month: "November", total: 18420 },
  },
  {
    id: "Pw1eRt3YuI5oPa7S",
    name: "Daily KPI digest",
    projectId: OPS.id,
    folderId: "fInternal0000006",
    active: true,
    tags: ["reporting"],
    trigger: { kind: "schedule" },
    updatedAgoMs: 10 * MINUTE,
    sample: { signups: 128, mrr: 48210, churnRate: 0.8 },
  },
  {
    id: "Df4gHj6KlZ8xCv0B",
    name: "Employee onboarding checklist",
    projectId: OPS.id,
    folderId: "fInternal0000006",
    active: true,
    tags: ["hr"],
    trigger: { kind: "form", path: "new-hire" },
    updatedAgoMs: 9 * DAY,
    sample: { role: "Account Executive", startDate: "2026-12-15" },
  },
  {
    id: "Nm9qWe1RtY3uIo5P",
    name: "Backup workflows to Git",
    projectId: OPS.id,
    folderId: "fInternal0000006",
    active: true,
    tags: ["devops"],
    trigger: { kind: "schedule" },
    updatedAgoMs: 15 * DAY,
    sample: { workflows: 23, commit: "a91f3c2" },
  },
  {
    id: "As3dFg5HjK7lZx9C",
    name: "Error notifier",
    projectId: OPS.id,
    folderId: "fInternal0000006",
    active: true,
    tags: ["devops"],
    trigger: { kind: "manual" },
    updatedAgoMs: 20 * DAY,
    sample: { channel: "#alerts", failedWorkflow: "Payout reconciliation" },
  },
  {
    id: "Vb6nMq8WeR0tYu2I",
    name: "Scratchpad: HTTP tests",
    projectId: OPS.id,
    folderId: null,
    active: false,
    tags: [],
    trigger: { kind: "manual" },
    updatedAgoMs: 6 * HOUR,
    sample: { url: "https://api.example.com/health", status: 200 },
  },
  {
    id: "Op4aSd6FgH8jKl0Z",
    name: "Old newsletter sync",
    projectId: OPS.id,
    folderId: null,
    active: false,
    archived: true,
    tags: ["marketing"],
    trigger: { kind: "schedule" },
    updatedAgoMs: 60 * DAY,
    sample: { subscribers: 0 },
  },
  {
    id: "Xc7vBn9MqW1eRt3Y",
    name: "Campaign UTM tracker",
    projectId: MKT.id,
    folderId: "fCampaign0000007",
    active: true,
    tags: ["marketing"],
    trigger: { kind: "webhook", path: "utm", method: "GET" },
    updatedAgoMs: 7 * HOUR,
    sample: { utm_source: "newsletter", utm_campaign: "winter-launch" },
  },
  {
    id: "Ui8oPa0SdF2gHj4K",
    name: "Newsletter signup → mailing list",
    projectId: MKT.id,
    folderId: "fCampaign0000007",
    active: true,
    tags: ["marketing"],
    trigger: { kind: "form", path: "newsletter" },
    updatedAgoMs: 2 * DAY,
    sample: { email: "reader@example.com", list: "Product updates" },
  },
  {
    id: "Lz5xCv7BnM9qWe1R",
    name: "Social post scheduler",
    projectId: MKT.id,
    folderId: "fCampaign0000007",
    active: false,
    tags: ["marketing"],
    trigger: { kind: "schedule" },
    updatedAgoMs: 11 * DAY,
    sample: { posts: 3, channel: "blog" },
  },
];

function triggerNode(trigger: Trigger): RawNode {
  switch (trigger.kind) {
    case "webhook":
      return {
        name: "Webhook",
        type: "n8n-nodes-base.webhook",
        webhookId: `wh-${trigger.path}`,
        parameters: { path: trigger.path, httpMethod: trigger.method },
      };
    case "form":
      return {
        name: "On form submission",
        type: "n8n-nodes-base.formTrigger",
        webhookId: `form-${trigger.path}`,
        parameters: { path: trigger.path, httpMethod: "POST" },
      };
    case "chat":
      return {
        name: "When chat message received",
        type: "@n8n/n8n-nodes-langchain.chatTrigger",
        webhookId: trigger.webhookId,
        parameters: { httpMethod: "POST" },
      };
    case "schedule":
      return {
        name: "Schedule Trigger",
        type: "n8n-nodes-base.scheduleTrigger",
      };
    case "manual":
      return {
        name: "When clicking ‘Execute workflow’",
        type: "n8n-nodes-base.manualTrigger",
      };
  }
}

function executionMode(trigger: Trigger): string {
  switch (trigger.kind) {
    case "webhook":
    case "form":
    case "chat":
      return "webhook";
    case "schedule":
      return "trigger";
    case "manual":
      return "manual";
  }
}

export interface DemoWorkflowMeta {
  workflow: RawWorkflow;
  folderId: string | null;
}

export function buildDemoWorkflows(now: number): DemoWorkflowMeta[] {
  return workflowSpecs.map((spec, index) => {
    const updatedAt = now - spec.updatedAgoMs;
    const createdAt = updatedAt - (30 + index * 7) * DAY;
    const trigger = triggerNode(spec.trigger);
    return {
      folderId: spec.folderId,
      workflow: {
        id: spec.id,
        name: spec.name,
        active: spec.active,
        isArchived: Boolean(spec.archived),
        triggerCount: spec.active && spec.trigger.kind !== "manual" ? 1 : 0,
        createdAt: new Date(createdAt).toISOString(),
        updatedAt: new Date(updatedAt).toISOString(),
        tags: spec.tags.map((name) => ({ id: `tag-${name}`, name })),
        nodes: [trigger, { name: "Code", type: "n8n-nodes-base.code" }],
        shared: [{ projectId: spec.projectId, role: "workflow:owner" }],
      },
    };
  });
}

export function buildDemoFolders(workflows: DemoWorkflowMeta[]): RawFolder[] {
  return demoFolders.map((folder) => {
    const project = demoProjects.find((p) => p.id === folder.projectId);
    return {
      id: folder.id,
      name: folder.name,
      parentFolderId: folder.parentFolderId,
      workflowCount: workflows.filter((w) => w.folderId === folder.id).length,
      subFolderCount: demoFolders.filter((f) => f.parentFolderId === folder.id)
        .length,
      homeProject: project
        ? { id: project.id, name: project.name, type: "team" }
        : null,
    };
  });
}

/** Per-execution status pattern, newest first; cycles for longer histories. */
const STATUS_PATTERN = [
  "success",
  "success",
  "error",
  "success",
  "success",
  "success",
  "waiting",
  "success",
  "error",
  "success",
];

/** Durations in ms, cycled per execution. */
const DURATION_PATTERN = [
  412, 1280, 860, 3400, 245, 9800, 1730, 640, 72_000, 2210, 530, 15_400,
];

export interface DemoExecution extends RawExecution {
  /** Data blob returned by GET /executions/:id?includeData=true. */
  payload: Record<string, unknown>;
  triggerName: string;
}

export function buildDemoExecutions(now: number): DemoExecution[] {
  const executions: Omit<DemoExecution, "id">[] = [];
  workflowSpecs.forEach((spec, index) => {
    if (spec.archived) return;
    const count = spec.active ? 6 + (index % 5) : 2;
    const interval =
      spec.trigger.kind === "schedule"
        ? 6 * HOUR + index * 7 * MINUTE
        : 37 * MINUTE + index * 11 * MINUTE;
    const mode = executionMode(spec.trigger);
    const triggerName = String(triggerNode(spec.trigger).name);
    for (let n = 0; n < count; n++) {
      const start = now - (4 + index * 3) * MINUTE - n * interval;
      let status = STATUS_PATTERN[(n + index) % STATUS_PATTERN.length];
      // One workflow is mid-run so the list shows a "Running" row.
      if (n === 0 && (index === 0 || index === 14)) status = "running";
      const finished = status === "success";
      const duration =
        DURATION_PATTERN[(n * 3 + index) % DURATION_PATTERN.length];
      const stoppedAt =
        status === "running" || status === "waiting"
          ? null
          : new Date(start + duration).toISOString();
      executions.push({
        status,
        mode: spec.active ? mode : "manual",
        finished,
        startedAt: new Date(start).toISOString(),
        stoppedAt,
        workflowId: spec.id,
        triggerName,
        payload: { ...spec.sample, receivedAt: new Date(start).toISOString() },
      });
    }
  });

  executions.sort(
    (a, b) => Date.parse(b.startedAt ?? "") - Date.parse(a.startedAt ?? ""),
  );
  const newestId = 48_213;
  return executions.map((execution, i) => ({
    ...execution,
    id: String(newestId - i * 3),
  }));
}

/** Shape matching n8n's `data` field on an execution fetched with includeData. */
export function buildExecutionData(execution: DemoExecution): unknown {
  return {
    resultData: {
      runData: {
        [execution.triggerName]: [
          {
            source: [null],
            data: { main: [[{ json: execution.payload }]] },
          },
        ],
        Code: [
          {
            source: [{ previousNode: execution.triggerName }],
            data: {
              main: [[{ json: { ok: execution.status === "success" } }]],
            },
          },
        ],
      },
    },
  };
}
