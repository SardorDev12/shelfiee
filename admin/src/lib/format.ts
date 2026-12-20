export function timeAgo(iso: string, now = Date.now()): string {
  const seconds = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (seconds < 60) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? '1 day ago' : `${days} days ago`;
}

/** TODAY / YESTERDAY / a date, for grouping the audit log. */
export function dayLabel(iso: string, now = new Date()): string {
  const date = new Date(iso);
  const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diff = Math.round((startOf(now) - startOf(date)) / 86_400_000);
  if (diff <= 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  return date.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
}

export function initials(name: string): string {
  const trimmed = name.trim();
  return trimmed ? trimmed[0].toUpperCase() : '?';
}

export function errorMessage(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}

export function money(value: number | null): string {
  return value == null ? '' : `${value.toLocaleString('en-US').replace(/,/g, ' ')} soʻm`;
}

/** "wrong_info" → "Wrong info". */
export function humanize(value: string): string {
  const text = value.replace(/[_-]+/g, ' ').trim();
  return text ? text[0].toUpperCase() + text.slice(1) : text;
}

/** "1,284 users in total · showing 50+" for the line under a list's title. */
export function countLine(noun: string, total: number | null, shown: number | null, more: boolean): string {
  const parts: string[] = [];
  if (total != null) parts.push(`${total.toLocaleString()} ${noun} in total`);
  if (shown != null) parts.push(`showing ${shown.toLocaleString()}${more ? '+' : ''}`);
  return parts.join(' · ');
}

/** A Telegram sign-in has a made-up address (tg_<id>@telegram.local): show "Telegram <id>" instead of it. */
export function displayEmail(email: string | null | undefined): string {
  const match = /^tg_(\d+)@telegram\.local$/.exec(email ?? '');
  return match ? `Telegram ${match[1]}` : (email ?? '');
}
