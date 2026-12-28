// Your Lifolio in your Google account (Firestore): users/{uid}/lifolio_items, lifolio_events, lifolio_photos, lifolio_meta/settings.
// Writes land in the offline cache at once and sync when there's internet.
import { collection, deleteDoc, doc, getDoc, getDocs, onSnapshot, setDoc, writeBatch, type Unsubscribe } from "firebase/firestore";
import { fs } from "./firebase";
import * as local from "./local";
import type { Item, LifeEvent, Settings } from "./types";
import { fromShared, toShared, type SharedWish } from "./shared";
import { uid as newId } from "./types";

const DEFAULT_SETTINGS: Settings = { name: "", theme: "sage", currency: "ETB" };

let me: string | null = null;
let offs: Unsubscribe[] = [];
const items = new Map<string, Item>(); // hobbies and projects (lifolio_items)
const wishes = new Map<string, SharedWish>(); // the wishlist shared with MIZAN (wishes)
const moving = new Set<string>();
const events = new Map<string, LifeEvent>();
let settings: Settings | undefined;
let loaded = { items: false, wishes: false, events: false, settings: false, settingsFromServer: false };
const photoCache = new Map<string, Blob>();

const listeners = new Set<() => void>();
export const subscribe = (fn: () => void) => { listeners.add(fn); return () => listeners.delete(fn); };
const changed = () => listeners.forEach((f) => f());

// sync problems are shown in the app
export let syncError: string | undefined;
const report = (e: unknown) => { syncError = (e as { code?: string }).code ?? String(e); changed(); };

const col = (name: string) => collection(fs!, "users", me!, name);
const ref = (name: string, id: string) => doc(fs!, "users", me!, name, id);

export const active = () => !!me;
export const isReady = () => loaded.items && loaded.wishes && loaded.events && loaded.settings;
/** true once the server (not just the cache on this phone) has answered whether settings exist */
export const settingsChecked = () => loaded.settingsFromServer;
export const hasCloudSettings = () => !!settings;

export function start(uid: string) {
  stop();
  me = uid;
  offs = [
    onSnapshot(col("lifolio_items"), (s) => { items.clear(); s.forEach((d) => items.set(d.id, d.data() as Item)); loaded.items = true; changed(); moveWishes(); }, report),
    onSnapshot(col("wishes"), (s) => { wishes.clear(); s.forEach((d) => wishes.set(d.id, { ...(d.data() as SharedWish), id: d.id })); loaded.wishes = true; changed(); moveWishes(); }, report),
    onSnapshot(col("lifolio_events"), (s) => { events.clear(); s.forEach((d) => events.set(d.id, d.data() as LifeEvent)); loaded.events = true; changed(); }, report),
    onSnapshot(ref("lifolio_meta", "settings"), { includeMetadataChanges: true }, (s) => {
      settings = s.exists() ? (s.data() as Settings) : undefined;
      loaded.settings = true;
      if (!s.metadata.fromCache) loaded.settingsFromServer = true;
      changed();
    }, report),
  ];
}
export function stop() {
  offs.forEach((o) => o());
  offs = [];
  me = null;
  items.clear(); events.clear(); settings = undefined; photoCache.clear();
  loaded = { items: false, wishes: false, events: false, settings: false, settingsFromServer: false };
  wishes.clear(); moving.clear();
  syncError = undefined;
}

/* ── same functions as local.ts ── */
export const getItems = async () => [...[...items.values()].filter((i) => i.kind !== "wish"), ...[...wishes.values()].map(fromShared)];
const mainCurrency = () => settings?.currency ?? DEFAULT_SETTINGS.currency;
export async function putItem(item: Item) {
  item.updatedAt = new Date().toISOString();
  if (item.kind === "wish") {
    const w = await toShared(item, wishes.get(item.id), mainCurrency(), getPhoto);
    wishes.set(w.id, w);
    setDoc(ref("wishes", w.id), w).catch(report);
    if (items.delete(item.id)) deleteDoc(ref("lifolio_items", item.id)).catch(report);
  } else {
    items.set(item.id, item);
    setDoc(ref("lifolio_items", item.id), item).catch(report);
    if (wishes.delete(item.id)) deleteDoc(ref("wishes", item.id)).catch(report);
  }
  changed();
}
export async function deleteItem(id: string) {
  if (wishes.delete(id)) deleteDoc(ref("wishes", id)).catch(report);
  if (items.delete(id)) deleteDoc(ref("lifolio_items", id)).catch(report);
  for (const e of [...events.values()].filter((e) => e.itemId === id)) { events.delete(e.id); deleteDoc(ref("lifolio_events", e.id)).catch(report); }
  changed();
}

/** Wishes saved the old way (or copied from this phone, or from a backup) move into the shared list.
 *  One with the same name already there (added in MIZAN) is merged into it instead of listed twice. */
