import { useMemo, useState } from "react";
import * as db from "../db";
import { go } from "../router";
import { useData, usePhoto, WELCOME } from "../store";
import { HomeReminders } from "./Reminders";
import { allReminders } from "../reminders";
import { headline, period, recap } from "../recap";
import { today } from "../types";
import { Bar, Cover, Icon, Ring } from "../ui";
import { ago, fmtDate, isActive, isDone, progressOf, quoteOfDay } from "../util";
import type { Item } from "../types";

const JOURNEY = [
  { key: "wishlist", kind: "wish", title: "Wishlist", sub: "Things you want", art: "🛍️", cls: "j-wish" },
  { key: "hobbies", kind: "hobby", title: "Hobbies", sub: "Do what you love", art: "🎮", cls: "j-hobby" },
  { key: "projects", kind: "project", title: "Projects", sub: "Turn ideas into reality", art: "💻", cls: "j-project" },
  { key: "memories", kind: "", title: "Memories", sub: "Keep your moments", art: "📷", cls: "j-memory" },
];

export default function Home() {
  const { items, events, settings } = useData();
  const banner = usePhoto(settings.banner);
  const [name, setName] = useState("");
  const [pick, setPick] = useState<Item | null>(null);

  const live = items.filter((i) => i.status !== "No Longer Want" && i.status !== "Abandoned");
  const done = items.filter(isDone);
  const overall = live.length ? Math.round(live.reduce((a, i) => a + progressOf(i), 0) / live.length) : 0;
  const memoryCount = done.length + items.reduce((a, i) => a + i.notes.filter((n) => n.photo).length, 0);

  const focus = useMemo(
    () =>
      items
        .filter((i) => isActive(i) && i.kind !== "wish")
        .sort((a, b) => (b.priority === "High" ? 1 : 0) - (a.priority === "High" ? 1 : 0) || (b.cover ? 1 : 0) - (a.cover ? 1 : 0) || +new Date(b.updatedAt) - +new Date(a.updatedAt))[0],
    [items],
  );
  const recent = [...events].sort((a, b) => +new Date(b.at) - +new Date(a.at)).slice(0, 4);
  const byId = Object.fromEntries(items.map((i) => [i.id, i]));
  const [quote, by] = quoteOfDay();
  const year = new Date().getFullYear();

  const surprise = () => {
    const pool = items.filter((i) => i.kind === "hobby" && !isDone(i) && i.status !== "Abandoned");
    const list = pool.length ? pool : items.filter((i) => !isDone(i));
    if (list.length) setPick(list[Math.floor(Math.random() * list.length)]);
  };

  return (
    <div className="home">
      {settings.banner === WELCOME ? (
        <section className="banner banner-welcome">
          <picture>
            <source media="(max-width: 640px)" srcSet="/demo/welcome-phone.jpg" />
            <img src={WELCOME} alt="" className="bw-img" />
          </picture>
          <div className="bw-copy">
            <h1>
              Welcome back{settings.name ? `, ${settings.name}` : ""}! <span className="heart">♡</span>
            </h1>
            <p className="bw-script">Turn your ideas into a life you love</p>
            <button className="btn btn-brand" onClick={() => go("new/wish")}>
              Add new item <Icon name="plus" size={18} />
            </button>
          </div>
        </section>
      ) : (
        <section className="banner" style={banner ? { backgroundImage: `url(${banner})` } : undefined}>
        <div className="banner-shade" />
        <div className="banner-copy">
          <h1>
            Welcome back{settings.name ? `, ${settings.name}` : ""}! <span className="heart">♡</span>
          </h1>
          <p className="banner-sub">A beautiful journey of dreams<br />and memories awaits…</p>
          <button className="btn btn-brand" onClick={() => go("new/wish")}>
            Add new item <Icon name="plus" size={18} />
          </button>
        </div>
      </section>
      )}

      {!settings.name && (
        <form
          className="card hello"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) db.putSettings({ ...settings, name: name.trim() });
          }}
        >
          <img className="hello-art" src="/brand/dreamer.jpg" alt="" />
          <div className="hello-body">
          <p className="hello-tag">Your life. Your wishes. Your experiences.</p>
          <label htmlFor="nm">What should Lifolio call you?</label>
          <div className="hello-row">
          <input id="nm" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your first name" autoComplete="given-name" />
          <button className="btn btn-brand">Save</button>
          </div>
          </div>
        </form>
      )}

      <section className="stats4">
        <a href="#/stats" className="stat s-gold">
          <span className="stat-ico">⭐</span>
          <span><b>{items.length}</b><small>Total items</small></span>
          <Icon name="next" size={18} />
        </a>
        <a href="#/memories" className="stat s-green">
          <span className="stat-ico ok"><Icon name="check" size={22} /></span>
          <span><b>{done.length}</b><small>Completed</small></span>
          <Icon name="next" size={18} />
        </a>
        <a href="#/stats" className="stat s-cream">
          <Ring value={overall} size={58} stroke={6} />
          <span><small className="big">Overall progress</small></span>
          <Icon name="next" size={18} />
        </a>
        <a href="#/memories" className="stat s-pink">
          <span className="stat-ico">❤️</span>
          <span><b>{memoryCount}</b><small>Memories</small></span>
          <Icon name="next" size={18} />
        </a>
      </section>

      <div className={`home-now ${allReminders(items).length ? "" : "solo"}`}>
        <HomeReminders />
        <WeekCard />
      </div>

      <div className="grid-main">
        <section className="card journey">
          <div className="card-head">
            <h2><Icon name="sparkle" className="gold" /> Your journey</h2>
          </div>
          <div className="journey-row">
            {JOURNEY.map((j) => {
              const n = j.kind ? items.filter((i) => i.kind === j.kind).length : done.length;
              return (
                <a key={j.key} href={`#/${j.key}`} className={`jcard ${j.cls}`}>
                  <span className="jart" aria-hidden="true">{j.art}</span>
                  <b>{j.title}</b>
                  <small>{j.sub}</small>
                  <span className="pill">{n} item{n === 1 ? "" : "s"} <Icon name="next" size={14} /></span>
                </a>
              );
            })}
          </div>
        </section>

        <section className="card activity">
          <div className="card-head">
            <h2><Icon name="clock" /> Recent activity</h2>
            <a href="#/timeline" className="more">View all <Icon name="next" size={14} /></a>
          </div>
          <ol className="act">
            {recent.map((e) => {
              const it = byId[e.itemId];
              return (
                <li key={e.id}>
                  <span className="dot" />
                  {it ? <Cover item={it} className="act-thumb" /> : <span className="act-thumb" />}
                  <a href={it ? `#/item/${it.id}` : "#/timeline"}>
                    <b>{e.text}</b>
                    <small>{ago(e.at)}</small>
                  </a>
                </li>
              );
            })}
            {!recent.length && <li className="empty">Your story starts with your first item.</li>}
          </ol>
        </section>
      </div>

      <div className="grid-3">
        <section className="card focus">
          <div className="card-head">
            <h2><Icon name="flag" /> My current focus</h2>
            {focus && <a href={`#/edit/${focus.id}`} className="icon-btn" aria-label="Edit focus"><Icon name="edit" size={18} /></a>}
          </div>
          {focus ? (
            <a href={`#/item/${focus.id}`} className="focus-body">
              <Cover item={focus} className="focus-img" />
              <span>
                <b>{focus.title}</b>
                <small>{focus.description}</small>
                <span className="focus-bar"><Bar value={progressOf(focus)} /> <em>{progressOf(focus)}%</em></span>
                {(focus.startDate || focus.targetDate) && (
                  <small className="dates">
                    <Icon name="calendar" size={14} /> {focus.startDate && `Started ${fmtDate(focus.startDate)}`}
                    {focus.targetDate && ` · Due ${fmtDate(focus.targetDate)}`}
                  </small>
                )}
              </span>
            </a>
          ) : (
            <p className="empty">Nothing in progress. Pick something to start!</p>
          )}
        </section>

        <section className="card quote">
          <div className="card-head">
            <h2><Icon name="sparkle" /> Today's thought</h2>
          </div>
          <blockquote>“{quote}”</blockquote>
          <cite>— {by}</cite>
          <Icon name="leaf" size={70} className="quote-leaf" />
        </section>

        <section className="card year">
          <h2><Icon name="chart" /> Your {year} in review</h2>
          <p>A year of dreams, progress and beautiful memories.</p>
          <a href="#/stats" className="btn btn-light">View summary <Icon name="next" size={16} /></a>
          {done[0]?.cover && <YearPhoto refId={done.find((d) => d.cover)?.cover} />}
        </section>
      </div>

      <section className="card picker">
        <div>
          <h2><Icon name="dice" /> Not sure what to do today?</h2>
          <p>Let Lifolio pick one of your hobbies or goals for you.</p>
        </div>
        <button className="btn btn-brand" onClick={surprise}>Surprise me</button>
        {pick && (
          <a href={`#/item/${pick.id}`} className="pick">
            <Cover item={pick} className="pick-img" />
            <span>
              <small>How about…</small>
              <b>{pick.title}</b>
            </span>
            <Icon name="next" />
          </a>
        )}
      </section>
    </div>
  );
}

