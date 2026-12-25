// Reminders: when the next one is due, ticking it off, and calendar files for real phone alerts.
import type { Item, Reminder } from "./types";
import { today, ymd } from "./types";

const day = (s: string) => new Date(s + "T12:00:00");
const add = (s: string, r: Reminder["repeat"], n = 1) => {
  const d = day(s);
  if (r === "daily") d.setDate(d.getDate() + n);
  else if (r === "weekly") d.setDate(d.getDate() + 7 * n);
  else if (r === "monthly") {
    const want = day(s).getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() + n);
    d.setDate(Math.min(want, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  }
  return ymd(d);
};

/** The day this reminder is next due, or undefined when it's finished. Overdue ones return a past day. */
export function nextDue(r: Reminder): string | undefined {
  if (r.repeat === "none") return r.done ? undefined : r.date;
  let d = r.date;
  if (!r.lastDone) return d;
  for (let i = 0; i < 2000 && d <= r.lastDone; i++) d = add(r.date, r.repeat, i + 1);
  return d;
}

/** Tick off the current occurrence. A repeating reminder moves to its next day; a missed one skips to today or later. */
export function tickOff(r: Reminder): Reminder {
  if (r.repeat === "none") return { ...r, done: true, lastDone: today() };
  const due = nextDue(r)!;
  // if several were missed, count them all as handled up to today
  return { ...r, lastDone: due < today() ? today() : due };
}

export type Due = { r: Reminder; item: Item; due: string };

export function allReminders(items: Item[]): Due[] {
  const out: Due[] = [];
  for (const item of items) for (const r of item.reminders ?? []) {
    const due = nextDue(r);
    if (due) out.push({ r, item, due });
  }
  return out.sort((a, b) => (a.due + (a.r.time ?? "99")).localeCompare(b.due + (b.r.time ?? "99")));
}

export const REPEAT_LABEL = { none: "Once", daily: "Every day", weekly: "Every week", monthly: "Every month" } as const;

export function whenLabel(due: string, time?: string) {
  const t = today();
  const diff = Math.round((+day(due) - +day(t)) / 864e5);
  const d = diff === 0 ? "Today" : diff === 1 ? "Tomorrow" : diff === -1 ? "Yesterday" : diff < 0 ? `${-diff} days late` : day(due).toLocaleDateString(undefined, diff < 7 ? { weekday: "long" } : { weekday: "short", day: "numeric", month: "short" });
  return time ? `${d} · ${fmtTime(time)}` : d;
}
export const fmtTime = (t: string) => new Date(`2000-01-01T${t}`).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });

/* ── calendar (.ics) ── */
const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
const stamp = () => new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");

function vevent(r: Reminder, item: Item) {
  const start = nextDue(r) ?? r.date;
  const d = start.replace(/-/g, "");
  const lines = [
    "BEGIN:VEVENT",
    `UID:${r.id}@lifolio`,
    `DTSTAMP:${stamp()}`,
    `SUMMARY:${esc(r.text)}`,
    `DESCRIPTION:${esc(`Lifolio · ${item.title}`)}`,
  ];
  if (r.time) {
    const t = r.time.replace(":", "") + "00";
    const [h, m] = r.time.split(":").map(Number);
    const e = Math.min(23 * 60 + 59, h * 60 + m + 30);
    const end = `${String(Math.floor(e / 60)).padStart(2, "0")}${String(e % 60).padStart(2, "0")}00`;
    lines.push(`DTSTART:${d}T${t}`, `DTEND:${d}T${end}`);
  } else {
    lines.push(`DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${add(start, "daily").replace(/-/g, "")}`);
  }
  if (r.repeat !== "none") lines.push(`RRULE:FREQ=${r.repeat.toUpperCase()}`);
  lines.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(r.text)}`, r.time ? "TRIGGER:PT0M" : "TRIGGER:PT9H", "END:VALARM", "END:VEVENT");
  return lines;
}

export function downloadIcs(list: { r: Reminder; item: Item }[], name = "lifolio-reminders") {
  const body = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Lifolio//Reminders//EN", "CALSCALE:GREGORIAN", ...list.flatMap(({ r, item }) => vevent(r, item)), "END:VCALENDAR"].join("\r\n");
  const url = URL.createObjectURL(new Blob([body], { type: "text/calendar" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${name}.ics`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
