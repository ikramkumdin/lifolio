// One set of storage functions for the whole app: your account (cloud.ts) when signed in, otherwise this device (local.ts).
import * as cloud from "./cloud";
import * as local from "./local";
import type { Item, LifeEvent, Settings } from "./types";

const use = () => (cloud.active() ? cloud : local);

export function subscribe(fn: () => void) {
  const a = local.subscribe(fn), b = cloud.subscribe(fn);
  return () => { a(); b(); };
}
export const getItems = () => use().getItems();
export const putItem = (i: Item) => use().putItem(i);
export const deleteItem = (id: string) => use().deleteItem(id);
export const getEvents = () => use().getEvents();
export const logEvent = (e: Omit<LifeEvent, "id" | "at"> & { at?: string }) => use().logEvent(e);
export const savePhoto = (f: Blob) => use().savePhoto(f);
export const getPhoto = (id: string) => use().getPhoto(id);
/** remove a stored photo (only ones saved in Lifolio; example and shared pictures aren't stored there) */
export const deletePhoto = (id: string) => (id.startsWith("p_") ? use().deletePhoto(id) : Promise.resolve());
export const getSettings = () => use().getSettings();
export const putSettings = (s: Settings) => use().putSettings(s);
export const exportBackup = () => use().exportBackup();
export const importBackup = (f: File, mode: "merge" | "replace") => use().importBackup(f, mode);
export const clearAll = () => use().clearAll();
export const persist = local.persist;
/** signed in: the wishlist lives in your account's shared list, the same one MIZAN uses */
export const sharedWishes = () => cloud.active();
/** a travel wish → a trip you're planning in Hikaya (needs your account) */
export const planInHikaya = (i: Item, cur: string) => cloud.planInHikaya(i, cur);
export const HIKAYA = cloud.HIKAYA;
