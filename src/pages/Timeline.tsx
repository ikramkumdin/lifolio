import { useData } from "../store";
import { Cover } from "../ui";
import { fmtDate } from "../util";

const ICON: Record<string, string> = { created: "✨", completed: "🏆", status: "🔁", progress: "📈", note: "📝", session: "⏱️", photo: "📷", milestone: "✅" };

export default function Timeline() {
  const { events, items } = useData();
  const byId = Object.fromEntries(items.map((i) => [i.id, i]));
  const sorted = [...events].sort((a, b) => +new Date(b.at) - +new Date(a.at));
  const groups: [string, typeof sorted][] = [];
  for (const e of sorted) {
    const k = new Date(e.at).toLocaleDateString(undefined, { month: "long", year: "numeric" });
    const g = groups.find(([m]) => m === k);
    if (g) g[1].push(e);
    else groups.push([k, [e]]);
  }

  return (
    <div className="timeline">
      <header className="page-head">
        <div>
          <h1>Timeline</h1>
          <p>Everything you started, finished, learned and experienced, in order.</p>
        </div>
      </header>
      {groups.map(([month, evs]) => (
        <section key={month} className="tl-month">
          <h2>{month}</h2>
          <ol>
            {evs.map((e) => {
              const it = byId[e.itemId];
              return (
                <li key={e.id} className={`tl-${e.type}`}>
                  <span className="tl-dot" aria-hidden="true">{ICON[e.type]}</span>
                  <a href={it ? `#/item/${it.id}` : undefined} className="tl-card">
                    {it && <Cover item={it} className="tl-img" />}
                    <span>
                      <b>{e.text}</b>
                      <small>{fmtDate(e.at, { weekday: "short", month: "short", day: "numeric" })}</small>
                    </span>
                  </a>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
      {!groups.length && <p className="empty card">Nothing yet. Add your first wish, hobby or project.</p>}
    </div>
  );
}
