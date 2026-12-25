import { useRef, useState } from "react";
import { logFor, saveItem } from "../actions";
import * as db from "../db";
import { go } from "../router";
import { useData, usePhoto } from "../store";
import { Bar, Cover, Icon, Photo, Ring, Stars, StatusChip } from "../ui";
import type { Gained, Item, Session } from "../types";
import { DONE, STATUSES, today, uid } from "../types";

const BACK = { wish: "Wishlist", hobby: "Hobbies", project: "Projects" } as const;
import { fmtDate, hours, isDone, KIND_PATH, money, progressOf, weekStreak } from "../util";

export default function ItemPage({ id }: { id: string }) {
  const { items, settings } = useData();
  const it = items.find((i) => i.id === id);
  const [reflect, setReflect] = useState(false);
  if (!it) return <p className="empty">This item no longer exists. <a href="#/">Go home</a></p>;

  const save = (next: Item) => saveItem(next, it);
  const done = isDone(it);
  const p = progressOf(it);
  const doneStatus = it.kind === "wish" ? (it.category === "Travel" ? "Experienced" : "Purchased") : "Completed";

  async function setStatus(s: string) {
    if (DONE.has(s) && !done) {
      await save({ ...it!, status: s });
      setReflect(true);
    } else await save({ ...it!, status: s });
  }

  async function remove() {
    if (!confirm(`Delete "${it!.title}"? Its notes, sessions and photos go with it. This can't be undone.`)) return;
    await db.deleteItem(it!.id);
    go(KIND_PATH[it!.kind]);
  }

  return (
    <article className="item">
      <header className="item-hero">
        <Cover item={it} className="item-hero-img" />
        <div className="item-hero-shade" />
        <div className="item-hero-top">
          <a href={`#/${KIND_PATH[it.kind]}`} className="chip-btn"><Icon name="back" size={16} /> {BACK[it.kind]}</a>
          <span className="hero-actions">
            <a href={`#/edit/${it.id}`} className="chip-btn"><Icon name="edit" size={16} /> Edit</a>
            <button className="chip-btn" onClick={remove} aria-label="Delete"><Icon name="trash" size={16} /></button>
          </span>
        </div>
        <div className="item-hero-copy">
          <span className="tags">
            <span className="chip light">{it.category}</span>
            <StatusChip status={it.status} />
            <span className={`chip pr-${it.priority.toLowerCase()}`}>{it.priority} priority</span>
          </span>
          <h1>{it.title}</h1>
          {it.description && <p>{it.description}</p>}
        </div>
      </header>

      <div className="item-grid">
        <div className="col">
          {done && <GainedCard it={it} onEdit={() => setReflect(true)} />}

          {it.kind === "wish" && !done && <Money it={it} cur={settings.currency} save={save} />}
          {it.kind !== "wish" && <Milestones it={it} save={save} />}
          {it.kind === "hobby" && <Practice it={it} save={save} />}
          <Journal it={it} save={save} />
          <Gallery it={it} save={save} />
        </div>

        <aside className="col side-col">
          <section className="card status-card">
            <div className="status-top">
              <Ring value={p} size={92} stroke={9} />
              <div>
                <label className="f">Status
                  <select value={it.status} onChange={(e) => setStatus(e.target.value)}>
                    {STATUSES[it.kind].map((s) => <option key={s}>{s}</option>)}
                  </select>
                </label>
              </div>
            </div>
            {!done && !it.milestones.length && !(it.kind === "wish" && it.status === "Saving") && (
              <label className="f">Progress: {it.progress}%
                <input type="range" min="0" max="100" step="5" value={it.progress} onChange={(e) => save({ ...it, progress: Number(e.target.value) })} onPointerUp={() => logFor(it, "progress", `${it.title}: ${it.progress}%`)} />
              </label>
            )}
            <dl className="facts">
              {it.startDate && <><dt>Started</dt><dd>{fmtDate(it.startDate)}</dd></>}
              {it.targetDate && <><dt>Target</dt><dd>{fmtDate(it.targetDate)}</dd></>}
              {it.completedDate && <><dt>Completed</dt><dd>{fmtDate(it.completedDate)}</dd></>}
              {it.skillLevel && <><dt>Skill level</dt><dd>{it.skillLevel}</dd></>}
              {it.kind !== "wish" && it.budget != null && <><dt>Budget</dt><dd>{money(it.budget, settings.currency)}</dd></>}
              {it.spent != null && <><dt>Spent</dt><dd>{money(it.spent, settings.currency)}</dd></>}
            </dl>
            {!done && (
              <button className="btn btn-brand wide" onClick={() => setStatus(doneStatus)}>
                <Icon name="check" size={18} /> Mark as {doneStatus.toLowerCase()}
              </button>
            )}
          </section>

          {it.nextStep && (
            <section className="card next">
              <h3><Icon name="flag" size={18} /> Next step</h3>
              <p>{it.nextStep}</p>
            </section>
          )}
          {done && (
            <section className="card">
              <h3>How much did you enjoy it?</h3>
              <Stars value={it.rating} onChange={(n) => save({ ...it, rating: n || undefined })} />
            </section>
          )}
        </aside>
      </div>

      {reflect && <Reflect it={it} save={save} close={() => setReflect(false)} cur={settings.currency} />}
    </article>
  );
}

