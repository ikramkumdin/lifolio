// This device's own storage (IndexedDB): items, photos (as blobs), the activity log and settings.
// Used when you're not signed in, and kept as a backup copy after your data moves to your account.
import type { Item, LifeEvent, Settings } from "./types";
import { uid } from "./types";

const DB_NAME = "lifolio";
const VERSION = 1;

let dbp: Promise<IDBDatabase> | null = null;
function open(): Promise<IDBDatabase> {
  if (dbp) return dbp;
  dbp = new Promise((resolve, reject) => {
    const r = indexedDB.open(DB_NAME, VERSION);
    r.onupgradeneeded = () => {
      const db = r.result;
      for (const s of ["items", "photos", "events", "meta"]) if (!db.objectStoreNames.contains(s)) db.createObjectStore(s);
    };
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
  return dbp;
}

function req<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((res, rej) => {
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

async function store(name: string, mode: IDBTransactionMode = "readonly") {
  const db = await open();
  return db.transaction(name, mode).objectStore(name);
}

async function all<T>(name: string): Promise<T[]> {
  return req((await store(name)).getAll()) as Promise<T[]>;
}

// ── change notifications so every screen stays in sync ──
const listeners = new Set<() => void>();
export function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
function changed() {
  listeners.forEach((f) => f());
}

// ── items ──
export const getItems = () => all<Item>("items");
export async function putItem(item: Item) {
  item.updatedAt = new Date().toISOString();
  await req((await store("items", "readwrite")).put(item, item.id));
  changed();
}
export async function deleteItem(id: string) {
  await req((await store("items", "readwrite")).delete(id));
  const events = await getEvents();
  const s = await store("events", "readwrite");
  await Promise.all(events.filter((e) => e.itemId === id).map((e) => req(s.delete(e.id))));
  changed();
}

// ── activity ──
export const getEvents = () => all<LifeEvent>("events");
export async function logEvent(e: Omit<LifeEvent, "id" | "at"> & { at?: string }) {
  const ev: LifeEvent = { id: uid("e_"), at: e.at ?? new Date().toISOString(), ...e };
  await req((await store("events", "readwrite")).put(ev, ev.id));
  changed();
}

// ── photos: "p_…" refs are blobs here, "/demo/…" refs are bundled files ──
export async function savePhoto(file: Blob): Promise<string> {
  const small = await downscale(file, 1600, 0.84);
  const id = uid("p_");
  await req((await store("photos", "readwrite")).put(small, id));
  return id;
}
export async function deletePhoto(id: string) {
  await req((await store("photos", "readwrite")).delete(id));
}
export async function getPhoto(id: string): Promise<Blob | undefined> {
  return req((await store("photos")).get(id)) as Promise<Blob | undefined>;
}
export async function allPhotos(): Promise<[string, Blob][]> {
  const s = await store("photos");
  const keys = (await req(s.getAllKeys())) as string[];
  const vals = (await req(s.getAll())) as Blob[];
  return keys.map((k, i) => [k, vals[i]]);
}

export async function downscale(file: Blob, max: number, q: number): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k);
    c.height = Math.round(bmp.height * k);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise((res) => c.toBlob((b) => res(b ?? file), "image/jpeg", q));
  } catch {
    return file;
  }
}

// ── small notes about this device (e.g. which account its data was copied to) ──
export async function getMeta<T>(key: string): Promise<T | undefined> {
  return req((await store("meta")).get(key)) as Promise<T | undefined>;
}
export async function putMeta(key: string, v: unknown) {
  await req((await store("meta", "readwrite")).put(v, key));
}
export async function hasSettings() {
  return !!(await req((await store("meta")).get("settings")));
}

// ── settings ──
const DEFAULT_SETTINGS: Settings = { name: "", theme: "sage", currency: "ETB" };
export async function getSettings(): Promise<Settings> {
  const v = (await req((await store("meta")).get("settings"))) as Settings | undefined;
  return { ...DEFAULT_SETTINGS, ...(v ?? {}) };
}
export async function putSettings(s: Settings) {
  await req((await store("meta", "readwrite")).put(s, "settings"));
  changed();
}

// ── ask the browser to keep this data (not evict it when space is low) ──
export async function persist() {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist();
  } catch {
    /* not supported */
  }
}

// ── backup: one JSON file with photos inside ──
export const toDataUrl = (b: Blob) =>
  new Promise<string>((res) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result));
    r.readAsDataURL(b);
  });

export async function exportBackup(): Promise<Blob> {
  const [items, events, settings, photos] = await Promise.all([getItems(), getEvents(), getSettings(), allPhotos()]);
  const pics: Record<string, string> = {};
  for (const [k, b] of photos) pics[k] = await toDataUrl(b);
  const data = { app: "lifolio", version: 1, exportedAt: new Date().toISOString(), items, events, settings, photos: pics };
  return new Blob([JSON.stringify(data)], { type: "application/json" });
}

export async function importBackup(file: File, mode: "merge" | "replace") {
  const data = JSON.parse(await file.text());
  if (data?.app !== "lifolio") throw new Error("This file isn't a Lifolio backup.");
  if (mode === "replace") await clearAll(false);
  const ps = await store("photos", "readwrite");
  for (const [k, url] of Object.entries<string>(data.photos ?? {})) {
    const blob = await (await fetch(url)).blob();
    await req(ps.put(blob, k));
  }
  const is = await store("items", "readwrite");
  for (const it of data.items ?? []) await req(is.put(it, it.id));
  const es = await store("events", "readwrite");
  for (const e of data.events ?? []) await req(es.put(e, e.id));
  if (data.settings && mode === "replace") await putSettings(data.settings);
  changed();
}

export async function clearAll(notify = true) {
  const db = await open();
  const t = db.transaction(["items", "photos", "events", "meta"], "readwrite");
  for (const s of ["items", "photos", "events", "meta"]) t.objectStore(s).clear();
  await new Promise<void>((res, rej) => {
    t.oncomplete = () => res();
    t.onerror = () => rej(t.error);
  });
  if (notify) changed();
}
