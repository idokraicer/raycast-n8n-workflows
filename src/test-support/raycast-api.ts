/**
 * Minimal in-memory stand-in for `@raycast/api`, used only under vitest.
 * vitest.config.ts aliases `@raycast/api` to this file so tests can run
 * without the Raycast runtime.
 */
const store = new Map<string, string>();

export const LocalStorage = {
  getItem: async (key: string): Promise<string | undefined> => store.get(key),
  setItem: async (key: string, value: string): Promise<void> => {
    store.set(key, value);
  },
  removeItem: async (key: string): Promise<void> => {
    store.delete(key);
  },
  clear: async (): Promise<void> => {
    store.clear();
  },
};
