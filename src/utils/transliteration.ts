/**
 * Hebrew keyboard layout -> QWERTY mapping, so a query typed while the
 * keyboard was accidentally left on Hebrew (e.g. "דשךקד") still matches the
 * intended English text ("sales"). Final-form letters map to their own keys.
 */
const HEBREW_TO_QWERTY: Record<string, string> = {
  א: "t",
  ב: "c",
  ג: "d",
  ד: "s",
  ה: "v",
  ו: "u",
  ז: "z",
  ח: "j",
  ט: "y",
  י: "h",
  כ: "f",
  ך: "l",
  ל: "k",
  מ: "n",
  ם: "o",
  נ: "b",
  ן: "i",
  ס: "x",
  ע: "g",
  פ: "p",
  ף: ";",
  צ: "m",
  ץ: ".",
  ק: "e",
  ר: "r",
  ש: "a",
  ת: ",",
};

export function hebrewToQwerty(text: string): string {
  let result = "";
  for (const char of text) {
    result += HEBREW_TO_QWERTY[char] ?? char;
  }
  return result;
}

/**
 * Expands a (lowercased) query into the list of terms to match against:
 * the query itself, plus its Hebrew-layout transliteration when they differ.
 */
export function queryVariants(query: string): string[] {
  if (!query) return [];
  const transliterated = hebrewToQwerty(query);
  return transliterated === query ? [query] : [query, transliterated];
}
