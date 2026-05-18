import { describe, expect, it } from "vitest";
import { formatDuration, formatTimestamp } from "./format.js";

describe("formatDuration", () => {
  it("returns '' when either timestamp is missing", () => {
    expect(formatDuration(null, "2026-05-18T10:00:01Z")).toBe("");
    expect(formatDuration("2026-05-18T10:00:00Z", null)).toBe("");
  });

  it("formats sub-second durations in ms", () => {
    expect(
      formatDuration("2026-05-18T10:00:00.000Z", "2026-05-18T10:00:00.450Z"),
    ).toBe("450ms");
  });

  it("formats seconds", () => {
    expect(
      formatDuration("2026-05-18T10:00:00.000Z", "2026-05-18T10:00:03.200Z"),
    ).toBe("3.2s");
  });

  it("formats minutes and seconds", () => {
    expect(
      formatDuration("2026-05-18T10:00:00.000Z", "2026-05-18T10:02:05.000Z"),
    ).toBe("2m 5s");
  });
});

describe("formatTimestamp", () => {
  it("returns '' for null", () => {
    expect(formatTimestamp(null)).toBe("");
  });

  it("returns a non-empty string for a valid timestamp", () => {
    expect(formatTimestamp("2026-05-18T10:00:00.000Z").length).toBeGreaterThan(
      0,
    );
  });
});
