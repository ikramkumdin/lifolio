import { useState } from "react";
import { useData } from "../store";
import { Cover, Icon, Ring, StatusChip } from "../ui";
import type { Item, Kind } from "../types";
import { STATUSES } from "../types";
import { fmtDate, isDone, money, progressOf } from "../util";

const HEAD: Record<Kind, [string, string]> = {
  wish: ["My Wishlist", "Things you want to own, do or experience."],
  hobby: ["My Hobbies", "What you're learning, practising and loving."],
  project: ["My Projects", "Bigger plans, one milestone at a time."],
};

export default function List({ kind }: { kind: Kind }) {
  const { items, settings } = useData();
  const [status, setStatus] = useState("All");
  const [cat, setCat] = useState("All");
  const [sort, setSort] = useState("recent");
  const mine = items.filter((i) => i.kind === kind);
  const cats = ["All", ...new Set(mine.map((i) => i.category))];
  const shown = mine
    .filter((i) => status === "All" || i.status === status)
    .filter((i) => cat === "All" || i.category === cat)
    .sort((a, b) =>
      sort === "priority"
        ? rank(b) - rank(a)
        : sort === "progress"
          ? progressOf(b) - progressOf(a)
          : sort === "due"
            ? (a.targetDate || "9999").localeCompare(b.targetDate || "9999")
            : +new Date(b.updatedAt) - +new Date(a.updatedAt),
    );
  const [title, sub] = HEAD[kind];

  return (
    <div className="list">
      <header className="page-head">
        <div>
          <h1>{title}</h1>
          <p>{sub}</p>
        </div>
        <a className="btn btn-brand list-add" href={`#/new/${kind}`}>
          <Icon name="plus" size={18} /> New {kind === "wish" ? "wish" : kind}
        </a>
      </header>

      <div className="filters">
        <div className="chips" role="tablist" aria-label="Status">
          {["All", ...STATUSES[kind]].map((s) => {
            const n = s === "All" ? mine.length : mine.filter((i) => i.status === s).length;
            if (s !== "All" && !n) return null;
            return (
              <button key={s} role="tab" aria-selected={status === s} className={`fchip ${status === s ? "on" : ""}`} onClick={() => setStatus(s)}>
                {s} <span>{n}</span>
              </button>
            );
          })}
        </div>
        <div className="selects">
          {cats.length > 2 && (
            <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category">
              {cats.map((c) => <option key={c}>{c}</option>)}
            </select>
          )}
          <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort">
            <option value="recent">Recently updated</option>
            <option value="priority">Priority</option>
            <option value="progress">Progress</option>
            <option value="due">Due date</option>
          </select>
        </div>
      </div>

      <div className="cards">
        {shown.map((i) => (
          <a key={i.id} href={`#/item/${i.id}`} className={`icard ${isDone(i) ? "is-done" : ""}`}>
            <span className="icard-top">
              <Cover item={i} className="icard-img" />
              <span className="icard-ring"><Ring value={progressOf(i)} size={50} stroke={5} /></span>
            </span>
            <span className="icard-body">
              <b>{i.title}</b>
              <span className="tags">
                <span className="chip">{i.category}</span>
                <span className={`chip pr-${i.priority.toLowerCase()}`}>{i.priority}</span>
                <StatusChip status={i.status} />
              </span>
              {kind === "wish" && i.budget ? (
                <small>{i.saved ? `${money(i.saved, i.currency ?? settings.currency)} of ` : ""}{money(i.budget, i.currency ?? settings.currency)}</small>
              ) : i.targetDate ? (
                <small>Due {fmtDate(i.targetDate)}</small>
              ) : null}
            </span>
          </a>
        ))}
        <a href={`#/new/${kind}`} className="icard icard-new">
          <Icon name="plus" size={28} />
          <span>New {kind === "wish" ? "wish" : kind}</span>
        </a>
      </div>
    </div>
  );
}

const rank = (i: Item) => ({ High: 3, Medium: 2, Low: 1 })[i.priority];
