const DAY_MS = 24 * 60 * 60 * 1000;

export function toDateKey(date: Date): string {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

export function fromDateKey(key: string): Date {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function addDays(date: Date, amount: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + amount);
  return next;
}

export function startOfWeek(date: Date): Date {
  const day = date.getDay();
  const offset = day === 0 ? -6 : 1 - day;
  return addDays(new Date(date.getFullYear(), date.getMonth(), date.getDate()), offset);
}

export function toLocalDateTime(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${toDateKey(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}:00`;
}

export function formatDayLabel(key: string): string {
  const date = fromDateKey(key);
  const label = date.toLocaleDateString('fr-CA', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function formatMonthBadge(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date
    .toLocaleDateString('fr-CA', { month: 'short' })
    .replace('.', '')
    .toUpperCase();
}

export function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('fr-CA', { hour: '2-digit', minute: '2-digit' });
}

export function formatTimeRange(start: string, end: string | null): string {
  const startTime = formatTime(start);
  if (!end) return startTime;
  const endTime = formatTime(end);
  return toDateKey(new Date(start)) === toDateKey(new Date(end))
    ? `${startTime} – ${endTime}`
    : `${startTime} → ${endTime}`;
}

export function eachDayKey(startKey: string, endKey: string, limit = 31): string[] {
  const keys: string[] = [];
  let current = fromDateKey(startKey);
  const last = fromDateKey(endKey);

  while (current.getTime() <= last.getTime() && keys.length < limit) {
    keys.push(toDateKey(current));
    current = addDays(current, 1);
  }

  return keys;
}

export { DAY_MS };
