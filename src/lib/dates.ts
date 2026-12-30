// The shop runs on Indian time, wherever the server is.
const IST_MS = 5.5 * 60 * 60 * 1000;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const pad = (n: number) => String(n).padStart(2, "0");
const inIndia = (date: Date) => new Date(date.getTime() + IST_MS);

// "2026-12-29"
export const dayOf = (date: Date) => inIndia(date).toISOString().slice(0, 10);
// "2026-12"
export const monthOf = (date: Date) => dayOf(date).slice(0, 7);

const startOf = (day: string) => new Date(new Date(`${day}T00:00:00Z`).getTime() - IST_MS);

export function dayRange(day: string) {
  const start = startOf(day);
  return { start, end: new Date(start.getTime() + 24 * 60 * 60 * 1000) };
}

export function monthRange(month: string) {
  const [year, number] = month.split("-").map(Number);
  const next = number === 12 ? `${year + 1}-01` : `${year}-${pad(number + 1)}`;
  return { start: startOf(`${month}-01`), end: startOf(`${next}-01`) };
}

export const isDay = (text: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(Date.parse(text)) && new Date(text).toISOString().startsWith(text);
export const isMonth = (text: string) => /^20\d{2}-(0[1-9]|1[0-2])$/.test(text);

export function formatDay(day: string) {
  const [year, month, date] = day.split("-").map(Number);
  return `${date} ${MONTHS[month - 1]} ${year}`;
}
export const formatDate = (date: Date) => formatDay(dayOf(date));
export function formatTime(date: Date) {
  const d = inIndia(date);
  const hour = d.getUTCHours();
  return `${hour % 12 || 12}:${pad(d.getUTCMinutes())} ${hour < 12 ? "am" : "pm"}`;
}
export function formatMonth(month: string) {
  const [year, number] = month.split("-").map(Number);
  return `${MONTHS[number - 1]} ${year}`;
}

// Expiry is kept as one number, such as 202808, so it can be compared and sorted.
// A medicine can be sold until the last day of its expiry month.
export const expiryNow = (date: Date) => Number(monthOf(date).replace("-", ""));

export function addMonths(expiry: number, count: number) {
  const total = Math.floor(expiry / 100) * 12 + (expiry % 100) - 1 + count;
  return Math.floor(total / 12) * 100 + (total % 12) + 1;
}

export const formatExpiry = (expiry: number) => `${MONTHS[(expiry % 100) - 1]} ${Math.floor(expiry / 100)}`;
// For form fields: "08/2028"
export const expiryInput = (expiry: number) => `${pad(expiry % 100)}/${Math.floor(expiry / 100)}`;

// Reads 08/2028, 8/28, 08-2028, 2028-08, Aug 2028 and Aug-28.
export function parseExpiry(text: string): number | null {
  const value = text.trim();
  let month = 0;
  let year = 0;
  let match = value.match(/^(\d{1,2})[/\-. ](\d{4}|\d{2})$/);
  if (match) [month, year] = [Number(match[1]), Number(match[2])];
  else if ((match = value.match(/^(\d{4})-(\d{1,2})(-\d{1,2})?$/))) [year, month] = [Number(match[1]), Number(match[2])];
  else if ((match = value.match(/^([a-z]{3})[a-z]*[ \-/.]*(\d{4}|\d{2})$/i))) {
    month = MONTHS.findIndex((m) => m.toLowerCase() === match![1].toLowerCase()) + 1;
    year = Number(match[2]);
  }
  if (year < 100) year += 2000;
  return month >= 1 && month <= 12 && year >= 2000 && year < 2100 ? year * 100 + month : null;
}
