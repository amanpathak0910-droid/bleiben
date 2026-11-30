/** Date helpers (DateTime / intl DateFormat equivalents). All dates are local, day precision. */
export interface DateRange {
  start: Date;
  end: Date;
}

export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const WEEKDAYS_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function day(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}
export function today(): Date {
  return day(new Date());
}
export function addDays(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}
export function addMonths(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth() + n, 1);
}
export function sameDay(a: Date | null | undefined, b: Date | null | undefined) {
  return !!a && !!b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}
export function daysBetween(a: Date, b: Date): number {
  return Math.round((day(b).getTime() - day(a).getTime()) / 86400000);
}
export function daysInMonth(y: number, m: number) {
  return new Date(y, m + 1, 0).getDate();
}
/** Monday = 1 … Sunday = 7 (Dart weekday). */
export function weekday(d: Date) {
  const w = d.getDay();
  return w === 0 ? 7 : w;
}
const p2 = (n: number) => String(n).padStart(2, "0");
/** YYYY-MM-DD (API date format). */
export function ymd(d: Date): string {
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
}
/** Parses YYYY-MM-DD (or an ISO timestamp) to a local date; null when invalid. */
export function parseDate(s: string | null | undefined): Date | null {
  if (!s) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
}

/**
 * Small subset of intl DateFormat patterns: d, dd, MMM, MMMM, MM, y, yyyy,
 * EEE, EEEE, H, HH, h, mm, a. Quoted text in '…'.
 */
export function fmt(d: Date | null | undefined, pattern: string): string {
  if (!d) return "";
  const tokens = pattern.match(/'[^']*'|EEEE|EEE|MMMM|MMM|MM|M|yyyy|yy|y|dd|d|HH|H|hh|h|mm|ss|a|./g) ?? [];
  const wd = weekday(d) - 1;
  const fullWd = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  return tokens
    .map((t) => {
      switch (t) {
        case "EEEE":
          return fullWd[wd];
        case "EEE":
          return WEEKDAYS_SHORT[wd];
        case "MMMM":
          return MONTHS[d.getMonth()];
        case "MMM":
          return MONTHS_SHORT[d.getMonth()];
        case "MM":
          return p2(d.getMonth() + 1);
        case "M":
          return String(d.getMonth() + 1);
        case "yyyy":
        case "y":
          return String(d.getFullYear());
        case "yy":
          return String(d.getFullYear()).slice(-2);
        case "dd":
          return p2(d.getDate());
        case "d":
          return String(d.getDate());
        case "HH":
          return p2(d.getHours());
        case "H":
          return String(d.getHours());
        case "hh":
          return p2(d.getHours() % 12 || 12);
        case "h":
          return String(d.getHours() % 12 || 12);
        case "mm":
          return p2(d.getMinutes());
        case "ss":
          return p2(d.getSeconds());
        case "a":
          return d.getHours() < 12 ? "AM" : "PM";
        default:
          return t.startsWith("'") ? t.slice(1, -1) : t;
      }
    })
    .join("");
}

/** "Mon, 3 Mar 2025" (date picker boxes). */
export const fmtLong = (d: Date) => fmt(d, "EEE, d MMM y");
