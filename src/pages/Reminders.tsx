import { useState } from "react";
import * as db from "../db";
import { useData } from "../store";
import { Cover, Icon } from "../ui";
import type { Item, Reminder, Repeat } from "../types";
import { today, uid, ymd } from "../types";
import { allReminders, downloadIcs, nextDue, REPEAT_LABEL, tickOff, whenLabel, type Due } from "../reminders";

const put = (item: Item, reminders: Reminder[]) => db.putItem({ ...item, reminders, updatedAt: new Date().toISOString() });
const replace = (item: Item, r: Reminder) => put(item, (item.reminders ?? []).map((x) => (x.id === r.id ? r : x)));

export function ReminderForm({ item, initial, onDone }: { item: Item; initial?: Reminder; onDone: () => void }) {
  const kindText = item.kind === "hobby" ? `Practise ${item.title.toLowerCase()}` : item.kind === "wish" ? `Save for ${item.title}` : `Work on ${item.title}`;
  const [text, setText] = useState(initial?.text ?? kindText);
  const [date, setDate] = useState(initial?.date ?? today());
  const [time, setTime] = useState(initial?.time ?? "09:00");
  const [repeat, setRepeat] = useState<Repeat>(initial?.repeat ?? (item.kind === "hobby" ? "weekly" : "none"));
  return (
    <form
      className="rem-form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!text.trim() || !date) return;
        const r: Reminder = { ...(initial ?? { id: uid("r_") }), text: text.trim(), date, time: time || undefined, repeat };
        if (initial && (initial.date !== date || initial.repeat !== repeat)) { delete r.lastDone; delete r.done; }
        await (initial ? replace(item, r) : put(item, [...(item.reminders ?? []), r]));
        onDone();
      }}
    >
      <label className="f wide">Remind me to
        <input value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      <label className="f">{repeat === "none" ? "On" : "Starting"}
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
      </label>
      <label className="f">At
        <input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
      </label>
      <fieldset className="f wide">
        <legend>Repeat</legend>
        <span className="seg small">
          {(Object.keys(REPEAT_LABEL) as Repeat[]).map((k) => (
            <button type="button" key={k} className={repeat === k ? "on" : ""} aria-pressed={repeat === k} onClick={() => setRepeat(k)}>{REPEAT_LABEL[k]}</button>
          ))}
        </span>
      </fieldset>
      <div className="rem-form-btns">
        <button type="button" className="btn btn-ghost" onClick={onDone}>Cancel</button>
        <button className="btn btn-brand">{initial ? "Save" : "Add reminder"}</button>
      </div>
    </form>
  );
}

export function ReminderRow({ d, showItem, onEdit }: { d: Due; showItem?: boolean; onEdit?: () => void }) {
  const { r, item, due } = d;
  const t = today();
  const late = due < t, now = due === t;
  return (
    <li className={`rem ${late ? "late" : now ? "now" : ""}`}>
      <button type="button" className="ms-tick" aria-label={`Done: ${r.text}`} onClick={() => replace(item, tickOff(r))} />
      {showItem && <a href={`#/item/${item.id}`} className="rem-thumb"><Cover item={item} /></a>}
      <span className="rem-main">
        <b>{r.text}</b>
        <small>
          <span className="rem-when">{whenLabel(due, r.time)}</span>
          {r.repeat !== "none" && <> · <Icon name="repeat" size={12} /> {REPEAT_LABEL[r.repeat]}</>}
          {showItem && <> · <a href={`#/item/${item.id}`}>{item.title}</a></>}
        </small>
      </span>
      <span className="rem-acts">
        <button type="button" className="icon-btn sm" aria-label={`Add "${r.text}" to my calendar`} title="Add to calendar" onClick={() => downloadIcs([{ r, item }], `lifolio-${r.text.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40)}`)}>
          <Icon name="calendar" size={17} />
        </button>
        {onEdit && <button type="button" className="icon-btn sm" aria-label={`Edit "${r.text}"`} onClick={onEdit}><Icon name="edit" size={16} /></button>}
        <button type="button" className="icon-btn sm" aria-label={`Delete "${r.text}"`} onClick={() => confirm(`Delete the reminder "${r.text}"?`) && put(item, (item.reminders ?? []).filter((x) => x.id !== r.id))}>
          <Icon name="trash" size={16} />
        </button>
      </span>
    </li>
  );
}

