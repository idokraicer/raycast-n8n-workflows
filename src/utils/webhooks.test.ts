import { describe, expect, it } from "vitest";
import { extractWebhooks } from "./webhooks.js";

describe("extractWebhooks", () => {
  it("returns [] when nodes is undefined", () => {
    expect(extractWebhooks(undefined, "https://n8n.example.com")).toEqual([]);
  });

  it("extracts a webhook node with explicit path and method", () => {
    const nodes = [
      {
        name: "Webhook",
        type: "n8n-nodes-base.webhook",
        parameters: { path: "my-hook", httpMethod: "post" },
      },
    ];
    expect(extractWebhooks(nodes, "https://n8n.example.com/")).toEqual([
      {
        node: "Webhook",
        method: "POST",
        path: "my-hook",
        productionUrl: "https://n8n.example.com/webhook/my-hook",
        testUrl: "https://n8n.example.com/webhook-test/my-hook",
      },
    ]);
  });

  it("treats a node with a webhookId as a webhook and defaults method to GET", () => {
    const nodes = [
      {
        name: "Form",
        type: "n8n-nodes-base.formTrigger",
        webhookId: "abc-123",
      },
    ];
    const result = extractWebhooks(nodes, "https://n8n.example.com");
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ method: "GET", path: "abc-123" });
  });

  it("ignores non-webhook nodes", () => {
    const nodes = [{ name: "Set", type: "n8n-nodes-base.set" }];
    expect(extractWebhooks(nodes, "https://n8n.example.com")).toEqual([]);
  });
});
