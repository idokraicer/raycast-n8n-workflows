import { RawNode } from "../api/types.js";
import { normalizeBaseUrl } from "./url.js";

export interface WebhookEntry {
  node: string;
  method: string;
  path: string;
  productionUrl: string;
  testUrl: string;
}

const WEBHOOK_NODE_TYPES = new Set([
  "n8n-nodes-base.webhook",
  "n8n-nodes-base.formTrigger",
  "@n8n/n8n-nodes-langchain.chatTrigger",
]);

function isWebhookNode(node: RawNode): boolean {
  return (
    (node.type !== undefined && WEBHOOK_NODE_TYPES.has(node.type)) ||
    typeof node.webhookId === "string"
  );
}

export function extractWebhooks(
  nodes: RawNode[] | undefined,
  baseUrl: string,
): WebhookEntry[] {
  if (!Array.isArray(nodes)) return [];
  const base = normalizeBaseUrl(baseUrl);
  const entries: WebhookEntry[] = [];
  for (const node of nodes) {
    if (!isWebhookNode(node)) continue;
    const params = node.parameters ?? {};
    const path = String(params.path ?? node.webhookId ?? "");
    const method = String(params.httpMethod ?? "GET").toUpperCase();
    entries.push({
      node: String(node.name ?? ""),
      method,
      path,
      productionUrl: `${base}/webhook/${path}`,
      testUrl: `${base}/webhook-test/${path}`,
    });
  }
  return entries;
}
