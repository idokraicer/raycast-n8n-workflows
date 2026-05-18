import { describe, expect, it } from "vitest";
import {
  buildExecutionUrl,
  buildFolderUrl,
  buildWorkflowUrl,
  normalizeBaseUrl,
} from "./url.js";

describe("normalizeBaseUrl", () => {
  it("trims whitespace and trailing slashes", () => {
    expect(normalizeBaseUrl("  https://n8n.example.com/// ")).toBe(
      "https://n8n.example.com",
    );
  });
});

describe("buildWorkflowUrl", () => {
  it("builds a workflow URL", () => {
    expect(buildWorkflowUrl("https://n8n.example.com/", "abc123")).toBe(
      "https://n8n.example.com/workflow/abc123",
    );
  });
});

describe("buildExecutionUrl", () => {
  it("builds an execution URL", () => {
    expect(buildExecutionUrl("https://n8n.example.com", "wf1", "999")).toBe(
      "https://n8n.example.com/workflow/wf1/executions/999",
    );
  });
});

describe("buildFolderUrl", () => {
  it("builds a folder URL", () => {
    expect(buildFolderUrl("https://n8n.example.com", "proj1", "fold1")).toBe(
      "https://n8n.example.com/projects/proj1/folders/fold1/workflows",
    );
  });
});
