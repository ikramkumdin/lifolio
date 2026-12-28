// Week / month / year recaps, worked out from what's already stored.
import type { Item, LifeEvent, Milestone } from "./types";
import { ymd } from "./types";
import { isDone } from "./util";

export type Span = "week" | "month" | "year";
export type Period = { span: Span; start: string; end: string; label: string; short: string; buckets: { label: string; start: string; end: string }[] };

const D = (s: string) => new Date(s + "T12:00:00");
const plus = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

export function period(span: Span, offset: number, now = new Date()): Period {
  const t = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
  if (span === "week") {
    const mon = plus(t, -((t.getDay() + 6) % 7) + 7 * offset);
    const sun = plus(mon, 6);
    const f = (d: Date, o: Intl.DateTimeFormatOptions) => d.toLocaleDateString(undefined, o);
    const label = offset === 0 ? "This week" : offset === -1 ? "Last week" : `Week of ${f(mon, { day: "numeric", month: "short" })}`;
    const buckets = Array.from({ length: 7 }, (_, i) => { const d = plus(mon, i); return { label: f(d, { weekday: "narrow" }), start: ymd(d), end: ymd(plus(d, 1)) }; });
    return { span, start: ymd(mon), end: ymd(plus(sun, 1)), label, short: `${f(mon, { day: "numeric", month: "short" })} – ${f(sun, { day: "numeric", month: "short", year: "numeric" })}`, buckets };
  }
  if (span === "month") {
    const first = new Date(t.getFullYear(), t.getMonth() + offset, 1, 12);
    const next = new Date(first.getFullYear(), first.getMonth() + 1, 1, 12);
    const n = Math.round((+next - +first) / 864e5);
    const buckets = Array.from({ length: n }, (_, i) => { const d = plus(first, i); return { label: String(i + 1), start: ymd(d), end: ymd(plus(d, 1)) }; });
    const name = first.toLocaleDateString(undefined, { month: "long", year: "numeric" });
    return { span, start: ymd(first), end: ymd(next), label: offset === 0 ? "This month" : offset === -1 ? "Last month" : name, short: name, buckets };
  }
  const y = t.getFullYear() + offset;
  const buckets = Array.from({ length: 12 }, (_, m) => ({ label: new Date(y, m, 1).toLocaleDateString(undefined, { month: "narrow" }), start: ymd(new Date(y, m, 1, 12)), end: ymd(new Date(y, m + 1, 1, 12)) }));
  return { span, start: `${y}-01-01`, end: `${y + 1}-01-01`, label: offset === 0 ? "This year" : String(y), short: String(y), buckets };
}

const localDay = (iso: string) => ymd(new Date(iso));
const within = (d: string | undefined, p: { start: string; end: string }) => !!d && d >= p.start && d < p.end;

export type Recap = ReturnType<typeof recap>;

export function recap(items: Item[], events: LifeEvent[], p: Period) {
  const finished = items.filter((i) => isDone(i) && within(i.completedDate, p)).sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
  // "added" comes from the activity log, so example items don't count as new
  const addedIds = new Set(events.filter((e) => e.type === "created" && within(localDay(e.at), p)).map((e) => e.itemId));
  const added = items.filter((i) => addedIds.has(i.id));
  const steps: { m: Milestone; item: Item }[] = [];
  for (const item of items) for (const m of item.milestones) if (m.done && within(m.doneDate, p)) steps.push({ m, item });
  const sessions = items.flatMap((item) => item.sessions.filter((s) => within(s.date, p)).map((s) => ({ s, item })));
  const minutes = sessions.reduce((a, x) => a + x.s.minutes, 0);
  const byHobby = new Map<string, { item: Item; minutes: number; n: number }>();
  for (const { s, item } of sessions) {
    const row = byHobby.get(item.id) ?? { item, minutes: 0, n: 0 };
    row.minutes += s.minutes; row.n++;
    byHobby.set(item.id, row);
  }
  const notes = items.flatMap((item) => item.notes.filter((n) => within(n.date, p)).map((n) => ({ n, item })));
  const photos = notes.filter((x) => x.n.photo).length + steps.reduce((a, x) => a + (x.m.photos?.length ?? 0), 0);
  const spent = finished.map((i) => [i.spent, i.currency ?? ""] as [number | undefined, string]); // amounts with their currency ("" = main)
  const quotes = [
    ...steps.flatMap(({ m, item }) => (m.quotes ?? []).map((q) => ({ q, from: m.text || item.title }))),
  ];
  const learned = [
    ...finished.filter((i) => i.gained.learned).map((i) => ({ text: i.gained.learned!, from: i.title })),
    ...steps.filter((x) => x.m.learned).map((x) => ({ text: x.m.learned!, from: x.m.text })),
  ];
  const inP = events.filter((e) => within(localDay(e.at), p));
  // activity per bucket: anything you did that day/month
  const activity = p.buckets.map((b) => {
    const ev = inP.filter((e) => within(localDay(e.at), b)).length;
    const mins = sessions.filter((x) => within(x.s.date, b)).reduce((a, x) => a + x.s.minutes, 0);
    const st = steps.filter((x) => within(x.m.doneDate, b)).length;
    const fin = finished.filter((i) => within(i.completedDate, b)).length;
    return { ...b, score: ev + st + fin + (mins ? Math.max(1, Math.round(mins / 30)) : 0), mins };
  });
  const activeDays = p.span === "year" ? undefined : activity.filter((a) => a.score > 0).length;
  const empty = !finished.length && !added.length && !steps.length && !sessions.length && !notes.length && !inP.length;
  return { finished, added, steps, sessions, minutes, hobbies: [...byHobby.values()].sort((a, b) => b.minutes - a.minutes), notes, photos, spent, quotes, learned, activity, activeDays, empty };
}

export function headline(r: Recap, p: Period) {
  if (r.empty) return p.span === "week" ? "A quiet week. Rest counts too." : p.span === "month" ? "A quiet month. Every story has pauses." : "Nothing recorded for this year yet.";
  const bits: string[] = [];
  if (r.finished.length) bits.push(`finished ${r.finished.length} thing${r.finished.length > 1 ? "s" : ""}`);
  if (r.steps.length) bits.push(`ticked off ${r.steps.length} milestone${r.steps.length > 1 ? "s" : ""}`);
  if (r.minutes) {
    const h = +(r.minutes / 60).toFixed(1);
    bits.push(`practised for ${r.minutes < 60 ? `${r.minutes} minutes` : `${h} hour${h === 1 ? "" : "s"}`}`);
  }
  if (r.added.length) bits.push(`added ${r.added.length} new idea${r.added.length > 1 ? "s" : ""}`);
  if (!bits.length) bits.push("kept your story going");
  const last = bits.pop();
  return `You ${bits.length ? `${bits.join(", ")} and ${last}` : last}.`;
}

export { D as dayOf };
