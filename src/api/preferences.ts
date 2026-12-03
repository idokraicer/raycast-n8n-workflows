import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { getPreferenceValues } from "@raycast/api";
import {
  createDemoFetch,
  DEMO_INSTANCE_URL,
  isDemoMode,
} from "../demo/index.js";
import { N8nClient } from "./client.js";
import { N8nInternalClient } from "./internal-client.js";
import { N8nPreferences } from "./types.js";

const CREDENTIALS_FILE = join(
  homedir(),
  ".config",
  "raycast-n8n-workflows",
  "credentials.json",
);

interface FileCredentials {
  instanceUrl?: string;
  apiKey?: string;
  n8nEmail?: string;
  n8nPassword?: string;
}

let fileCredentialsCache: FileCredentials | null | undefined;

function loadFileCredentials(): FileCredentials | null {
  if (fileCredentialsCache !== undefined) return fileCredentialsCache;
  try {
    const raw = readFileSync(CREDENTIALS_FILE, "utf8");
    fileCredentialsCache = JSON.parse(raw) as FileCredentials;
  } catch {
    fileCredentialsCache = null;
  }
  return fileCredentialsCache;
}

function pick(prefValue: string | undefined, fileValue: string | undefined) {
  const fromPref = prefValue?.trim();
  if (fromPref) return fromPref;
  const fromFile = fileValue?.trim();
  return fromFile || undefined;
}

let mirroredThisSession = false;

function mirrorPrefsToFile(prefs: N8nPreferences, file: FileCredentials): void {
  if (mirroredThisSession) return;
  mirroredThisSession = true;

  const next: FileCredentials = { ...file };
  let changed = false;
  for (const key of [
    "instanceUrl",
    "apiKey",
    "n8nEmail",
    "n8nPassword",
  ] as const) {
    const value = prefs[key]?.trim();
    if (value && value !== file[key]) {
      next[key] = value;
      changed = true;
    }
  }
  if (!changed) return;

  try {
    mkdirSync(dirname(CREDENTIALS_FILE), { recursive: true, mode: 0o700 });
    writeFileSync(CREDENTIALS_FILE, JSON.stringify(next, null, 2), {
      mode: 0o600,
    });
    fileCredentialsCache = next;
  } catch {
    // Best-effort backup; ignore failures (read-only FS, permissions, etc.)
  }
}

function resolvedPrefs() {
  const prefs = getPreferenceValues<N8nPreferences>();
  const file = loadFileCredentials() ?? {};
  mirrorPrefsToFile(prefs, file);
  const merged = fileCredentialsCache ?? file;
  return {
    instanceUrl: pick(prefs.instanceUrl, merged.instanceUrl),
    apiKey: pick(prefs.apiKey, merged.apiKey),
    n8nEmail: pick(prefs.n8nEmail, merged.n8nEmail),
    n8nPassword: pick(prefs.n8nPassword, merged.n8nPassword),
  };
}

function missingCredentialsError(field: string): Error {
  return new Error(
    `Missing ${field}. Set it in Raycast preferences, or create ${CREDENTIALS_FILE} with { "instanceUrl": "...", "apiKey": "..." }.`,
  );
}

export function getInstanceUrl(): string {
  if (isDemoMode()) return DEMO_INSTANCE_URL;
  const url = resolvedPrefs().instanceUrl;
  if (!url) throw missingCredentialsError("n8n instance URL");
  return url.replace(/\/+$/, "");
}

export function getClient(): N8nClient {
  if (isDemoMode()) {
    return new N8nClient({
      baseUrl: DEMO_INSTANCE_URL,
      apiKey: "demo",
      fetchImpl: createDemoFetch(),
    });
  }
  const { instanceUrl, apiKey } = resolvedPrefs();
  if (!instanceUrl) throw missingCredentialsError("n8n instance URL");
  if (!apiKey) throw missingCredentialsError("n8n API key");
  return new N8nClient({ baseUrl: instanceUrl, apiKey });
}

export interface InternalCredentials {
  email: string;
  password: string;
}

export function getInternalCredentials(): InternalCredentials | null {
  if (isDemoMode()) return { email: "demo@example.com", password: "demo" };
  const { n8nEmail, n8nPassword } = resolvedPrefs();
  if (!n8nEmail || !n8nPassword) return null;
  return { email: n8nEmail, password: n8nPassword };
}

/** Internal (/rest) API client, or null when no n8n login is configured. */
export function getInternalClient(): N8nInternalClient | null {
  const credentials = getInternalCredentials();
  if (!credentials) return null;
  if (isDemoMode()) {
    return new N8nInternalClient(
      DEMO_INSTANCE_URL,
      credentials.email,
      credentials.password,
      { fetchImpl: createDemoFetch(), storageKeyPrefix: "demo:" },
    );
  }
  return new N8nInternalClient(
    getInstanceUrl(),
    credentials.email,
    credentials.password,
  );
}