/* ── wishlist money ── */
function Money({ it, cur, save }: { it: Item; cur: string; save: (i: Item) => Promise<void> }) {
  const [add, setAdd] = useState("");
  const pctSaved = it.budget ? Math.min(100, Math.round(((it.saved ?? 0) / it.budget) * 100)) : 0;
  return (
    <section className="card">
      <h2><Icon name="star" /> Savings</h2>
      {it.budget ? (
        <>
          <p className="money-line"><b>{money(it.saved ?? 0, cur)}</b> saved of {money(it.budget, cur)}</p>
          <Bar value={pctSaved} />
          <p className="muted">{pctSaved >= 100 ? "You have enough. Time to get it!" : `${money(it.budget - (it.saved ?? 0), cur)} to go.`}</p>
        </>
      ) : (
        <p className="muted">Add a price in Edit to track your savings.</p>
      )}
      <form
        className="inline-form"
        onSubmit={async (e) => {
          e.preventDefault();
          const v = Number(add);
          if (!v) return;
          await save({ ...it, saved: Math.max(0, (it.saved ?? 0) + v), status: it.status === "Want" ? "Saving" : it.status });
          await logFor(it, "progress", `Saved ${money(v, cur)} for ${it.title}`);
          setAdd("");
        }}
      >
        <input type="number" inputMode="decimal" placeholder={`Add savings (${cur})`} value={add} onChange={(e) => setAdd(e.target.value)} aria-label="Amount saved" />
        <button className="btn btn-soft">Add</button>
      </form>
      {it.link && <a className="link" href={it.link} target="_blank" rel="noreferrer"><Icon name="link" size={16} /> View product</a>}
    </section>
  );
}

/* ── milestones ── */
function Milestones({ it, save }: { it: Item; save: (i: Item) => Promise<void> }) {
  const [text, setText] = useState("");
  return (
    <section className="card">
      <h2><Icon name="project" /> Milestones</h2>
      {!it.milestones.length && <p className="muted">Break it into small steps. Progress follows your ticks.</p>}
      <ul className="checks">
        {it.milestones.map((m) => (
          <li key={m.id}>
            <label>
              <input
                type="checkbox"
                checked={m.done}
                onChange={async () => {
                  await save({ ...it, milestones: it.milestones.map((x) => (x.id === m.id ? { ...x, done: !x.done } : x)) });
                  if (!m.done) await logFor(it, "milestone", `${it.title}: ${m.text}`);
                }}
              />
              <span>{m.text}</span>
            </label>
            <button className="icon-btn" aria-label={`Remove ${m.text}`} onClick={() => save({ ...it, milestones: it.milestones.filter((x) => x.id !== m.id) })}>
              <Icon name="x" size={14} />
            </button>
          </li>
        ))}
      </ul>
      <form
        className="inline-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          save({ ...it, milestones: [...it.milestones, { id: uid("m_"), text: text.trim(), done: false }] });
          setText("");
        }}
      >
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Add a milestone" aria-label="New milestone" />
        <button className="btn btn-soft">Add</button>
      </form>
    </section>
  );
}

