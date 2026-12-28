import { useEffect, useRef, useState } from "react";
import { logFor, saveItem } from "../actions";
import * as db from "../db";
import { go } from "../router";
import { useData, usePhoto } from "../store";
import { ItemReminders } from "./Reminders";
import { Bar, Cover, Icon, Photo, Ring, Stars, StatusChip } from "../ui";
import type { Gained, Item, Milestone, Note, Session } from "../types";
import { DONE, STATUSES, today, uid } from "../types";

const BACK = { wish: "Wishlist", hobby: "Hobbies", project: "Projects" } as const;
import { fmtDate, hours, isDone, KIND_PATH, money, progressOf, weekStreak, curOf } from "../util";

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

          {it.kind === "wish" && !done && <Money it={it} cur={curOf(it, settings.currency)} save={save} />}
          <Milestones it={it} save={save} />
          {it.kind === "hobby" && <Practice it={it} save={save} />}
          {!isDone(it) && <ItemReminders it={it} />}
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
              {it.link && <><dt>Link</dt><dd><a className="fact-link" href={it.link} target="_blank" rel="noreferrer">{(() => { try { return new URL(it.link).hostname.replace(/^www\./, ""); } catch { return "Open"; } })()} <Icon name="link" size={13} /></a></dd></>}
              {it.kind !== "wish" && it.budget != null && <><dt>Budget</dt><dd>{money(it.budget, curOf(it, settings.currency))}</dd></>}
              {it.spent != null && <><dt>Spent</dt><dd>{money(it.spent, curOf(it, settings.currency))}</dd></>}
            </dl>
            {!done && (
              <button className="btn btn-brand wide" onClick={() => setStatus(doneStatus)}>
                <Icon name="check" size={18} /> Mark as {doneStatus.toLowerCase()}
              </button>
            )}
          </section>

          {it.kind !== "wish" && <ToWishlist it={it} save={save} />}
          {it.kind === "wish" && it.fromItem && <FromItem id={it.fromItem} />}
          {it.kind === "wish" && (it.category === "Travel" || it.trip) && <ToHikaya it={it} save={save} />}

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

      {reflect && <Reflect it={it} save={save} close={() => setReflect(false)} cur={curOf(it, settings.currency)} />}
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
  const [open, setOpen] = useState<string | null>(null);
  const done = it.milestones.filter((m) => m.done).length;
  const current = it.milestones.find((m) => m.id === open);
  const toggle = async (m: Milestone) => {
    const next = m.done ? { ...m, done: false, doneDate: undefined } : { ...m, done: true, progress: 100, doneDate: m.doneDate ?? today() };
    await save({ ...it, milestones: it.milestones.map((x) => (x.id === m.id ? next : x)) });
    if (!m.done) await logFor(it, "milestone", `${it.title}: ${m.text} done`);
  };
  return (
    <section className="card">
      <div className="card-head">
        <h2><Icon name="project" /> {it.kind === "wish" ? "Steps" : "Milestones"}</h2>
        {it.milestones.length > 0 && <span className="ms-count">{done} of {it.milestones.length} done</span>}
      </div>
      <p className="muted">
        {it.milestones.length
          ? "Tap one to add its photo, progress, quotes and what you learned."
          : it.kind === "wish" ? "What needs to happen first? Compare models, save half, book the dates…" : "Break it into parts you can track one by one, like each book of a reading goal."}
      </p>
      <ul className="ms-list">
        {it.milestones.map((m, k) => {
          const p = m.done ? 100 : m.progress ?? 0;
          return (
            <li key={m.id} className={m.done ? "done" : ""}>
              <button type="button" className={`ms-tick ${m.done ? "on" : ""}`} aria-label={m.done ? `Mark ${m.text} as not done` : `Mark ${m.text} as done`} aria-pressed={m.done} onClick={() => toggle(m)}>
                {m.done && <Icon name="check" size={16} />}
              </button>
              <button type="button" className="ms-row" onClick={() => setOpen(m.id)}>
                {m.photos?.[0] ? <Photo refId={m.photos[0]} className="ms-thumb" /> : <span className="ms-thumb ms-num">{k + 1}</span>}
                <span className="ms-main">
                  <b>{m.text}</b>
                  <small>
                    {m.done ? `Done${m.doneDate ? ` · ${fmtDate(m.doneDate, { day: "numeric", month: "short" })}` : ""}` : p ? `In progress · ${p}%` : "Not started"}
                    {m.rating ? ` · ${"★".repeat(m.rating)}` : ""}
                    {m.quotes?.length ? ` · 💬 ${m.quotes.length}` : ""}
                  </small>
                  {!m.done && p > 0 && <span className="ms-bar"><i style={{ width: `${p}%` }} /></span>}
                </span>
                <Icon name="next" size={18} />
              </button>
            </li>
          );
        })}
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
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder={it.kind === "wish" ? "Add a step" : "Add a milestone, e.g. a book title"} aria-label="New milestone" />
        <button className="btn btn-soft">Add</button>
      </form>
      {current && <MilestoneSheet it={it} m={current} save={save} close={() => setOpen(null)} />}
    </section>
  );
}

