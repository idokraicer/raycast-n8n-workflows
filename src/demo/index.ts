import { environment } from "@raycast/api";
import { demoModeEnabled } from "./flag.js";

export { createDemoFetch } from "./fetch.js";
export { DEMO_INSTANCE_URL } from "./fixtures.js";

/**
 * True only in a `ray develop` build with `<supportPath>/demo-mode` present.
 * Demo mode serves made-up data for Store screenshots; see README.
 */
export function isDemoMode(): boolean {
  try {
    return demoModeEnabled(environment);
  } catch {
    return false;
  }
}
