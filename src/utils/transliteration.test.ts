import { describe, expect, it } from "vitest";
import { hebrewToQwerty, queryVariants } from "./transliteration.js";

describe("hebrewToQwerty", () => {
  it("maps Hebrew-layout characters to their QWERTY keys", () => {
    expect(hebrewToQwerty("דשךקד")).toBe("sales");
  });

  it("maps final-form letters to their own keys", () => {
    // עמדקבםמ -> "gnscon"? sanity-check each final form directly
    expect(hebrewToQwerty("ם")).toBe("o");
    expect(hebrewToQwerty("ן")).toBe("i");
    expect(hebrewToQwerty("ך")).toBe("l");
    expect(hebrewToQwerty("ף")).toBe(";");
    expect(hebrewToQwerty("ץ")).toBe(".");
  });

  it("leaves non-Hebrew characters untouched", () => {
    expect(hebrewToQwerty("abc 123")).toBe("abc 123");
    expect(hebrewToQwerty("דשךקד sync")).toBe("sales sync");
  });

  it("returns empty string for empty input", () => {
    expect(hebrewToQwerty("")).toBe("");
  });
});

describe("queryVariants", () => {
  it("returns just the query when transliteration is a no-op", () => {
    expect(queryVariants("sales")).toEqual(["sales"]);
  });

  it("returns the query plus its transliteration for Hebrew input", () => {
    expect(queryVariants("דשךקד")).toEqual(["דשךקד", "sales"]);
  });

  it("returns an empty list for an empty query", () => {
    expect(queryVariants("")).toEqual([]);
  });
});
