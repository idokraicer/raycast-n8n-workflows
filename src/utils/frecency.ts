const HOUR_MS = 3600_000;
const DAY_MS = 24 * HOUR_MS;

const AGE_BUCKETS: ReadonlyArray<readonly [number, number]> = [
  [4 * HOUR_MS, 100],
  [DAY_MS, 80],
  [3 * DAY_MS, 60],
  [7 * DAY_MS, 40],
  [30 * DAY_MS, 20],
];

const OLDEST_WEIGHT = 10;
const EDIT_RECENCY_WEIGHT = 0.5;

function ageWeight(ageMs: number): number {
  if (ageMs < 0) return AGE_BUCKETS[0][1];
  for (const [maxAge, weight] of AGE_BUCKETS) {
    if (ageMs < maxAge) return weight;
  }
  return OLDEST_WEIGHT;
}

export function frecencyScore(
  visitTimestamps: number[],
  now: number = Date.now(),
): number {
  return visitTimestamps.reduce((sum, ts) => sum + ageWeight(now - ts), 0);
}

export function editRecencyScore(
  updatedAt: string,
  now: number = Date.now(),
): number {
  const ts = Date.parse(updatedAt);
  if (Number.isNaN(ts)) return 0;
  return ageWeight(now - ts);
}

export function smartScore(
  workflow: { updatedAt: string },
  visitTimestamps: number[],
  now: number = Date.now(),
): number {
  return (
    frecencyScore(visitTimestamps, now) +
    editRecencyScore(workflow.updatedAt, now) * EDIT_RECENCY_WEIGHT
  );
}
