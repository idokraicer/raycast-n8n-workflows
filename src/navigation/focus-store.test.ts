import { describe, expect, it } from "vitest";
import { createFocusStore } from "./focus-store.js";

function memoryStorage(initial?: string) {
  const data = new Map<string, string>();
  if (initial !== undefined) data.set("focused-folder-id", initial);
  return {
    data,
    getItem: async (key: string) => data.get(key),
    setItem: async (key: string, value: string) => void data.set(key, value),
    removeItem: async (key: string) => void data.delete(key),
  };
}

describe("focus store", () => {
  it("loads once and shares one value with every subscriber", async () => {
    const storage = memoryStorage("lead");
    const store = createFocusStore(storage);
    expect(store.getSnapshot()).toEqual({ focusedId: null, loading: true });
    await store.load();
    expect(store.getSnapshot()).toEqual({ focusedId: "lead", loading: false });

    const seenA: (string | null)[] = [];
    const seenB: (string | null)[] = [];
    store.subscribe(() => seenA.push(store.getSnapshot().focusedId));
    store.subscribe(() => seenB.push(store.getSnapshot().focusedId));
    await store.setFocus("sales");
    expect(seenA).toEqual(["sales"]);
    expect(seenB).toEqual(["sales"]);
  });

  it("updates in memory before the write finishes and persists it", async () => {
    const storage = memoryStorage();
    const store = createFocusStore(storage);
    await store.load();
    const pending = store.setFocus("sales");
    expect(store.getSnapshot().focusedId).toBe("sales");
    await pending;
    expect(storage.data.get("focused-folder-id")).toBe("sales");

    await store.clearFocus();
    expect(store.getSnapshot().focusedId).toBeNull();
    expect(storage.data.has("focused-folder-id")).toBe(false);
  });

  it("reads the legacy JSON-encoded value written by useLocalStorage", async () => {
    const store = createFocusStore(memoryStorage(JSON.stringify("lead")));
    await store.load();
    expect(store.getSnapshot().focusedId).toBe("lead");
    const empty = createFocusStore(memoryStorage(JSON.stringify("")));
    await empty.load();
    expect(empty.getSnapshot().focusedId).toBeNull();
  });

  it("keeps the same snapshot object until something changes", async () => {
    const store = createFocusStore(memoryStorage("lead"));
    await store.load();
    expect(store.getSnapshot()).toBe(store.getSnapshot());
  });
});