/** On an item's page */
export function ItemReminders({ it }: { it: Item }) {
  const [mode, setMode] = useState<string | null>(null); // "new" or a reminder id
  const list = (it.reminders ?? []).map((r) => ({ r, item: it, due: nextDue(r) })).filter((d): d is Due => !!d.due).sort((a, b) => a.due.localeCompare(b.due));
  const finished = (it.reminders ?? []).filter((r) => !nextDue(r));
  return (
    <section className="card">
      <div className="card-head">
        <h2><Icon name="bell" /> Reminders</h2>
        {mode === null && <button className="btn btn-soft sm" onClick={() => setMode("new")}><Icon name="plus" size={16} /> Add</button>}
      </div>
      {!list.length && mode === null && <p className="muted">A nudge so this doesn't slip, like "Practise every Saturday at 9".</p>}
      <ul className="rem-list">
        {list.map((d) => mode === d.r.id
          ? <li key={d.r.id} className="rem-edit"><ReminderForm item={it} initial={d.r} onDone={() => setMode(null)} /></li>
          : <ReminderRow key={d.r.id} d={d} onEdit={() => setMode(d.r.id)} />)}
      </ul>
      {mode === "new" && <ReminderForm item={it} onDone={() => setMode(null)} />}
      {finished.length > 0 && <p className="muted small">{finished.length} finished reminder{finished.length > 1 ? "s" : ""}.</p>}
    </section>
  );
}

/** Home card: late, today and the next few */
export function HomeReminders() {
  const { items } = useData();
  const all = allReminders(items);
  if (!all.length) return null;
  const t = today();
  const wk = new Date(); wk.setDate(wk.getDate() + 7);
  const soon = all.filter((d) => d.due <= ymd(wk)).slice(0, 4);
  const lateOrToday = all.filter((d) => d.due <= t).length;
  return (
    <section className="card home-rem">
      <div className="card-head">
        <h2><Icon name="bell" /> Reminders {lateOrToday > 0 && <span className="count-dot">{lateOrToday}</span>}</h2>
        <a href="#/reminders" className="more">All <Icon name="next" size={14} /></a>
      </div>
      {soon.length ? <ul className="rem-list">{soon.map((d) => <ReminderRow key={d.r.id} d={d} showItem />)}</ul> : <p className="muted">Nothing due this week. Next: {all[0].r.text}, {whenLabel(all[0].due, all[0].r.time).toLowerCase()}.</p>}
    </section>
  );
}

/** The Reminders page */
export default function RemindersPage() {
  const { items } = useData();
  const [pick, setPick] = useState("");
  const all = allReminders(items);
  const t = today();
  const in7 = (() => { const d = new Date(); d.setDate(d.getDate() + 7); return ymd(d); })();
  const groups: [string, Due[]][] = [
    ["Late", all.filter((d) => d.due < t)],
    ["Today", all.filter((d) => d.due === t)],
    ["Next 7 days", all.filter((d) => d.due > t && d.due <= in7)],
    ["Later", all.filter((d) => d.due > in7)],
  ];
  const item = items.find((i) => i.id === pick);
  return (
    <div className="reminders">
      <header className="page-head">
        <div>
          <h1>Reminders</h1>
          <p>Small nudges for the things that matter to you.</p>
        </div>
        {all.length > 0 && <button className="btn btn-soft" onClick={() => downloadIcs(all)}><Icon name="calendar" size={18} /> Add all to calendar</button>}
      </header>

      <section className="card rem-tip">
        <Icon name="bell" size={22} />
        <p><b>Want your phone to alert you?</b> Lifolio keeps everything on your phone, so it can't send alerts by itself. Tap <Icon name="calendar" size={14} /> on a reminder to add it to your calendar, and your phone will remind you on time, repeats included.</p>
      </section>

      <section className="card">
        <h2><Icon name="plus" /> New reminder</h2>
        <label className="f">For
          <select value={pick} onChange={(e) => setPick(e.target.value)}>
            <option value="">Choose a wish, hobby or project…</option>
            {items.map((i) => <option key={i.id} value={i.id}>{i.title}</option>)}
          </select>
        </label>
        {item && <ReminderForm key={item.id} item={item} onDone={() => setPick("")} />}
      </section>

      {!all.length && <p className="empty card">No reminders yet. Add one above, or from any item's page.</p>}
      {groups.filter(([, l]) => l.length).map(([title, l]) => (
        <section key={title} className="card">
          <h2>{title}</h2>
          <ul className="rem-list">{l.map((d) => <ReminderRow key={d.r.id} d={d} showItem />)}</ul>
        </section>
      ))}
    </div>
  );
}
