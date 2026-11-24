/** A clean top for a value axis: 1, 2, or 5 times a power of ten, at or above the largest value. */
export function axisTop(max: number): number {
  const power = 10 ** Math.floor(Math.log10(Math.max(max, 1)));
  return [1, 2, 5, 10].map((step) => step * power).find((top) => top >= max) ?? 10 * power;
}

/** "$350K", "1.2K", "$2M": short tick labels for an axis that reaches thousands. */
export function shortNumber(value: number, money = false): string {
  const sign = money ? "$" : "";
  if (value >= 1_000_000) return `${sign}${+(value / 1_000_000).toFixed(1)}M`;
  if (value >= 10_000) return `${sign}${Math.round(value / 1_000)}K`;
  return `${sign}${Math.round(value).toLocaleString("en-US")}`;
}