async function moveWishes() {
  if (!loaded.items || !loaded.wishes || !me) return;
  const todo = [...items.values()].filter((i) => i.kind === "wish" && !moving.has(i.id));
  for (const it of todo) {
    moving.add(it.id);
    const twin = wishes.has(it.id) ? wishes.get(it.id) : [...wishes.values()].find((w) => !w.lf && w.name.trim().toLowerCase() === it.title.trim().toLowerCase());
    const id = twin?.id ?? it.id;
    const merged: Item = twin ? { ...it, id, budget: it.budget ?? (twin.price || undefined), link: it.link || twin.link, description: it.description || twin.note || "", cover: it.cover ?? twin.image } : it;
    const w = await toShared(merged, twin, mainCurrency(), getPhoto);
    wishes.set(id, w);
    items.delete(it.id);
    const b = writeBatch(fs!);
    b.set(ref("wishes", id), w);
    b.delete(ref("lifolio_items", it.id));
    if (id !== it.id) for (const e of [...events.values()].filter((e) => e.itemId === it.id)) { const ne = { ...e, itemId: id }; events.set(e.id, ne); b.set(ref("lifolio_events", e.id), ne); }
    b.commit().catch(report);
  }
  if (todo.length) changed();
}
export const getEvents = async () => [...events.values()];
export async function logEvent(e: Omit<LifeEvent, "id" | "at"> & { at?: string }) {
  const ev: LifeEvent = { id: newId("e_"), at: e.at ?? new Date().toISOString(), ...e };
  events.set(ev.id, ev); changed();
  setDoc(ref("lifolio_events", ev.id), ev).catch(report);
}
export async function getSettings(): Promise<Settings> { return { ...DEFAULT_SETTINGS, ...(settings ?? {}) }; }
export async function putSettings(s: Settings) {
  settings = s; changed();
  setDoc(ref("lifolio_meta", "settings"), s).catch(report);
}

/* ── photos: stored as a small JPEG inside a Firestore document (each must stay under 1 MB) ── */
const LIMIT = 900_000;
async function fitPhoto(b: Blob): Promise<string> {
  let url = await local.toDataUrl(b);
  for (const [max, q] of [[1600, 0.84], [1280, 0.8], [1024, 0.74], [800, 0.7], [640, 0.65]] as const) {
    if (url.length <= LIMIT && max === 1600 && b.type === "image/jpeg") return url;
    url = await local.toDataUrl(await local.downscale(b, max, q));
    if (url.length <= LIMIT) return url;
  }
  return url;
}
const toBlob = async (dataUrl: string) => (await fetch(dataUrl)).blob();

export async function savePhoto(file: Blob): Promise<string> {
  const id = newId("p_");
  const data = await fitPhoto(file);
  photoCache.set(id, await toBlob(data));
  setDoc(ref("lifolio_photos", id), { data, at: new Date().toISOString() }).catch(report);
  return id;
}
export async function deletePhoto(id: string) {
  photoCache.delete(id);
  deleteDoc(ref("lifolio_photos", id)).catch(report);
}
export async function getPhoto(id: string): Promise<Blob | undefined> {
  const hit = photoCache.get(id);
  if (hit) return hit;
  try {
    const s = await getDoc(ref("lifolio_photos", id));
    const data = s.get("data") as string | undefined;
    if (data) { const b = await toBlob(data); photoCache.set(id, b); return b; }
  } catch { /* offline and not cached yet */ }
  return local.getPhoto(id); // fall back to the copy on this phone
}

/* ── backup ── */
export async function exportBackup(): Promise<Blob> {
  const snap = await getDocs(col("lifolio_photos"));
  const photos: Record<string, string> = {};
  snap.forEach((d) => { photos[d.id] = d.get("data"); });
  const data = { app: "lifolio", version: 1, exportedAt: new Date().toISOString(), items: [...items.values()], events: [...events.values()], settings: await getSettings(), photos };
  return new Blob([JSON.stringify(data)], { type: "application/json" });
}
async function commitAll(ops: { name: string; id: string; data: object }[], onStep?: (n: number) => void) {
  for (let i = 0; i < ops.length; i += 300) {
    const b = writeBatch(fs!);
    for (const o of ops.slice(i, i + 300)) b.set(ref(o.name, o.id), o.data);
    await b.commit();
    onStep?.(Math.min(ops.length, i + 300));
  }
}
export async function importBackup(file: File, mode: "merge" | "replace") {
  const data = JSON.parse(await file.text());
  if (data?.app !== "lifolio") throw new Error("This file isn't a Lifolio backup.");
  if (mode === "replace") await clearAll(false);
  for (const [k, url] of Object.entries<string>(data.photos ?? {})) {
    const d = url.length <= LIMIT ? url : await fitPhoto(await toBlob(url));
    setDoc(ref("lifolio_photos", k), { data: d, at: new Date().toISOString() }).catch(report);
  }
  const ops = [
    ...(data.items ?? []).map((it: Item) => ({ name: "lifolio_items", id: it.id, data: it })),
    ...(data.events ?? []).map((e: LifeEvent) => ({ name: "lifolio_events", id: e.id, data: e })),
  ];
  commitAll(ops).catch(report);
  if (data.settings && mode === "replace") putSettings(data.settings);
}
export async function clearAll(notify = true) {
  // the wishlist is shared with MIZAN, so it stays (and so do the stories, photos and history of each wish)
  const keep = new Set(wishes.keys());
  const ids = [...items.keys()].map((id) => ["lifolio_items", id]).concat([...events.values()].filter((e) => !keep.has(e.itemId)).map((e) => ["lifolio_events", e.id]));
  const used = new Set<string>();
  for (const w of wishes.values()) { const it = fromShared(w); [it.cover, ...it.photos, ...it.notes.map((n) => n.photo), ...it.milestones.flatMap((m) => m.photos ?? [])].forEach((p) => p && used.add(p)); }
  const ps = await getDocs(col("lifolio_photos"));
  ps.forEach((d) => { if (!used.has(d.id)) ids.push(["lifolio_photos", d.id]); });
  for (let i = 0; i < ids.length; i += 400) {
    const b = writeBatch(fs!);
    for (const [n, id] of ids.slice(i, i + 400)) b.delete(ref(n, id));
    b.commit().catch(report);
  }
  items.clear();
  for (const e of [...events.values()]) if (!keep.has(e.itemId)) events.delete(e.id);
  if (notify) changed();
}