/* ── hobby practice ── */
function Practice({ it, save }: { it: Item; save: (i: Item) => Promise<void> }) {
  const [min, setMin] = useState("30");
  const [date, setDate] = useState(today());
  const [note, setNote] = useState("");
  const total = it.sessions.reduce((a, s) => a + s.minutes, 0);
  const streak = weekStreak(it);
  const sorted = [...it.sessions].sort((a, b) => b.date.localeCompare(a.date));
  const [editing, setEditing] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  return (
    <section className="card">
      <h2><Icon name="clock" /> Practice</h2>
      <div className="mini-stats">
        <span><b>{hours(total)}</b><small>practised</small></span>
        <span><b>{it.sessions.length}</b><small>sessions</small></span>
        <span><b>{streak}</b><small>{streak === 1 ? "week" : "weeks"} streak 🔥</small></span>
      </div>
      <form
        className="inline-form wrap"
        onSubmit={async (e) => {
          e.preventDefault();
          const m = Number(min);
          if (!m) return;
          await save({ ...it, sessions: [...it.sessions, { id: uid("s_"), date, minutes: m, note: note.trim() || undefined }], status: it.status === "Want to Start" || it.status === "Planning" ? "In Progress" : it.status });
          await logFor(it, "session", `Practised ${it.title} (${hours(m)})`);
          setNote("");
        }}
      >
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Date" />
        <input type="number" min="1" inputMode="numeric" value={min} onChange={(e) => setMin(e.target.value)} aria-label="Minutes" style={{ maxWidth: 90 }} />
        <span className="unit">min</span>
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="What did you do? (optional)" aria-label="Session note" />
        <button className="btn btn-soft">Log session</button>
      </form>
      <ul className="sessions">
        {(all ? sorted : sorted.slice(0, 6)).map((s) =>
          editing === s.id ? (
            <li key={s.id} className="sess-edit">
              <SessionEdit
                s={s}
                onCancel={() => setEditing(null)}
                onSave={async (next) => {
                  await save({ ...it, sessions: it.sessions.map((x) => (x.id === s.id ? next : x)) });
                  setEditing(null);
                }}
              />
            </li>
          ) : (
            <li key={s.id}>
              <span>{fmtDate(s.date, { month: "short", day: "numeric" })}</span>
              <b>{hours(s.minutes)}</b>
              <em>{s.note}</em>
              <span className="sess-acts">
                <button type="button" className="icon-btn sm" aria-label={`Edit session of ${fmtDate(s.date)}`} onClick={() => setEditing(s.id)}>
                  <Icon name="edit" size={16} />
                </button>
                <button
                  type="button"
                  className="icon-btn sm"
                  aria-label={`Delete session of ${fmtDate(s.date)}`}
                  onClick={async () => {
                    if (!confirm(`Delete the ${hours(s.minutes)} session on ${fmtDate(s.date)}?`)) return;
                    await save({ ...it, sessions: it.sessions.filter((x) => x.id !== s.id) });
                  }}
                >
                  <Icon name="trash" size={16} />
                </button>
              </span>
            </li>
          ),
        )}
      </ul>
      {sorted.length > 6 && (
        <button type="button" className="link-like more-link" onClick={() => setAll(!all)}>
          {all ? "Show fewer" : `Show all ${sorted.length} sessions`}
        </button>
      )}
    </section>
  );
}

function SessionEdit({ s, onSave, onCancel }: { s: Session; onSave: (s: Session) => Promise<void>; onCancel: () => void }) {
  const [date, setDate] = useState(s.date);
  const [min, setMin] = useState(String(s.minutes));
  const [note, setNote] = useState(s.note ?? "");
  return (
    <form
      className="inline-form wrap"
      onSubmit={async (e) => {
        e.preventDefault();
        const m = Number(min);
        if (!m || !date) return;
        await onSave({ ...s, date, minutes: m, note: note.trim() || undefined });
      }}
    >
      <input type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Date" />
      <span className="min-wrap">
        <input type="number" min="1" inputMode="numeric" value={min} onChange={(e) => setMin(e.target.value)} aria-label="Minutes" />
        <span className="unit">min</span>
      </span>
      <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="What did you do? (optional)" aria-label="Session note" />
      <div className="sess-btns">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>
        <button className="btn btn-brand">Save</button>
      </div>
    </form>
  );
}

