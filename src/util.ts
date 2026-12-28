import type { Item, Kind } from "./types";
import { ACTIVE, DONE, DROPPED, today } from "./types";

export const isDone = (i: Item) => DONE.has(i.status);
export const isActive = (i: Item) => ACTIVE.has(i.status);
export const isDropped = (i: Item) => DROPPED.has(i.status);

export function fmtDate(d?: string, opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", year: "numeric" }) {
  if (!d) return "";
  const x = new Date(d.length === 10 ? d + "T12:00:00" : d);
  return isNaN(+x) ? "" : x.toLocaleDateString(undefined, opts);
}

export function ago(iso: string) {
  const s = (Date.now() - +new Date(iso)) / 1000;
  if (s < 60) return "just now";
  const m = s / 60, h = m / 60, d = h / 24;
  if (m < 60) return `${Math.floor(m)} min ago`;
  if (h < 24) return `${Math.floor(h)} h ago`;
  if (d < 2) return "yesterday";
  if (d < 7) return `${Math.floor(d)} days ago`;
  if (d < 30) return `${Math.floor(d / 7)} week${d < 14 ? "" : "s"} ago`;
  return fmtDate(iso);
}

export function money(n: number | undefined, cur: string) {
  if (n == null) return "";
  return `${Math.round(n).toLocaleString()} ${cur}`;
}

export const hours = (min: number) => (min < 60 ? `${min} min` : `${(min / 60).toFixed(min % 60 ? 1 : 0)} h`);

// Progress of an item: milestones decide it when there are any.
export function progressOf(i: Item) {
  if (isDone(i)) return 100;
  if (i.kind === "wish" && i.budget && i.saved != null && i.status === "Saving") return Math.min(100, Math.round((i.saved / i.budget) * 100));
  if (i.milestones.length) return Math.round(i.milestones.reduce((a, m) => a + (m.done ? 100 : m.progress ?? 0), 0) / i.milestones.length);
  return i.progress;
}

// Practice streak in weeks (a session in each of the last N weeks).
export function weekStreak(i: Item) {
  if (!i.sessions.length) return 0;
  const week = (d: string) => Math.floor(+new Date(d + "T12:00:00") / (7 * 864e5));
  const weeks = new Set(i.sessions.map((s) => week(s.date)));
  let w = week(today()), n = 0;
  if (!weeks.has(w)) w -= 1;
  while (weeks.has(w)) { n++; w--; }
  return n;
}

export const KIND_PATH: Record<Kind, string> = { wish: "wishlist", hobby: "hobbies", project: "projects" };
export const PATH_KIND: Record<string, Kind> = { wishlist: "wish", hobbies: "hobby", projects: "project" };

export const QUOTES = [
  ["Small steps every day lead to big changes.", "Unknown"],
  ["The best time to plant a tree was 20 years ago. The second best time is now.", "Proverb"],
  ["Little by little, one travels far.", "J.R.R. Tolkien"],
  ["Collect moments, not things.", "Unknown"],
  ["A journey of a thousand miles begins with a single step.", "Lao Tzu"],
  ["What you do every day matters more than what you do once in a while.", "Gretchen Rubin"],
  ["ቀስ በቀስ እንቁላል በእግሩ ይሄዳል።", "Ethiopian proverb"],
] as const;

export const quoteOfDay = () => QUOTES[Math.floor(Date.now() / 864e5) % QUOTES.length];

/** the currency of an item's money: its own, or your main one */
export const curOf = (i: { currency?: string }, main: string) => i.currency || main;
/** add up amounts that may be in different currencies: "1,200 USD + 45,000 ETB" */
export function moneyMix(rows: [number | undefined, string][], main: string) {
  const by = new Map<string, number>();
  for (const [n, c] of rows) if (n) by.set(c, (by.get(c) ?? 0) + n);
  if (!by.size) return money(0, main);
  return [...by.entries()].sort((a, b) => (a[0] === main ? -1 : b[0] === main ? 1 : b[1] - a[1])).map(([c, n]) => money(n, c)).join(" + ");
}
