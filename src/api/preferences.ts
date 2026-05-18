import { getPreferenceValues } from "@raycast/api";
import { N8nClient } from "./client.js";
import { N8nPreferences } from "./types.js";

export function getInstanceUrl(): string {
  return getPreferenceValues<N8nPreferences>()
    .instanceUrl.trim()
    .replace(/\/+$/, "");
}

export function getClient(): N8nClient {
  const prefs = getPreferenceValues<N8nPreferences>();
  return new N8nClient({ baseUrl: prefs.instanceUrl, apiKey: prefs.apiKey });
}

export interface InternalCredentials {
  email: string;
  password: string;
}

export function getInternalCredentials(): InternalCredentials | null {
  const prefs = getPreferenceValues<N8nPreferences>();
  const email = prefs.n8nEmail?.trim();
  const password = prefs.n8nPassword;
  if (!email || !password) return null;
  return { email, password };
}
