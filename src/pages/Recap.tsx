import { go } from "../router";
import { useData } from "../store";
import { Cover, Icon, Photo, Stars } from "../ui";
import { headline, period, recap, type Span } from "../recap";
import { fmtDate, hours, moneyMix } from "../util";

const SPANS: [Span, string][] = [["week", "Week"], ["month", "Month"], ["year", "Year"]];

export default function Recap({ span = "week", offset = 0 }: { span?: Span; offset?: number }) {
  const { items, events, settings } = useData();
  const p = period(span, offset);
  const r = recap(items, events, p);
  const prev = recap(items, events, period(span, offset - 1));
  const max = Math.max(1, ...r.activity.map((a) => a.score));
  const link = (s: Span, o: number) => go(`recap/${s}/${o}`);
  const diff = r.minutes - prev.minutes;
  const photoOf = r.steps.find((x) => x.m.photos?.length)?.m.photos?.[0] ?? r.finished.find((i) => i.cover)?.cover ?? r.notes.find((x) => x.n.photo)?.n.photo;

  return (
    <div className="recap">
      <header className="page-head">
        <div>
          <h1>Recaps</h1>
          <p>Look back on your week, month and year.</p>
        </div>
      </header>

      <div className="recap-bar">
        <div className="seg" role="tablist" aria-label="Recap length">
          {SPANS.map(([s, l]) => (
            <button key={s} role="tab" aria-selected={s === span} className={s === span ? "on" : ""} onClick={() => link(s, 0)}>{l}</button>
          ))}
        </div>
        <div className="recap-nav">
          <button className="icon-btn" aria-label={`Previous ${span}`} onClick={() => link(span, offset - 1)}><Icon name="back" /></button>
          <span><b>{p.label}</b><small>{p.short}</small></span>
          <button className="icon-btn" aria-label={`Next ${span}`} disabled={offset >= 0} onClick={() => link(span, offset + 1)}><Icon name="next" /></button>
        </div>
      </div>

      <section className={`card recap-hero ${photoOf ? "has-photo" : ""}`}>
        <div>
          <p className="recap-eyebrow">{settings.name ? `${settings.name}'s` : "Your"} {span} in Lifolio</p>
          <h2>{headline(r, p)}</h2>
          {!r.empty && r.activeDays !== undefined && <p className="muted">Active on {r.activeDays} of {p.buckets.length} days.</p>}
        </div>
        {photoOf && <Photo refId={photoOf} className="recap-photo" />}
      </section>

      <section className="recap-kpis">
        <div className="card kpi"><b>{r.finished.length}</b><small>Completed</small></div>
        <div className="card kpi"><b>{r.steps.length}</b><small>Milestones done</small></div>
        <div className="card kpi">
          <b>{hours(r.minutes)}</b><small>Practised</small>
          {(r.minutes > 0 || prev.minutes > 0) && <em className={diff >= 0 ? "up" : "down"}>{diff === 0 ? "same as before" : `${diff > 0 ? "▲" : "▼"} ${hours(Math.abs(diff))} vs last ${span}`}</em>}
        </div>
        <div className="card kpi"><b>{r.added.length}</b><small>New ideas added</small></div>
      </section>

      <section className="card">
        <h2><Icon name="chart" /> Activity</h2>
        <div className={`recap-chart n${p.buckets.length}`} role="img" aria-label={`Activity per ${span === "year" ? "month" : "day"}`}>
          {r.activity.map((a, i) => (
            <span key={i} title={`${a.start}: ${a.score ? `${a.score} things` : "nothing"}${a.mins ? `, ${hours(a.mins)} practice` : ""}`}>
              <i style={{ height: `${Math.max(a.score ? 8 : 3, (a.score / max) * 100)}%` }} className={a.score ? "" : "zero"} />
              {(p.buckets.length <= 12 || i % 5 === 0) && <small>{a.label}</small>}
            </span>
          ))}
        </div>
      </section>

      <div className="recap-grid">
        {r.finished.length > 0 && (
          <section className="card">
            <h2><Icon name="check" /> Completed</h2>
            <ul className="recap-list">
              {r.finished.map((i) => (
                <li key={i.id}>
                  <a href={`#/item/${i.id}`}>
                    <Cover item={i} className="rl-img" />
                    <span><b>{i.title}</b><small>{i.status} · {fmtDate(i.completedDate)}</small>{i.rating ? <Stars value={i.rating} size={13} /> : null}</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}

        {r.steps.length > 0 && (
          <section className="card">
            <h2><Icon name="project" /> Milestones</h2>
            <ul className="recap-list">
              {r.steps.map(({ m, item }) => (
                <li key={m.id}>
                  <a href={`#/item/${item.id}`}>
                    {m.photos?.[0] ? <Photo refId={m.photos[0]} className="rl-img" /> : <Cover item={item} className="rl-img" />}
                    <span><b>{m.text}</b><small>{item.title} · {fmtDate(m.doneDate)}</small>{m.rating ? <Stars value={m.rating} size={13} /> : null}</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}

        {r.hobbies.length > 0 && (
          <section className="card">
            <h2><Icon name="clock" /> Practice</h2>
            <ul className="recap-bars">
              {r.hobbies.map((h) => (
                <li key={h.item.id}>
                  <a href={`#/item/${h.item.id}`}><b>{h.item.title}</b><small>{hours(h.minutes)} · {h.n} session{h.n > 1 ? "s" : ""}</small></a>
                  <span className="bar"><i style={{ width: `${(h.minutes / r.hobbies[0].minutes) * 100}%` }} /></span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {(r.quotes.length > 0 || r.learned.length > 0) && (
          <section className="card recap-words">
            <h2><Icon name="sparkle" /> Words you kept</h2>
            {r.quotes.slice(0, 4).map((q, i) => (
              <blockquote key={i}>“{q.q}”<cite>{q.from}</cite></blockquote>
            ))}
            {r.learned.slice(0, 4).map((l, i) => (
              <p key={i} className="learned"><b>Learned from {l.from}:</b> {l.text}</p>
            ))}
          </section>
        )}

        {r.added.length > 0 && (
          <section className="card">
            <h2><Icon name="plus" /> New ideas</h2>
            <ul className="recap-chips">
              {r.added.map((i) => <li key={i.id}><a href={`#/item/${i.id}`} className="chip">{i.title}</a></li>)}
            </ul>
          </section>
        )}

        {(r.spent.some(([n]) => n) || r.notes.length > 0 || r.photos > 0) && (
          <section className="card">
            <h2><Icon name="edit" /> Also</h2>
            <ul className="recap-also">
              {r.notes.length > 0 && <li><b>{r.notes.length}</b> journal note{r.notes.length > 1 ? "s" : ""}</li>}
              {r.photos > 0 && <li><b>{r.photos}</b> photo{r.photos > 1 ? "s" : ""} added</li>}
              {r.spent.some(([n]) => n) && <li><b>{moneyMix(r.spent.map(([n, c]) => [n, c || settings.currency]), settings.currency)}</b> spent on things you finished</li>}
            </ul>
          </section>
        )}
      </div>

      {r.empty && offset === 0 && (
        <section className="card picker">
          <div>
            <h2>Make this {span} count</h2>
            <p>Log a practice session, tick off a milestone, or write a note. It all shows up here.</p>
          </div>
          <a className="btn btn-brand" href="#/hobbies">Go to my hobbies</a>
        </section>
      )}
    </div>
  );
}