function MilestoneSheet({ it, m, save, close }: { it: Item; m: Milestone; save: (i: Item) => Promise<void>; close: () => void }) {
  const [d, setD] = useState<Milestone>({ ...m, photos: m.photos ?? [], quotes: m.quotes ?? [] });
  const [quote, setQuote] = useState("");
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const set = <K extends keyof Milestone>(k: K, v: Milestone[K]) => setD((x) => ({ ...x, [k]: v }));
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [close]);

  const store = async (next: Milestone, extraPhotos: string[] = []) => {
    const milestones = it.milestones.map((x) => (x.id === m.id ? next : x));
    const photos = [...it.photos, ...extraPhotos.filter((p) => !it.photos.includes(p))];
    await save({ ...it, milestones, photos });
  };
  const finish = async (asDone: boolean) => {
    setBusy(true);
    const q = quote.trim();
    const base = q ? { ...d, quotes: [...(d.quotes ?? []), q] } : d;
    const next = asDone ? { ...base, done: true, progress: 100, doneDate: base.doneDate ?? today() } : base;
    await store(next, next.photos);
    if (asDone && !m.done) await logFor(it, "milestone", `${it.title}: ${next.text} done`);
    close();
  };
  const p = d.done ? 100 : d.progress ?? 0;

  return (
    <div className="modal-bg" onClick={close}>
      <form className="modal ms-sheet" role="dialog" aria-label={d.text} onClick={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); finish(false); }}>
        <div className="ms-sheet-head">
          <input className="ms-title" value={d.text} onChange={(e) => set("text", e.target.value)} aria-label="Name" />
          <button type="button" className="icon-btn" aria-label="Close" onClick={close}><Icon name="x" /></button>
        </div>

        <div className="ms-photos">
          {d.photos!.map((ph) => (
            <span key={ph} className="ms-photo">
              <Photo refId={ph} />
              <button type="button" aria-label="Remove photo" onClick={() => set("photos", d.photos!.filter((x) => x !== ph))}><Icon name="x" size={14} /></button>
            </span>
          ))}
          <button type="button" className="ms-photo ms-add" onClick={() => file.current?.click()}>
            <Icon name="camera" /> <span>{d.photos!.length ? "Add" : "Add a photo"}</span>
          </button>
          <input ref={file} type="file" accept="image/*" multiple hidden onChange={async (e) => {
            const ids: string[] = [];
            for (const f of Array.from(e.target.files ?? [])) ids.push(await db.savePhoto(f));
            set("photos", [...d.photos!, ...ids]);
            e.target.value = "";
          }} />
        </div>

        <div className="fields">
          <label className="f wide">Progress · {p}%
            <input type="range" min="0" max="100" step="5" value={p} disabled={d.done} onChange={(e) => set("progress", Number(e.target.value))} />
          </label>
          <label className="f">Started
            <input type="date" value={d.startDate ?? ""} onChange={(e) => set("startDate", e.target.value || undefined)} />
          </label>
          <label className="f">Finished
            <input type="date" value={d.doneDate ?? ""} onChange={(e) => setD((x) => ({ ...x, doneDate: e.target.value || undefined, ...(e.target.value ? { done: true, progress: 100 } : { done: false }) }))} />
          </label>

          <div className="f wide">
            <span className="f-label">Quotes I loved</span>
            {d.quotes!.length > 0 && (
              <ul className="ms-quotes">
                {d.quotes!.map((q, i) => (
                  <li key={i}>
                    <blockquote>“{q}”</blockquote>
                    <button type="button" className="icon-btn sm" aria-label="Remove quote" onClick={() => set("quotes", d.quotes!.filter((_, j) => j !== i))}><Icon name="trash" size={15} /></button>
                  </li>
                ))}
              </ul>
            )}
            <span className="ms-quote-add">
              <textarea rows={2} value={quote} onChange={(e) => setQuote(e.target.value)} placeholder="A line worth keeping" aria-label="New quote" />
              <button type="button" className="btn btn-soft" disabled={!quote.trim()} onClick={() => { set("quotes", [...d.quotes!, quote.trim()]); setQuote(""); }}>Add</button>
            </span>
          </div>

          <label className="f wide">What I learned
            <textarea rows={3} value={d.learned ?? ""} onChange={(e) => set("learned", e.target.value)} placeholder="The idea you'll remember" />
          </label>
          <label className="f wide">My experience
            <textarea rows={3} value={d.experience ?? ""} onChange={(e) => set("experience", e.target.value)} placeholder="How it felt, where you were, what it changed" />
          </label>
          <fieldset className="f wide">
            <legend>My rating</legend>
            <Stars value={d.rating ?? 0} onChange={(n) => set("rating", n || undefined)} />
          </fieldset>
        </div>

        <div className="ms-sheet-foot">
          <button type="button" className="btn btn-ghost ms-del" onClick={async () => {
            if (!confirm(`Delete "${m.text}" and everything written in it?`)) return;
            await save({ ...it, milestones: it.milestones.filter((x) => x.id !== m.id) });
            close();
          }}><Icon name="trash" size={16} /> Delete</button>
          <span className="spacer" />
          <button className="btn btn-soft" disabled={busy}>Save</button>
          {!d.done && <button type="button" className="btn btn-brand" disabled={busy} onClick={() => finish(true)}><Icon name="check" size={18} /> Mark as done</button>}
        </div>
      </form>
    </div>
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
        {notes.map((n) => <NoteRow key={n.id} it={it} n={n} save={save} />)}
      </ol>
    </section>
  );
}

