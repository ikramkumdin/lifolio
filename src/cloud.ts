// Your Lifolio in your Google account (Firestore): users/{uid}/lifolio_items, lifolio_events, lifolio_photos, lifolio_meta/settings.
// Writes land in the offline cache at once and sync when there's internet.
import { collection, deleteDoc, doc, getDoc, getDocs, onSnapshot, setDoc, writeBatch, type Unsubscribe } from "firebase/firestore";
import { fs } from "./firebase";
import * as local from "./local";
import type { Item, LifeEvent, Settings } from "./types";
import { uid as newId } from "./types";

const DEFAULT_SETTINGS: Settings = { name: "", theme: "sage", currency: "ETB" };

let me: string | null = null;
let offs: Unsubscribe[] = [];
const items = new Map<string, Item>();
const events = new Map<string, LifeEvent>();
let settings: Settings | undefined;
let loaded = { items: false, events: false, settings: false, settingsFromServer: false };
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
export const isReady = () => loaded.items && loaded.events && loaded.settings;
/** true once the server (not just the cache on this phone) has answered whether settings exist */
export const settingsChecked = () => loaded.settingsFromServer;
export const hasCloudSettings = () => !!settings;

export function start(uid: string) {
  stop();
  me = uid;
  offs = [
    onSnapshot(col("lifolio_items"), (s) => { items.clear(); s.forEach((d) => items.set(d.id, d.data() as Item)); loaded.items = true; changed(); }, report),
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
  loaded = { items: false, events: false, settings: false, settingsFromServer: false };
  syncError = undefined;
}

/* ── same functions as local.ts ── */
export const getItems = async () => [...items.values()];
export async function putItem(item: Item) {
  item.updatedAt = new Date().toISOString();
  items.set(item.id, item); changed();
  setDoc(ref("lifolio_items", item.id), item).catch(report);
}
export async function deleteItem(id: string) {
  items.delete(id);
  deleteDoc(ref("lifolio_items", id)).catch(report);
  for (const e of [...events.values()].filter((e) => e.itemId === id)) { events.delete(e.id); deleteDoc(ref("lifolio_events", e.id)).catch(report); }
  changed();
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
  const ids = [...items.keys()].map((id) => ["lifolio_items", id]).concat([...events.keys()].map((id) => ["lifolio_events", id]));
  const ps = await getDocs(col("lifolio_photos"));
  ps.forEach((d) => ids.push(["lifolio_photos", d.id]));
  for (let i = 0; i < ids.length; i += 400) {
    const b = writeBatch(fs!);
    for (const [n, id] of ids.slice(i, i + 400)) b.delete(ref(n, id));
    b.commit().catch(report);
  }
  items.clear(); events.clear(); photoCache.clear();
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
