import { useState } from "react";
import { useData } from "../store";
import { Cover, Icon, Ring } from "../ui";
import type { Item } from "../types";
import { hours, isDone, progressOf, curOf, moneyMix } from "../util";

type Badge = { id: string; icon: string; title: string; desc: string; got: boolean };

function badges(items: Item[]): Badge[] {
  const done = items.filter(isDone);
  const sessions = items.reduce((a, i) => a + i.sessions.length, 0);
  const minutes = items.reduce((a, i) => a + i.sessions.reduce((b, s) => b + s.minutes, 0), 0);
  const reflections = done.filter((i) => Object.values(i.gained).some(Boolean)).length;
  const photos = items.reduce((a, i) => a + i.photos.length, 0);
  return [
    { id: "first", icon: "🌱", title: "First step", desc: "Add your first item", got: items.length > 0 },
    { id: "memory", icon: "🏆", title: "First memory", desc: "Complete something", got: done.length >= 1 },
    { id: "hobby", icon: "🎨", title: "First hobby completed", desc: "Finish a hobby", got: done.some((i) => i.kind === "hobby") },
    { id: "project", icon: "🚀", title: "First personal project", desc: "Finish a project", got: done.some((i) => i.kind === "project") },
    { id: "explorer", icon: "🧭", title: "Explorer", desc: "3 travel experiences", got: done.filter((i) => i.category === "Travel").length >= 3 },
    { id: "ten", icon: "⏱️", title: "10 hours in", desc: "Practise for 10 hours", got: minutes >= 600 },
    { id: "habit", icon: "🔥", title: "Habit maker", desc: "Log 10 practice sessions", got: sessions >= 10 },
    { id: "five", icon: "⭐", title: "Finisher", desc: "Complete 5 things", got: done.length >= 5 },
    { id: "reflect", icon: "💭", title: "Reflective", desc: "Write 3 'What I gained'", got: reflections >= 3 },
    { id: "photos", icon: "📷", title: "Memory keeper", desc: "Add 20 photos", got: photos >= 20 },
    { id: "saver", icon: "💰", title: "Saver", desc: "Get something on your wishlist", got: done.some((i) => i.kind === "wish") },
    { id: "books", icon: "📚", title: "Bookworm", desc: "Finish a reading goal", got: done.some((i) => i.category === "Reading") },
  ];
}

export default function Stats() {
  const { items, settings, events } = useData();
  const years = [...new Set([new Date().getFullYear(), ...events.map((e) => new Date(e.at).getFullYear())])].sort((a, b) => b - a);
  const [year, setYear] = useState(years[0]);
  const inYear = (d?: string) => !!d && d.slice(0, 4) === String(year);

  const doneY = items.filter((i) => isDone(i) && inYear(i.completedDate));
  const startedY = items.filter((i) => inYear(i.startDate) || inYear(i.createdAt));
  const minutesY = items.reduce((a, i) => a + i.sessions.filter((s) => inYear(s.date)).reduce((b, s) => b + s.minutes, 0), 0);
  const spentY = moneyMix(doneY.map((i) => [i.spent, curOf(i, settings.currency)]), settings.currency);
  const saved = moneyMix(items.filter((i) => i.kind === "wish" && !isDone(i)).map((i) => [i.saved, curOf(i, settings.currency)]), settings.currency);
  const live = items.filter((i) => i.status !== "Abandoned" && i.status !== "No Longer Want");
  const overall = live.length ? Math.round(live.reduce((a, i) => a + progressOf(i), 0) / live.length) : 0;

  const cats: Record<string, number> = {};
  for (const i of items) cats[i.category] = (cats[i.category] ?? 0) + 1;
  const catRows = Object.entries(cats).sort((a, b) => b[1] - a[1]);
  const maxCat = Math.max(1, ...catRows.map(([, n]) => n));

  const hobbyRows = items.filter((i) => i.sessions.length).map((i) => [i, i.sessions.reduce((a, s) => a + s.minutes, 0)] as const).sort((a, b) => b[1] - a[1]);
  const maxH = Math.max(1, ...hobbyRows.map(([, m]) => m));
  const b = badges(items);
  const best = [...doneY].sort((a, c) => (c.rating ?? 0) - (a.rating ?? 0))[0];

  return (
    <div className="stats">
      <header className="page-head">
        <div>
          <h1>Statistics</h1>
          <p>How you spent your time, what you learned and what you achieved.</p>
        </div>
        <select value={year} onChange={(e) => setYear(Number(e.target.value))} aria-label="Year">
          {years.map((y) => <option key={y}>{y}</option>)}
        </select>
      </header>

      <section className="card review" id="year">
        <div>
          <span className="script">My {year} in review</span>
          <h2>
            {settings.name ? `${settings.name}, you` : "You"} completed <b>{doneY.length}</b> thing{doneY.length === 1 ? "" : "s"}, started <b>{startedY.length}</b>, and practised for <b>{hours(minutesY)}</b>.
          </h2>
          {best && <p>Best of the year: <a href={`#/item/${best.id}`}>{best.title}</a>{best.rating ? ` (${"★".repeat(best.rating)})` : ""}</p>}
        </div>
        {best && <Cover item={best} className="review-img" />}
      </section>

      <div className="stat-grid">
        <div className="card kpi"><Ring value={overall} size={72} /><small>Overall progress</small></div>
        <div className="card kpi"><b>{doneY.length}</b><small>Completed in {year}</small></div>
        <div className="card kpi"><b>{hours(minutesY)}</b><small>Practised in {year}</small></div>
        <div className="card kpi"><b>{spentY}</b><small>Spent on finished goals</small></div>
        <div className="card kpi"><b>{saved}</b><small>Saved for your wishlist</small></div>
        <div className="card kpi"><b>{items.filter((i) => i.kind === "hobby" && !isDone(i)).length}</b><small>Hobbies on the go</small></div>
      </div>

      <div className="two">
        <section className="card">
          <h2><Icon name="chart" /> By category</h2>
          <ul className="hbars">
            {catRows.map(([c, n]) => (
              <li key={c}><span>{c}</span><span className="hbar"><span style={{ width: `${(n / maxCat) * 100}%` }} /></span><b>{n}</b></li>
            ))}
          </ul>
        </section>
        <section className="card">
          <h2><Icon name="clock" /> Time spent practising</h2>
          {!hobbyRows.length && <p className="muted">Log practice sessions on a hobby to see them here.</p>}
          <ul className="hbars">
            {hobbyRows.map(([i, m]) => (
              <li key={i.id}><a href={`#/item/${i.id}`}>{i.title}</a><span className="hbar alt"><span style={{ width: `${(m / maxH) * 100}%` }} /></span><b>{hours(m)}</b></li>
            ))}
          </ul>
        </section>
      </div>

      <section className="card">
        <h2><Icon name="star" /> Achievements <small className="muted">{b.filter((x) => x.got).length} of {b.length}</small></h2>
        <div className="badges">
          {b.map((x) => (
            <div key={x.id} className={`badge ${x.got ? "got" : ""}`} title={x.desc}>
              <span>{x.icon}</span>
              <b>{x.title}</b>
              <small>{x.desc}</small>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