function NoteRow({ it, n, save }: { it: Item; n: Note; save: (i: Item) => Promise<void> }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(n.text);
  const [photo, setPhoto] = useState(n.photo);
  const file = useRef<HTMLInputElement>(null);
  const preview = usePhoto(photo);
  const remove = async () => {
    if (!confirm("Delete this note" + (n.photo ? " and its photo?" : "?"))) return;
    await save(dropPhoto({ ...it, notes: it.notes.filter((x) => x.id !== n.id) }, n.photo));
    if (n.photo && !stillUsed(it, n.photo, n.id)) await db.deletePhoto(n.photo);
  };
  if (editing)
    return (
      <li className="note-edit">
        <small>{fmtDate(n.date)}</small>
        <textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} aria-label="Note" />
        {preview && <span className="note-prev-wrap"><img className="note-prev" src={preview} alt="" /><button type="button" className="mini-x" aria-label="Remove photo" onClick={() => setPhoto(undefined)}><Icon name="x" size={14} /></button></span>}
        <div className="note-actions">
          <button type="button" className="btn btn-ghost" onClick={() => file.current?.click()}><Icon name="camera" size={18} /> {photo ? "Change photo" : "Photo"}</button>
          <span className="grow" />
          <button type="button" className="btn btn-ghost" onClick={() => { setEditing(false); setText(n.text); setPhoto(n.photo); }}>Cancel</button>
          <button type="button" className="btn btn-soft" onClick={async () => {
            if (!text.trim() && !photo) return remove();
            let next: Item = { ...it, notes: it.notes.map((x) => (x.id === n.id ? { ...x, text: text.trim(), photo } : x)) };
            if (photo !== n.photo) {
              if (n.photo) next = dropPhoto(next, n.photo, n.id);
              if (photo && !next.photos.includes(photo)) next = { ...next, photos: [...next.photos, photo] };
            }
            await save(next);
            if (n.photo && photo !== n.photo && !stillUsed(next, n.photo)) await db.deletePhoto(n.photo);
            setEditing(false);
          }}>Save</button>
        </div>
        <input ref={file} type="file" accept="image/*" hidden onChange={async (e) => e.target.files?.[0] && setPhoto(await db.savePhoto(e.target.files[0]))} />
      </li>
    );
  return (
    <li>
      <div className="note-head">
        <small>{fmtDate(n.date)}</small>
        <span className="note-tools">
          <button className="icon-btn" aria-label="Edit note" onClick={() => setEditing(true)}><Icon name="edit" size={15} /></button>
          <button className="icon-btn" aria-label="Delete note" onClick={remove}><Icon name="trash" size={15} /></button>
        </span>
      </div>
      {n.text && <p>{n.text}</p>}
      {n.photo && <Photo refId={n.photo} className="note-photo" />}
    </li>
  );
}

