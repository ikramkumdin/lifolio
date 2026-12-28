import { CURRENCIES } from "../types";
import { useRef, useState } from "react";
import { saveItem } from "../actions";
import * as db from "../db";
import { go } from "../router";
import { useData } from "../store";
import { Cover, Icon } from "../ui";
import type { Item, Kind } from "../types";
import { CATEGORIES, KIND_LABEL, PRIORITIES, STATUSES, uid } from "../types";
import { KIND_PATH, curOf } from "../util";

function blank(kind: Kind): Item {
  const now = new Date().toISOString();
  return {
    id: uid("i_"),
    kind,
    title: "",
    category: kind === "wish" ? "Tech" : kind === "hobby" ? "Creative" : "Learning",
    description: "",
    status: STATUSES[kind][0],
    priority: "Medium",
    progress: 0,
    sessions: [],
    milestones: [],
    notes: [],
    photos: [],
    gained: {},
    createdAt: now,
    updatedAt: now,
  };
}

export default function Edit({ kind, id }: { kind?: Kind; id?: string }) {
  const { items, settings } = useData();
  const existing = id ? items.find((i) => i.id === id) : undefined;
  const [it, setIt] = useState<Item>(() => (existing ? structuredClone(existing) : blank(kind ?? "wish")));
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  if (id && !existing) return <p className="empty">This item no longer exists.</p>;

  const set = <K extends keyof Item>(k: K, v: Item[K]) => setIt((x) => ({ ...x, [k]: v }));
  const num = (v: string) => (v === "" ? undefined : Math.max(0, Number(v)));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!it.title.trim()) return;
    setBusy(true);
    const next = { ...it, title: it.title.trim() };
    if (next.cover && !next.photos.includes(next.cover)) next.photos = [next.cover, ...next.photos];
    await saveItem(next, existing);
    go(`item/${next.id}`);
  }

  async function pickCover(f?: File) {
    if (!f) return;
    set("cover", await db.savePhoto(f));
  }

  return (
    <form className="edit" onSubmit={submit}>
      <header className="page-head">
        <div>
          <a href={existing ? `#/item/${existing.id}` : `#/${KIND_PATH[it.kind]}`} className="back"><Icon name="back" size={18} /> Back</a>
          <h1>{existing ? "Edit" : "New"} {KIND_LABEL[it.kind].toLowerCase()} {it.kind === "wish" ? "item" : ""}</h1>
        </div>
      </header>

      {!existing && (
        <div className="seg" role="radiogroup" aria-label="Type">
          {(["wish", "hobby", "project"] as Kind[]).map((k) => (
            <button type="button" key={k} role="radio" aria-checked={it.kind === k} className={it.kind === k ? "on" : ""} onClick={() => setIt({ ...blank(k), title: it.title, description: it.description, cover: it.cover })}>
              {k === "wish" ? "🛍️ Wish" : k === "hobby" ? "🎨 Hobby" : "💻 Project"}
            </button>
          ))}
        </div>
      )}

      <div className="edit-grid">
        <div className="card edit-cover">
          <button type="button" className="cover-pick" onClick={() => file.current?.click()}>
            <Cover item={it} className="cover-pick-img" />
            <span><Icon name="camera" size={18} /> {it.cover ? "Change cover photo" : "Add a cover photo"}</span>
          </button>
          <input ref={file} type="file" accept="image/*" hidden onChange={(e) => pickCover(e.target.files?.[0])} />
        </div>

        <div className="card fields">
          <label className="f wide">Title
            <input required value={it.title} onChange={(e) => set("title", e.target.value)} placeholder={it.kind === "wish" ? "e.g. Travel to Japan" : it.kind === "hobby" ? "e.g. Learn photography" : "e.g. Build a website"} />
          </label>
          <label className="f wide">Why it matters
            <textarea rows={3} value={it.description} onChange={(e) => set("description", e.target.value)} placeholder="What it is and why you want it" />
          </label>
          <label className="f">Category
            <select value={it.category} onChange={(e) => set("category", e.target.value)}>
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
          <label className="f">Status
            <select value={it.status} onChange={(e) => set("status", e.target.value)}>
              {STATUSES[it.kind].map((s) => <option key={s}>{s}</option>)}
            </select>
          </label>
          <label className="f">Priority
            <select value={it.priority} onChange={(e) => set("priority", e.target.value as Item["priority"])}>
              {PRIORITIES.map((p) => <option key={p}>{p}</option>)}
            </select>
          </label>
          {it.kind === "hobby" && (
            <label className="f">Skill level
              <select value={it.skillLevel ?? ""} onChange={(e) => set("skillLevel", e.target.value || undefined)}>
                <option value="">—</option>
                {["Beginner", "Intermediate", "Advanced", "Expert"].map((s) => <option key={s}>{s}</option>)}
              </select>
            </label>
          )}
          <label className="f">Start date
            <input type="date" value={it.startDate ?? ""} onChange={(e) => set("startDate", e.target.value || undefined)} />
          </label>
          <label className="f">Target date
            <input type="date" value={it.targetDate ?? ""} onChange={(e) => set("targetDate", e.target.value || undefined)} />
          </label>
          <div className="f money-in">
            <label htmlFor="budget">{it.kind === "wish" ? "Price" : "Budget"}</label>
            <span>
              <input id="budget" type="number" min="0" inputMode="decimal" value={it.budget ?? ""} onChange={(e) => set("budget", num(e.target.value))} />
              <select aria-label="Currency" value={curOf(it, settings.currency)} onChange={(e) => set("currency", e.target.value)}>
                {CURRENCIES.concat(CURRENCIES.includes(curOf(it, settings.currency)) ? [] : [curOf(it, settings.currency)]).map((c) => <option key={c}>{c}</option>)}
              </select>
            </span>
          </div>
          {it.kind === "wish" ? (
            <label className="f">Saved so far ({curOf(it, settings.currency)})
              <input type="number" min="0" inputMode="decimal" value={it.saved ?? ""} onChange={(e) => set("saved", num(e.target.value))} />
            </label>
          ) : (
            <label className="f">Spent ({curOf(it, settings.currency)})
              <input type="number" min="0" inputMode="decimal" value={it.spent ?? ""} onChange={(e) => set("spent", num(e.target.value))} />
            </label>
          )}
          {it.kind === "wish" && (
            <label className="f wide">Link
              <input type="url" value={it.link ?? ""} onChange={(e) => set("link", e.target.value || undefined)} placeholder="https://" />
            </label>
          )}
          {!it.milestones.length && it.kind !== "wish" && (
            <label className="f wide">Progress: {it.progress}%
              <input type="range" min="0" max="100" step="5" value={it.progress} onChange={(e) => set("progress", Number(e.target.value))} />
            </label>
          )}
          <label className="f wide">Next step
            <input value={it.nextStep ?? ""} onChange={(e) => set("nextStep", e.target.value || undefined)} placeholder="What will you do next?" />
          </label>
        </div>
      </div>

      <div className="form-bar">
        <a className="btn btn-ghost" href={existing ? `#/item/${existing.id}` : `#/${KIND_PATH[it.kind]}`}>Cancel</a>
        <button className="btn btn-brand" disabled={busy || !it.title.trim()}>{existing ? "Save changes" : "Add to Lifolio"}</button>
      </div>
    </form>
  );
}
