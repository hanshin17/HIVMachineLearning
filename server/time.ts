
export const zone = process.env.CLINIC_TIME_ZONE || 'Asia/Makassar';
const local = new Intl.DateTimeFormat('sv-SE', { timeZone: zone, dateStyle: 'short', timeStyle: 'short' });
export const localParts = (value = new Date()) => local.format(value).split(' ');
export const today = () => localParts()[0];
export const dateKey = (date: Date) => date.toISOString().slice(0, 10);
export const atDate = (key: string) => new Date(key + 'T00:00:00.000Z');
export function offset(key: string, days: number) {
  const date = atDate(key);
  date.setUTCDate(date.getUTCDate() + days);
  return dateKey(date);
}
export function monthsLater(key: string, months: number) {
  const date = atDate(key);
  const originalDay = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + months + 1, 0);
  date.setUTCDate(Math.min(date.getUTCDate(), originalDay));
  return date;
}
export const distance = (a: string, b: string) => (atDate(a).getTime() - atDate(b).getTime()) / 86_400_000;
export const validDate = (key: string) => /^\d{4}-\d{2}-\d{2}$/.test(key) && !Number.isNaN(atDate(key).getTime()) && dateKey(atDate(key)) === key;
