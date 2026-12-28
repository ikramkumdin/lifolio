export type Kind = "wish" | "hobby" | "project";

export const KIND_LABEL: Record<Kind, string> = { wish: "Wishlist", hobby: "Hobby", project: "Project" };

export const STATUSES: Record<Kind, string[]> = {
  hobby: ["Want to Start", "Planning", "In Progress", "Completed", "On Hold", "Abandoned"],
  project: ["Want to Start", "Planning", "In Progress", "Completed", "On Hold", "Abandoned"],
  wish: ["Want", "Saving", "Purchased", "Experienced", "No Longer Want"],
};

// Statuses that mean "done" and turn an item into a memory.
export const DONE = new Set(["Completed", "Purchased", "Experienced"]);
export const ACTIVE = new Set(["In Progress", "Saving", "Planning"]);
export const DROPPED = new Set(["Abandoned", "No Longer Want"]);

export const CATEGORIES = ["Travel", "Tech", "Learning", "Creative", "Outdoors", "Health", "Reading", "Financial", "Home", "Other"];
export const PRIORITIES = ["Low", "Medium", "High"] as const;

export type Session = { id: string; date: string; minutes: number; note?: string };
export type Milestone = {
  id: string;
  text: string;
  done: boolean;
  // optional detail, for milestones you track one by one (a book, a module, a trip leg)
  progress?: number; // 0-100 while in progress
  startDate?: string;
  doneDate?: string;
  photos?: string[]; // first is its cover
  quotes?: string[];
  learned?: string;
  experience?: string;
  rating?: number; // 1-5
};
export type Repeat = "none" | "daily" | "weekly" | "monthly";
export type Reminder = {
  id: string;
  text: string;
  date: string; // first (or only) day, YYYY-MM-DD
  time?: string; // HH:MM
  repeat: Repeat;
  lastDone?: string; // the last day it was ticked off
  done?: boolean; // a one-off reminder that is finished
};
export type Note = { id: string; date: string; text: string; photo?: string };

export type Gained = {
  learned?: string;
  skills?: string;
  memories?: string;
  felt?: string;
  recommend?: "yes" | "maybe" | "no";
  again?: "yes" | "maybe" | "no";
};

export type Item = {
  id: string;
  kind: Kind;
  title: string;
  category: string;
  description: string;
  cover?: string; // photo ref
  status: string;
  priority: (typeof PRIORITIES)[number];
  progress: number; // 0-100
  startDate?: string;
  targetDate?: string;
  completedDate?: string;
  budget?: number; // estimated cost / price
  spent?: number; // actual cost
  saved?: number; // savings toward it (wishlist)
  wishId?: string; // a hobby or project: its copy on the wishlist (for the money it needs)
  fromItem?: string; // a wish: the hobby or project it was copied from
  trip?: { journalId: string; destination?: string; startDate?: string; endDate?: string }; // a travel wish: its journal in Hikaya
  currency?: string; // the currency of this item's price, budget, saved and spent (empty: your main currency)
  link?: string;
  skillLevel?: string; // hobbies
  sessions: Session[];
  milestones: Milestone[];
  notes: Note[];
  photos: string[];
  gained: Gained;
  rating?: number; // 1-5
  nextStep?: string;
  worthIt?: "yes" | "no";
  favorite?: boolean;
  reminders?: Reminder[];
  createdAt: string;
  updatedAt: string;
};

export type EventType = "created" | "status" | "completed" | "progress" | "note" | "session" | "photo" | "milestone";
export type LifeEvent = { id: string; at: string; itemId: string; type: EventType; text: string };

export type Settings = {
  name: string;
  theme: "sage" | "lavender";
  banner?: string; // photo ref
  bannerV?: number; // 2 = hourglass welcome banner introduced
  currency: string;
  seeded?: boolean;
};

export const uid = (p = "") => p + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
// local calendar day (not UTC), YYYY-MM-DD
export const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const today = () => ymd(new Date());

export const CURRENCIES = ["ETB", "USD", "EUR", "GBP", "SAR", "AED", "KES"];
