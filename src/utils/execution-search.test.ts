import { describe, expect, it } from "vitest";
import {
  MAX_DATA_TEXT,
  extractDataText,
  extractTriggerText,
  matchesQuery,
  parseExecutionQuery,
} from "./execution-search.js";

describe("parseExecutionQuery", () => {
  it("treats no prefix as an 'any' search (metadata + all node data)", () => {
    expect(parseExecutionQuery("hello")).toEqual({
      mode: "any",
      term: "hello",
    });
  });

  it("treats a '>' prefix as a trigger-only search", () => {
    expect(parseExecutionQuery(">hello")).toEqual({
      mode: "trigger",
      term: "hello",
    });
  });

  it("lowercases and trims the term around the prefix", () => {
    expect(parseExecutionQuery("  >  Hello World ")).toEqual({
      mode: "trigger",
      term: "hello world",
    });
  });

  it("returns an empty term when only a prefix is typed", () => {
    expect(parseExecutionQuery(">")).toEqual({ mode: "trigger", term: "" });
  });

  it("returns 'any' mode with an empty term for empty input", () => {
    expect(parseExecutionQuery("")).toEqual({ mode: "any", term: "" });
  });
});

describe("extractTriggerText", () => {
  it("collects json keys and values from the trigger node only", () => {
    const data = {
      resultData: {
        runData: {
          Webhook: [
            {
              source: [null],
              data: { main: [[{ json: { email: "a@b.com" } }]] },
            },
          ],
          "Set Field": [
            {
              source: [{ previousNode: "Webhook" }],
              data: { main: [[{ json: { secret: "xyz" } }]] },
            },
          ],
        },
      },
    };
    const text = extractTriggerText(data);
    expect(text).toContain("email");
    expect(text).toContain("a@b.com");
    expect(text).not.toContain("xyz");
  });

  it("falls back to the first node when no trigger source is found", () => {
    const data = {
      resultData: {
        runData: {
          "First Node": [
            {
              source: [{ previousNode: "X" }],
              data: { main: [[{ json: { hi: "there" } }]] },
            },
          ],
        },
      },
    };
    expect(extractTriggerText(data)).toContain("there");
  });

  it("returns an empty string when there is no run data", () => {
    expect(extractTriggerText({})).toBe("");
    expect(extractTriggerText(undefined)).toBe("");
  });

  it("parses a JSON-encoded data string", () => {
    const data = JSON.stringify({
      resultData: {
        runData: {
          Trigger: [
            { source: [null], data: { main: [[{ json: { ping: "pong" } }]] } },
          ],
        },
      },
    });
    expect(extractTriggerText(data)).toContain("pong");
  });

  it("lowercases collected keys and values", () => {
    const data = {
      resultData: {
        runData: {
          Trigger: [
            {
              source: [null],
              data: { main: [[{ json: { Name: "ALICE" } }]] },
            },
          ],
        },
      },
    };
    const text = extractTriggerText(data);
    expect(text).toContain("alice");
    expect(text).toContain("name");
  });
});

describe("extractDataText", () => {
  it("collects json from every node", () => {
    const data = {
      resultData: {
        runData: {
          Webhook: [
            {
              source: [null],
              data: { main: [[{ json: { email: "a@b.com" } }]] },
            },
          ],
          "Set Field": [
            {
              source: [{ previousNode: "Webhook" }],
              data: { main: [[{ json: { secret: "xyz" } }]] },
            },
          ],
        },
      },
    };
    const text = extractDataText(data);
    expect(text).toContain("a@b.com");
    expect(text).toContain("xyz");
  });

  it("collects deeply nested json values", () => {
    const data = {
      resultData: {
        runData: {
          Trigger: [
            {
              source: [null],
              data: {
                main: [[{ json: { user: { profile: { city: "berlin" } } } }]],
              },
            },
          ],
        },
      },
    };
    expect(extractDataText(data)).toContain("berlin");
  });

  it("returns an empty string when there is no run data", () => {
    expect(extractDataText({})).toBe("");
  });

  it("caps the result at MAX_DATA_TEXT", () => {
    const big = "x".repeat(MAX_DATA_TEXT * 2);
    const data = {
      resultData: {
        runData: {
          Trigger: [
            { source: [null], data: { main: [[{ json: { blob: big } }]] } },
          ],
        },
      },
    };
    expect(extractDataText(data).length).toBeLessThanOrEqual(MAX_DATA_TEXT);
  });
});

describe("matchesQuery", () => {
  const record = {
    id: "1",
    triggerText: "trigger payload here",
    dataText: "all node data here",
  };

  it("matches metadata in 'any' mode without needing hydration", () => {
    expect(
      matchesQuery(
        { mode: "any", term: "success" },
        "2026 success manual",
        undefined,
      ),
    ).toBe(true);
  });

  it("matches node data in 'any' mode when hydrated", () => {
    expect(
      matchesQuery({ mode: "any", term: "node data" }, "meta", record),
    ).toBe(true);
  });

  it("does not match data terms in 'any' mode until hydrated", () => {
    expect(
      matchesQuery({ mode: "any", term: "node data" }, "meta", undefined),
    ).toBe(false);
  });

  it("matches trigger text in trigger mode", () => {
    expect(
      matchesQuery({ mode: "trigger", term: "payload" }, "meta", record),
    ).toBe(true);
    expect(
      matchesQuery({ mode: "trigger", term: "node data" }, "meta", record),
    ).toBe(false);
  });

  it("returns false in trigger mode when the record is not hydrated", () => {
    expect(
      matchesQuery({ mode: "trigger", term: "payload" }, "meta", undefined),
    ).toBe(false);
  });

  it("matches via Hebrew-layout transliteration of the term", () => {
    // "פשטךםשג" typed on a Hebrew keyboard layout is "payload" on QWERTY
    expect(
      matchesQuery(
        { mode: "any", term: "פשטךםשג" },
        "meta with payload",
        undefined,
      ),
    ).toBe(true);
    expect(
      matchesQuery({ mode: "trigger", term: "פשטךםשג" }, "meta", record),
    ).toBe(true);
  });

  it("matches everything when the term is empty", () => {
    expect(matchesQuery({ mode: "trigger", term: "" }, "meta", undefined)).toBe(
      true,
    );
    expect(matchesQuery({ mode: "any", term: "" }, "meta", undefined)).toBe(
      true,
    );
  });
});
