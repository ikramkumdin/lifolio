// The wishlist shared with MIZAN: users/{uid}/wishes. Both apps read and write the same documents.
// MIZAN's fields are the shared ones; Lifolio keeps its extra detail (photos, notes, milestones, what you gained) under `lf`.
import type { Item } from "./types";
import { DONE, today } from "./types";
import * as local from "./local";

export type SharedWish = {
  id: string;
  name: string;
  price: number;
  currency: string;
  priority: "low" | "medium" | "high";
  link?: string;
  image?: string; // small JPEG data URL (MIZAN shows this)
  note?: string;
  goalId?: string; // MIZAN savings goal
  status: "want" | "bought" | "completed" | "dropped";
  boughtOn?: string;
  createdAt: string;
  updatedAt?: string;
  trip?: { journalId: string; destination?: string; startDate?: string; endDate?: string }; // a trip planned in Hikaya
  lf?: Item & { imgSig?: string };
};

const TO: Record<string, SharedWish["status"]> = { Want: "want", Saving: "want", Purchased: "bought", Experienced: "completed", "No Longer Want": "dropped" };
const FROM = (s: SharedWish["status"], goal?: string) => (s === "bought" ? "Purchased" : s === "completed" ? "Experienced" : s === "dropped" ? "No Longer Want" : goal ? "Saving" : "Want");
export const toStatus = (st: string) => TO[st] ?? "want";
const sig = (img?: string) => (img ? `${img.length}:${img.slice(-24)}` : "");
const cap = (p?: string) => ((p ?? "medium")[0].toUpperCase() + (p ?? "medium").slice(1)) as Item["priority"];

/** A shared wish as a Lifolio item. Changes made in MIZAN (name, price, status, photo…) win over Lifolio's older copy. */
export function fromShared(s: SharedWish): Item {
  const lf = s.lf;
  const base: Item = lf
    ? { ...lf }
    : { id: s.id, kind: "wish", title: s.name, category: s.trip ? "Travel" : "Other", description: "", status: "Want", priority: "Medium", progress: 0, sessions: [], milestones: [], notes: [], photos: [], gained: {}, createdAt: s.createdAt, updatedAt: s.updatedAt ?? s.createdAt, targetDate: s.trip?.startDate };
  delete (base as { imgSig?: string }).imgSig;
  const status = lf && toStatus(lf.status) === s.status ? lf.status : FROM(s.status, s.goalId);
  const cover = !lf || sig(s.image) !== lf.imgSig ? s.image : lf.cover ?? s.image;
  const done = DONE.has(status);
  return {
    ...base,
    id: s.id,
    kind: "wish",
    title: s.name,
    budget: s.price || undefined,
    currency: s.currency,
    link: s.link,
    description: s.note ?? "",
    priority: cap(s.priority),
    status,
    cover,
    trip: s.trip,
    completedDate: done ? s.boughtOn ?? base.completedDate : base.completedDate,
    updatedAt: [s.updatedAt, base.updatedAt].filter(Boolean).sort().pop() ?? s.createdAt,
  };
}

/** A Lifolio wish as the shared document, keeping what only MIZAN knows (its savings goal). */
export async function toShared(item: Item, prev: SharedWish | undefined, mainCurrency: string, photo: (ref: string) => Promise<Blob | undefined>): Promise<SharedWish> {
  let image = prev?.image;
  const before = prev ? fromShared(prev).cover : undefined;
  if (item.cover !== before) image = !item.cover ? undefined : item.cover.startsWith("data:") ? item.cover : await smallImage(item.cover, photo);
  const status = toStatus(item.status);
  const done = status === "bought" || status === "completed";
  const lf: Item & { imgSig?: string } = { ...item, imgSig: sig(image) };
  delete lf.trip; // kept once, at the top
  if (lf.cover?.startsWith("data:")) delete lf.cover; // it's the shared image already: don't store it twice
  return clean({
    id: item.id,
    name: item.title.trim() || "Untitled wish",
    price: item.budget ?? 0,
    currency: item.currency ?? prev?.currency ?? mainCurrency,
    priority: (item.priority ?? "Medium").toLowerCase() as SharedWish["priority"],
    link: item.link?.trim() || undefined,
    image,
    note: item.description?.trim() || undefined,
    goalId: prev?.goalId,
    trip: item.trip ?? prev?.trip,
    status,
    boughtOn: done ? item.completedDate ?? prev?.boughtOn ?? today() : undefined,
    createdAt: prev?.createdAt ?? item.createdAt,
    updatedAt: item.updatedAt,
    lf,
  });
}

// MIZAN shows a small picture: keep it well under Firestore's 1 MB per document
async function smallImage(ref: string, photo: (ref: string) => Promise<Blob | undefined>): Promise<string | undefined> {
  try {
    const blob = ref.startsWith("p_") ? await photo(ref) : await (await fetch(ref)).blob();
    if (!blob) return undefined;
    let url = await local.toDataUrl(await local.downscale(blob, 900, 0.8));
    if (url.length > 350_000) url = await local.toDataUrl(await local.downscale(blob, 640, 0.7));
    return url.length > 350_000 ? undefined : url;
  } catch {
    return undefined;
  }
}

function clean<T extends object>(o: T): T {
  return JSON.parse(JSON.stringify(o)) as T; // no undefined fields
}
