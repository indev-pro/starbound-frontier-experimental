const BASE_EPOCH_MS = Date.UTC(2026, 0, 1);
const MS_PER_DAY = 86_400_000;

export function formatGameDate(day: number): string {
  const safeDay = Math.max(1, Math.floor(day));
  const d = new Date(BASE_EPOCH_MS + (safeDay - 1) * MS_PER_DAY);
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth() + 1;
  const date = d.getUTCDate();
  return `${month}-${date}-${year}`;
}

export function formatGameDateWithDay(day: number): string {
  return `${formatGameDate(day)} Day ${day}`;
}