/* ── moving what's on this phone into your account ── */
export type LocalSummary = { items: number; events: number; photos: number };
export async function localSummary(): Promise<LocalSummary | null> {
  if (!me || (await local.getMeta(`copied:${me}`))) return null;
  const [it, ev, ph] = await Promise.all([local.getItems(), local.getEvents(), local.allPhotos()]);
  if (!it.length && !ph.length) return null;
  return { items: it.length, events: ev.length, photos: ph.length };
}

/** Copy everything on this phone into the account. Waits until the server has it. The phone keeps its copy. */
export async function copyLocalToCloud(progress: (done: number, total: number, what: string) => void) {
  const uid = me!;
  const [li, le, lp, ls] = await Promise.all([local.getItems(), local.getEvents(), local.allPhotos(), local.getSettings()]);
  const total = lp.length + li.length + le.length + 1;
  let done = 0;
  for (const [id, blob] of lp) {
    progress(done, total, "photos");
    const data = await fitPhoto(blob);
    await setDoc(ref("lifolio_photos", id), { data, at: new Date().toISOString() });
    photoCache.set(id, blob);
    done++;
  }
  progress(done, total, "items");
  // if an item is already in the account and was changed there more recently, keep that one
  const newer = (it: Item) => { const c = items.get(it.id); return !c || (c.updatedAt ?? "") <= (it.updatedAt ?? ""); };
  const ops = [
    ...li.filter(newer).map((it) => ({ name: "lifolio_items", id: it.id, data: it })),
    ...le.filter((e) => !events.has(e.id)).map((e) => ({ name: "lifolio_events", id: e.id, data: e })),
  ];
  await commitAll(ops, (n) => progress(done + n, total, "items"));
  done += li.length + le.length;
  if (!settings?.seeded) await setDoc(ref("lifolio_meta", "settings"), { ...ls, seeded: true });
  progress(total, total, "done");
  await local.putMeta(`copied:${uid}`, new Date().toISOString());
}
/** Start this account without the phone's data (it stays on the phone). */
export async function startFresh(seed: () => Promise<void>) {
  await local.putMeta(`declined:${me}`, new Date().toISOString());
  await seed();
}
export const declined = async () => !!me && !!(await local.getMeta(`declined:${me}`));

/* ── Hikaya (travel journal app, same account): turn a travel wish into a trip you're planning there ── */
export const HIKAYA = "https://hikaya-sandy.vercel.app";
export async function planInHikaya(item: Item, mainCurrency: string): Promise<{ journalId: string }> {
  if (!me) throw new Error("Sign in first");
  const journalId = `j_lf_${item.id}`;
  const now = new Date().toISOString();
  let coverPhoto: { id: string; ref: string; width: number; height: number } | undefined;
  if (item.cover) {
    try {
      const blob = item.cover.startsWith("p_") ? await getPhoto(item.cover) : await (await fetch(item.cover)).blob();
      if (blob) {
        const bmp = await createImageBitmap(blob);
        const data = await fitPhoto(blob);
        const pref = `p_lf_${item.id}`;
        await setDoc(ref("hikaya_photos", pref), { data, at: now });
        coverPhoto = { id: `ph_${item.id}`, ref: pref, width: bmp.width, height: bmp.height };
        bmp.close();
      }
    } catch { /* no cover: Hikaya uses the first photo you add */ }
  }
  const place = item.title.replace(/^trip:\s*/i, "");
  const journal = {
    id: journalId,
    title: place,
    subtitle: item.description?.slice(0, 120) || undefined,
    destination: place,
    startDate: item.targetDate,
    coverPhoto,
    templateId: "editorial",
    entries: [],
    plan: { budget: item.budget, currency: item.currency ?? mainCurrency, wishId: item.id },
    createdAt: now,
    updatedAt: now,
  };
  await setDoc(ref("hikaya_journals", journalId), JSON.parse(JSON.stringify(journal)));
  return { journalId };
}