/** is this photo still used anywhere in the item (other than the note being changed)? */
function stillUsed(it: Item, ref: string, exceptNote?: string) {
  return it.cover === ref || it.photos.includes(ref) || it.notes.some((n) => n.id !== exceptNote && n.photo === ref) || it.milestones.some((m) => m.photos?.includes(ref));
}
/** take a photo out of the item: gallery, notes, milestones and cover */
function dropPhoto(it: Item, ref?: string, keepNote?: string): Item {
  if (!ref) return it;
  const photos = it.photos.filter((p) => p !== ref);
  return {
    ...it,
    photos,
    notes: it.notes.map((n) => (n.photo === ref && n.id !== keepNote ? { ...n, photo: undefined } : n)),
    milestones: it.milestones.map((m) => (m.photos?.includes(ref) ? { ...m, photos: m.photos.filter((p) => p !== ref) } : m)),
    cover: it.cover === ref ? photos[0] : it.cover,
  };
}

/* ── photos, with before & after ── */
function Gallery({ it, save }: { it: Item; save: (i: Item) => Promise<void> }) {
  const file = useRef<HTMLInputElement>(null);
  const [cmp, setCmp] = useState(50);
  // a picture added in MIZAN (the shared wishlist) is the cover but isn't in the gallery yet: show it first
  const photos = it.cover && !it.photos.includes(it.cover) ? [it.cover, ...it.photos] : it.photos;
  const removePhoto = async (p: string) => {
    const inNotes = it.notes.some((n) => n.photo === p);
    if (!confirm(inNotes ? "Delete this photo? It's also in a note, and will be removed from there too." : p === it.cover ? "Delete this photo? It's the cover picture." : "Delete this photo?")) return;
    await save(dropPhoto(it, p));
    await db.deletePhoto(p);
  };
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
      {photos.length > 0 && <p className="muted small">Tap a photo to make it the cover. Tap × to delete it.</p>}
      <div className="gallery">
        {photos.map((p) => (
          <div key={p} className={`gthumb ${p === it.cover ? "is-cover" : ""}`}>
            <button className="gthumb-img" onClick={() => save({ ...it, cover: p })} title="Use as cover" aria-label={p === it.cover ? "Cover photo" : "Use as cover"}>
              <Photo refId={p} />
            </button>
            {p === it.cover && <span>Cover</span>}
            <button className="mini-x" aria-label="Delete photo" onClick={() => removePhoto(p)}><Icon name="x" size={14} /></button>
          </div>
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

/* ── a hobby or project that needs money: copy it to the wishlist (shared with MIZAN, where you can save for it) ── */
function ToWishlist({ it, save }: { it: Item; save: (i: Item) => Promise<void> }) {
  const { items, settings } = useData();
  const wish = it.wishId ? items.find((w) => w.id === it.wishId) : undefined;
  const [busy, setBusy] = useState(false);
  if (wish)
    return (
      <section className="card to-wish on">
        <h3>💰 On your wishlist</h3>
        <p className="muted small">{wish.budget ? `${money(wish.budget, curOf(wish, settings.currency))} · ` : ""}{wish.status}</p>
        <a className="btn btn-soft" href={`#/item/${wish.id}`}>Open the wish</a>
      </section>
    );
  async function copy() {
    setBusy(true);
    const now = new Date().toISOString();
    const w: Item = {
      id: uid("i_"),
      kind: "wish",
      title: it.title,
      category: it.category,
      description: it.description,
      cover: it.cover,
      status: "Want",
      priority: it.priority,
      progress: 0,
      budget: it.budget,
      currency: it.currency,
      link: it.link,
      targetDate: it.targetDate,
      fromItem: it.id,
      sessions: [],
      milestones: [],
      notes: [],
      photos: it.cover ? [it.cover] : [],
      gained: {},
      createdAt: now,
      updatedAt: now,
    };
    await db.putItem(w);
    await save({ ...it, wishId: w.id });
    await logFor(w, "created", `Added ${w.title} to the wishlist`);
    go(`edit/${w.id}`); // set the price and what it needs
  }
  return (
    <section className="card to-wish">
      <h3>💰 Needs money?</h3>
      <p className="muted small">Gear, lessons, fees… Copy this {it.kind} to your wishlist to set a price and save for it{db.sharedWishes() ? " in MIZAN" : ""}. This {it.kind} stays as it is.</p>
      <button className="btn btn-soft" disabled={busy} onClick={copy}>{busy ? "Adding…" : "Add to wishlist"}</button>
    </section>
  );
}

function FromItem({ id }: { id: string }) {
  const { items } = useData();
  const src = items.find((i) => i.id === id);
  if (!src) return null;
  return (
    <section className="card to-wish on">
      <h3>{src.kind === "hobby" ? "🎨 From your hobby" : "📌 From your project"}</h3>
      <a className="btn btn-soft" href={`#/item/${src.id}`}>{src.title}</a>
    </section>
  );
}

/* ── travel wishes ↔ Hikaya (the travel journal app on the same account) ── */
function ToHikaya({ it, save }: { it: Item; save: (i: Item) => Promise<void> }) {
  const { settings } = useData();
  const [busy, setBusy] = useState(false);
  const signedIn = db.sharedWishes();
  const ready = (it.budget && (it.saved ?? 0) >= it.budget) || isDone(it);
  if (it.trip)
    return (
      <section className="card to-wish on">
        <h3>✈️ In Hikaya</h3>
        <p className="muted small">{isDone(it) ? "Write the story of this trip and make it a book." : "Planned there as a trip. Add the dates, places and, after you go, your memories."}</p>
        <a className="btn btn-soft" href={`${db.HIKAYA}/journal?id=${it.trip.journalId}`} target="_blank" rel="noreferrer">Open in Hikaya</a>
      </section>
    );
  async function send() {
    setBusy(true);
    try {
      const { journalId } = await db.planInHikaya(it, settings.currency);
      await save({ ...it, trip: { journalId, destination: it.title.replace(/^trip:\s*/i, ""), startDate: it.targetDate } });
    } catch (e) {
      alert(`Couldn't send it to Hikaya: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className={`card to-wish ${ready ? "ready" : ""}`}>
      <h3>{ready ? "🎉 Saving done: plan the trip" : "✈️ Plan it in Hikaya"}</h3>
      <p className="muted small">
        {signedIn
          ? "Make it a trip in Hikaya, your travel journal: dates, places, and the story with photos after you go. It stays here too."
          : "Sign in (Settings) to send this trip to Hikaya, your travel journal."}
      </p>
      {signedIn && <button className="btn btn-soft" disabled={busy} onClick={send}>{busy ? "Sending…" : "Send to Hikaya"}</button>}
    </section>
  );
}
