import { describe, expect, it } from "vitest";
import { editRecencyScore, frecencyScore, smartScore } from "./frecency.js";

const NOW = Date.parse("2026-05-18T12:00:00.000Z");
const hoursAgo = (h: number) => NOW - h * 3600_000;
const daysAgo = (d: number) => NOW - d * 24 * 3600_000;

describe("frecencyScore", () => {
  it("is 0 with no visits", () => {
    expect(frecencyScore([], NOW)).toBe(0);
  });

  it("weights a very recent visit highest", () => {
    expect(frecencyScore([hoursAgo(1)], NOW)).toBe(100);
  });

  it("weights an old visit lowest", () => {
    expect(frecencyScore([daysAgo(90)], NOW)).toBe(10);
  });

  it("sums multiple visits so frequency raises the score", () => {
    const oneRecent = frecencyScore([hoursAgo(1)], NOW);
    const threeRecent = frecencyScore(
      [hoursAgo(1), hoursAgo(2), hoursAgo(3)],
      NOW,
    );
    expect(threeRecent).toBeGreaterThan(oneRecent);
    expect(threeRecent).toBe(300);
  });
});

describe("editRecencyScore", () => {
  it("returns 0 for an unparseable date", () => {
    expect(editRecencyScore("not-a-date", NOW)).toBe(0);
  });

  it("scores a recently edited workflow highly", () => {
    expect(editRecencyScore(new Date(hoursAgo(2)).toISOString(), NOW)).toBe(
      100,
    );
  });
});

describe("smartScore", () => {
  it("blends frecency with half-weighted edit recency", () => {
    const score = smartScore(
      { updatedAt: new Date(hoursAgo(2)).toISOString() },
      [hoursAgo(1)],
      NOW,
    );
    expect(score).toBe(100 + 100 * 0.5);
  });

  it("ranks an often-opened workflow above a stale never-opened one", () => {
    const opened = smartScore(
      { updatedAt: new Date(daysAgo(60)).toISOString() },
      [hoursAgo(1), hoursAgo(5)],
      NOW,
    );
    const stale = smartScore(
      { updatedAt: new Date(daysAgo(60)).toISOString() },
      [],
      NOW,
    );
    expect(opened).toBeGreaterThan(stale);
  });
});