/* ── journal notes ── */
function Journal({ it, save }: { it: Item; save: (i: Item) => Promise<void> }) {
  const [text, setText] = useState("");
  const [photo, setPhoto] = useState<string>();
  const file = useRef<HTMLInputElement>(null);
  const preview = usePhoto(photo);
  const notes = [...it.notes].sort((a, b) => b.date.localeCompare(a.date));
  return (
    <section className="card">
      <h2><Icon name="edit" /> Notes & updates</h2>
      <form
        className="note-form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!text.trim() && !photo) return;
          await save({ ...it, notes: [...it.notes, { id: uid("n_"), date: today(), text: text.trim(), photo }], photos: photo ? [...it.photos, photo] : it.photos });
          await logFor(it, "note", `New note on ${it.title}`);
          setText("");
          setPhoto(undefined);
        }}
      >
        <textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder="How is it going? What did you notice?" aria-label="New note" />
        <div className="note-actions">
          <button type="button" className="btn btn-ghost" onClick={() => file.current?.click()}><Icon name="camera" size={18} /> Photo</button>
          {preview && <img className="note-prev" src={preview} alt="" />}
          <button className="btn btn-soft">Add note</button>
        </div>
        <input ref={file} type="file" accept="image/*" hidden onChange={async (e) => e.target.files?.[0] && setPhoto(await db.savePhoto(e.target.files[0]))} />
      </form>
      <ol className="notes">
        {notes.map((n) => (
          <li key={n.id}>
            <small>{fmtDate(n.date)}</small>
            {n.text && <p>{n.text}</p>}
            {n.photo && <Photo refId={n.photo} className="note-photo" />}
          </li>
        ))}
      </ol>
    </section>
  );
}

/* ── photos, with before & after ── */
function Gallery({ it, save }: { it: Item; save: (i: Item) => Promise<void> }) {
  const file = useRef<HTMLInputElement>(null);
  const [cmp, setCmp] = useState(50);
  const photos = it.photos;
  return (
    <section className="card">
      <div className="card-head">
        <h2><Icon name="image" /> Photos</h2>
        <button className="btn btn-soft" onClick={() => file.current?.click()}><Icon name="plus" size={16} /> Add</button>
      </div>
      <input
        ref={file}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={async (e) => {
          const fs = [...(e.target.files ?? [])];
          const ids = [];
          for (const f of fs) ids.push(await db.savePhoto(f));
          if (ids.length) {
            await save({ ...it, photos: [...it.photos, ...ids], cover: it.cover ?? ids[0] });
            await logFor(it, "photo", `Added ${ids.length} photo${ids.length > 1 ? "s" : ""} to ${it.title}`);
          }
        }}
      />
      {!photos.length && <p className="muted">Progress pictures, the day you got it, the view from the top…</p>}
      <div className="gallery">
        {photos.map((p) => (
          <button key={p} className={`gthumb ${p === it.cover ? "is-cover" : ""}`} onClick={() => save({ ...it, cover: p })} title="Use as cover">
            <Photo refId={p} />
            {p === it.cover && <span>Cover</span>}
          </button>
        ))}
      </div>
      {photos.length >= 2 && (
        <div className="ba">
          <h3>Before &amp; after</h3>
          <div className="ba-frame">
            <Photo refId={photos[photos.length - 1]} className="ba-img" />
            <div className="ba-top" style={{ clipPath: `inset(0 ${100 - cmp}% 0 0)` }}>
              <Photo refId={photos[0]} className="ba-img" />
            </div>
            <span className="ba-line" style={{ left: `${cmp}%` }} />
            <span className="ba-tag l">Before</span>
            <span className="ba-tag r">After</span>
          </div>
          <input type="range" min="0" max="100" value={cmp} onChange={(e) => setCmp(Number(e.target.value))} aria-label="Compare before and after" />
        </div>
      )}
    </section>
  );
}

/* ── what I gained ── */
const YN: Record<string, string> = { yes: "Yes", maybe: "Maybe", no: "No" };

