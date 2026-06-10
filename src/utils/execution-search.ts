import { queryVariants } from "./transliteration.js";

export type SearchMode = "any" | "trigger";

export interface ParsedQuery {
  mode: SearchMode;
  term: string;
}

export interface ExecutionSearchRecord {
  id: string;
  triggerText: string;
  dataText: string;
}

export const MAX_DATA_TEXT = 48 * 1024;
export const TRIGGER_PREFIX = ">";

export function parseExecutionQuery(raw: string): ParsedQuery {
  const trimmed = raw.trim();
  if (trimmed.startsWith(TRIGGER_PREFIX)) {
    return {
      mode: "trigger",
      term: trimmed.slice(TRIGGER_PREFIX.length).trim().toLowerCase(),
    };
  }
  return { mode: "any", term: trimmed.toLowerCase() };
}

/**
 * Default ("any") mode matches metadata or any node data. If the execution
 * hasn't been hydrated yet, it falls back to metadata-only so visible rows
 * never silently disappear just because their payload is still loading.
 * Trigger mode requires hydration — callers should signal pending hydration
 * in the UI so a "no results" state stays trustworthy.
 */
export function matchesQuery(
  query: ParsedQuery,
  metaText: string,
  record: ExecutionSearchRecord | undefined,
): boolean {
  if (!query.term) return true;
  const terms = queryVariants(query.term);
  const meta = metaText.toLowerCase();
  if (query.mode === "trigger") {
    if (!record) return false;
    return terms.some((t) => record.triggerText.includes(t));
  }
  if (terms.some((t) => meta.includes(t))) return true;
  if (!record) return false;
  return terms.some((t) => record.dataText.includes(t));
}

/**
 * Accumulates lowercased tokens up to a hard character budget. Once full it
 * silently drops further tokens, so callers can stop walking large blobs early.
 */
class TextSink {
  private parts: string[] = [];
  private length = 0;
  full = false;

  constructor(private readonly max: number) {}

  add(token: string): void {
    if (this.full || !token) return;
    const lower = token.toLowerCase();
    this.parts.push(lower);
    this.length += lower.length + 1;
    if (this.length >= this.max) this.full = true;
  }

  toString(): string {
    const joined = this.parts.join(" ");
    return joined.length > this.max ? joined.slice(0, this.max) : joined;
  }
}

function asObject(data: unknown): Record<string, unknown> | undefined {
  if (typeof data === "string") {
    try {
      return asObject(JSON.parse(data));
    } catch {
      return undefined;
    }
  }
  if (data && typeof data === "object" && !Array.isArray(data)) {
    return data as Record<string, unknown>;
  }
  return undefined;
}

function getRunData(data: unknown): Record<string, unknown> | undefined {
  const resultData = asObject(asObject(data)?.resultData);
  return asObject(resultData?.runData);
}

function isTriggerRun(runs: unknown): boolean {
  if (!Array.isArray(runs) || runs.length === 0) return false;
  const source = asObject(runs[0])?.source;
  if (!Array.isArray(source)) return false;
  return source.every((entry) => entry === null || entry === undefined);
}

function findTriggerNode(runData: Record<string, unknown>): string | undefined {
  const keys = Object.keys(runData);
  for (const key of keys) {
    if (isTriggerRun(runData[key])) return key;
  }
  return keys[0];
}

function walkJson(value: unknown, sink: TextSink): void {
  if (sink.full || value === null || value === undefined) return;
  const type = typeof value;
  if (type === "string") {
    sink.add(value as string);
    return;
  }
  if (type === "number" || type === "boolean") {
    sink.add(String(value));
    return;
  }
  if (Array.isArray(value)) {
    for (const entry of value) {
      walkJson(entry, sink);
      if (sink.full) return;
    }
    return;
  }
  if (type === "object") {
    for (const [key, child] of Object.entries(
      value as Record<string, unknown>,
    )) {
      sink.add(key);
      walkJson(child, sink);
      if (sink.full) return;
    }
  }
}

function collectNodeJson(runs: unknown, sink: TextSink): void {
  if (!Array.isArray(runs)) return;
  for (const run of runs) {
    const main = asObject(asObject(run)?.data)?.main;
    if (!Array.isArray(main)) continue;
    for (const output of main) {
      if (!Array.isArray(output)) continue;
      for (const item of output) {
        const itemObj = asObject(item);
        if (itemObj && "json" in itemObj) walkJson(itemObj.json, sink);
        if (sink.full) return;
      }
    }
  }
}

export function extractTriggerText(data: unknown): string {
  const runData = getRunData(data);
  if (!runData) return "";
  const triggerNode = findTriggerNode(runData);
  if (!triggerNode) return "";
  const sink = new TextSink(MAX_DATA_TEXT);
  collectNodeJson(runData[triggerNode], sink);
  return sink.toString();
}

export function extractDataText(data: unknown): string {
  const runData = getRunData(data);
  if (!runData) return "";
  const sink = new TextSink(MAX_DATA_TEXT);
  for (const key of Object.keys(runData)) {
    collectNodeJson(runData[key], sink);
    if (sink.full) break;
  }
  return sink.toString();
}