function WeekCard() {
  const { items, events } = useData();
  const p = period("week", 0);
  const r = recap(items, events, p);
  const max = Math.max(1, ...r.activity.map((a) => a.score));
  const t = today();
  return (
    <section className="card week-card">
      <div className="card-head">
        <h2><Icon name="recap" /> Your week so far</h2>
        <a href="#/recap/week/0" className="more">Recap <Icon name="next" size={14} /></a>
      </div>
      <p className="week-line">{headline(r, p)}</p>
      <div className="week-days" aria-hidden="true">
        {r.activity.map((a) => (
          <span key={a.start} className={`${a.start === t ? "today" : ""} ${a.start > t ? "future" : ""}`}>
            <i style={{ height: `${a.score ? Math.max(18, (a.score / max) * 100) : 8}%` }} className={a.score ? "" : "zero"} />
            <small>{a.label}</small>
          </span>
        ))}
      </div>
      <div className="week-links">
        <a href="#/recap/week/-1">Last week</a>
        <a href="#/recap/month/0">This month</a>
        <a href="#/recap/year/0">This year</a>
      </div>
    </section>
  );
}

function YearPhoto({ refId }: { refId?: string }) {
  const url = usePhoto(refId);
  if (!url) return null;
  return (
    <figure className="year-pol">
      <img src={url} alt="" />
      <figcaption>Good vibes ♡</figcaption>
    </figure>
  );
}