function GainedCard({ it, onEdit }: { it: Item; onEdit: () => void }) {
  const g = it.gained;
  const rows: [string, string | undefined][] = [
    ["What I learned", g.learned],
    ["Skills I developed", g.skills],
    ["Memories I made", g.memories],
    ["How I felt", g.felt],
  ];
  const any = rows.some(([, v]) => v);
  return (
    <section className="card gained">
      <div className="card-head">
        <span className="gained-tag">{it.status} {it.completedDate && `· ${fmtDate(it.completedDate)}`}</span>
        <button className="btn btn-ghost" onClick={onEdit}><Icon name="edit" size={16} /> {any ? "Edit" : "Write it"}</button>
      </div>
      <h2 className="script">What I gained</h2>
      {any ? (
        <ul className="gained-list">
          {rows.filter(([, v]) => v).map(([k, v]) => (
            <li key={k}><small>{k}</small><span>{v}</span></li>
          ))}
        </ul>
      ) : (
        <p className="muted">Take a minute to remember what this gave you. Future you will love reading it.</p>
      )}
      <div className="gained-foot">
        {it.rating ? <Stars value={it.rating} size={18} /> : null}
        {g.recommend && <span className="chip">Would recommend: {YN[g.recommend]}</span>}
        {g.again && <span className="chip">Do it again: {YN[g.again]}</span>}
        {it.worthIt && <span className="chip">Worth it: {it.worthIt === "yes" ? "Yes" : "No"}</span>}
      </div>
    </section>
  );
}

function Reflect({ it, save, close, cur }: { it: Item; save: (i: Item) => Promise<void>; close: () => void; cur: string }) {
  const [g, setG] = useState<Gained>({ ...it.gained });
  const [rating, setRating] = useState(it.rating ?? 0);
  const [spent, setSpent] = useState(it.spent ?? it.budget ?? "");
  const [worth, setWorth] = useState(it.worthIt);
  const f = (k: keyof Gained, label: string, ph: string) => (
    <label className="f wide">{label}
      <textarea rows={2} value={(g[k] as string) ?? ""} onChange={(e) => setG({ ...g, [k]: e.target.value })} placeholder={ph} />
    </label>
  );
  const choice = (k: "recommend" | "again", label: string) => (
    <fieldset className="f">
      <legend>{label}</legend>
      <span className="seg small">
        {(["yes", "maybe", "no"] as const).map((v) => (
          <button type="button" key={v} className={g[k] === v ? "on" : ""} aria-pressed={g[k] === v} onClick={() => setG({ ...g, [k]: v })}>{YN[v]}</button>
        ))}
      </span>
    </fieldset>
  );
  return (
    <div className="modal-bg" onClick={close}>
      <form
        className="modal"
        role="dialog"
        aria-label="What I gained"
        onClick={(e) => e.stopPropagation()}
        onSubmit={async (e) => {
          e.preventDefault();
          await save({ ...it, gained: g, rating: rating || undefined, spent: spent === "" ? undefined : Number(spent), worthIt: worth });
          close();
        }}
      >
        <div className="modal-head">
          <span className="confetti" aria-hidden="true">🎉</span>
          <div>
            <h2>You did it!</h2>
            <p className="muted">{it.title}. Before you move on: what did it give you?</p>
          </div>
        </div>
        <div className="fields">
          {f("learned", "What did I learn?", "Something new about a place, a skill, yourself…")}
          {f("skills", "What skills did I develop?", "")}
          {f("memories", "What memories did I make?", "The moment you'll tell people about")}
          {f("felt", "How did I feel?", "")}
          <label className="f">How much did I spend? ({cur})
            <input type="number" min="0" inputMode="decimal" value={spent} onChange={(e) => setSpent(e.target.value === "" ? "" : Number(e.target.value))} />
          </label>
          <fieldset className="f">
            <legend>How much did I enjoy it?</legend>
            <Stars value={rating} onChange={setRating} />
          </fieldset>
          {choice("recommend", "Would I recommend it?")}
          {choice("again", "Do I want to continue or do it again?")}
          {it.kind === "wish" && (
            <fieldset className="f">
              <legend>Was it worth it?</legend>
              <span className="seg small">
                {(["yes", "no"] as const).map((v) => (
                  <button type="button" key={v} className={worth === v ? "on" : ""} aria-pressed={worth === v} onClick={() => setWorth(v)}>{v === "yes" ? "Yes" : "No"}</button>
                ))}
              </span>
            </fieldset>
          )}
        </div>
        <div className="form-bar">
          <button type="button" className="btn btn-ghost" onClick={close}>Later</button>
          <button className="btn btn-brand">Save memory</button>
        </div>
      </form>
    </div>
  );
}
