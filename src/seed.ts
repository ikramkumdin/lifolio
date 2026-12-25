// Example items so the app isn't empty on first open. They can be removed in Settings.
import type { Item, LifeEvent } from "./types";
import { uid } from "./types";

const D = (s: string) => s; // dates as YYYY-MM-DD
const at = (d: string, h = 10) => `${d}T${String(h).padStart(2, "0")}:00:00.000Z`;
const m = (text: string, done = false) => ({ id: uid("m_"), text, done });
const s = (date: string, minutes: number, note?: string) => ({ id: uid("s_"), date, minutes, note });
const n = (date: string, text: string, photo?: string) => ({ id: uid("n_"), date, text, photo });

function nextSat() {
  const d = new Date();
  d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function item(p: Partial<Item> & Pick<Item, "kind" | "title" | "status">): Item {
  const now = new Date().toISOString();
  return {
    id: uid("i_"),
    category: "Other",
    description: "",
    priority: "Medium",
    progress: 0,
    sessions: [],
    milestones: [],
    notes: [],
    photos: [],
    gained: {},
    createdAt: now,
    updatedAt: now,
    ...p,
  };
}

export function demoData(): { items: Item[]; events: LifeEvent[] } {
  const danakil = item({
    kind: "wish",
    title: "Visit the Danakil Depression",
    category: "Travel",
    status: "Experienced",
    priority: "High",
    progress: 100,
    description: "The hottest place on Earth: salt flats, the coloured pools of Dallol and the lava lake of Erta Ale.",
    cover: "/demo/dallol.jpg",
    photos: ["/demo/dallol.jpg", "/demo/dallol-2.jpg", "/demo/salt.jpg", "/demo/lava.jpg"],
    startDate: D("2026-02-13"),
    targetDate: D("2026-02-15"),
    completedDate: D("2026-02-15"),
    budget: 25000,
    spent: 23500,
    rating: 5,
    worthIt: "yes",
    gained: {
      learned: "More about the Afar region, its people and how salt is still mined by hand.",
      skills: "Shooting sunsets and harsh midday light.",
      memories: "Standing among the yellow and green pools of Dallol. Sunset on the salt flats from the jeep roof.",
      felt: "Small, amazed and very lucky.",
      recommend: "yes",
      again: "yes",
    },
    notes: [n("2026-02-14", "Sunrise breakfast on the salt, then Dallol. Nothing on Earth looks like this.", "/demo/salt.jpg")],
    nextStep: "Print the photos in my Ethiopia 2026 book.",
  });

  const photo = item({
    kind: "hobby",
    title: "Learn photography",
    category: "Creative",
    status: "In Progress",
    priority: "High",
    progress: 60,
    description: "Capture beautiful moments and tell better stories with my iPhone, then a real camera.",
    cover: "/demo/flowers.jpg",
    photos: ["/demo/flowers.jpg", "/demo/kilole-2.jpg", "/demo/wenchi.jpg"],
    startDate: D("2026-10-10"),
    targetDate: D("2026-12-31"),
    skillLevel: "Beginner",
    sessions: [
      s("2026-12-20", 60, "Golden hour at Langano"),
      s("2026-12-13", 90, "Sunrise, Hambericho"),
      s("2026-12-12", 45),
      s("2026-12-05", 60, "Practised the rule of thirds"),
      s("2026-11-15", 40),
      s("2026-11-08", 75, "Mount Mogle landscapes"),
      s("2026-10-18", 50, "Lake Kilole"),
    ],
    milestones: [m("Learn the exposure triangle", true), m("Shoot one sunrise and one sunset", true), m("Edit 20 photos in Lightroom", true), m("Make a printed book", false), m("Buy a real camera", false)],
    nextStep: "Practise portraits of friends.",
    reminders: [{ id: uid("r_"), text: "Golden hour photo walk", date: nextSat(), time: "17:30", repeat: "weekly" }],
  });

  const macbook = item({
    kind: "wish",
    title: "MacBook Air M4",
    category: "Tech",
    status: "Saving",
    priority: "High",
    progress: 45,
    description: "For coding my side projects and editing photos.",
    budget: 160000,
    saved: 72000,
    link: "https://www.apple.com/macbook-air/",
  });

  const camera = item({
    kind: "wish",
    title: "Mirrorless camera",
    category: "Creative",
    status: "Want",
    priority: "Medium",
    progress: 10,
    description: "Something light for trips. Maybe a Sony a6400.",
    budget: 90000,
    saved: 9000,
  });

  const japan = item({
    kind: "wish",
    title: "Travel to Japan",
    category: "Travel",
    status: "Want",
    priority: "Medium",
    description: "Cherry blossom season in Kyoto, and Mount Fuji.",
    budget: 300000,
    saved: 30000,
    progress: 10,
  });

  const books = item({
    kind: "project",
    title: "Read 12 books this year",
    category: "Reading",
    status: "In Progress",
    priority: "Medium",
    progress: 75,
    description: "One book a month.",
    startDate: D("2026-01-01"),
    targetDate: D("2026-12-31"),
    milestones: Array.from({ length: 12 }, (_, i) => m(`Book ${i + 1}`, i < 9)),
  });

  const lifolio = item({
    kind: "project",
    title: "Build Lifolio",
    category: "Tech",
    status: "In Progress",
    priority: "High",
    progress: 40,
    description: "A home for my wishes, hobbies, projects and memories.",
    startDate: D("2026-12-24"),
    milestones: [m("Name and look", true), m("Wishlist, hobbies and projects", true), m("What I gained", true), m("Reminders", false), m("Year in review", false)],
  });

  const book2026 = item({
    kind: "project",
    title: "Print my Ethiopia 2026 book",
    category: "Creative",
    status: "Planning",
    priority: "Medium",
    progress: 70,
    description: "Nine journeys across Ethiopia, made in Hikaya.",
    cover: "/demo/ajora.jpg",
    milestones: [m("Collect the photos", true), m("Write the stories", true), m("Design the pages", true), m("Find a print shop", false)],
  });

  const detection = item({
    kind: "hobby",
    title: "Detection engineering",
    category: "Learning",
    status: "In Progress",
    priority: "High",
    progress: 30,
    description: "Write and test detection rules, step by step.",
    startDate: D("2026-12-15"),
    skillLevel: "Beginner",
    sessions: [s("2026-12-22", 60), s("2026-12-19", 45), s("2026-12-16", 30)],
  });

  const mogle = item({
    kind: "hobby",
    title: "Hiking",
    category: "Outdoors",
    status: "In Progress",
    priority: "Medium",
    progress: 50,
    description: "One new trail every month around Addis.",
    cover: "/demo/mogle.jpg",
    photos: ["/demo/mogle.jpg", "/demo/mogle-2.jpg", "/demo/kilole.jpg"],
    skillLevel: "Intermediate",
    sessions: [s("2026-11-08", 240, "Mount Mogle"), s("2026-10-18", 120, "Around Lake Kilole"), s("2026-09-20", 300, "Welko Germama")],
  });

  const wenchi = item({
    kind: "wish",
    title: "Boat ride on Lake Wenchi",
    category: "Travel",
    status: "Experienced",
    priority: "Low",
    progress: 100,
    cover: "/demo/wenchi.jpg",
    photos: ["/demo/wenchi.jpg", "/demo/wenchi-2.jpg"],
    completedDate: D("2026-07-05"),
    rating: 4,
    worthIt: "yes",
    gained: { memories: "My first horse ride, and the quiet of the crater lake.", felt: "Calm.", recommend: "yes", again: "maybe" },
  });

  const langano = item({
    kind: "project",
    title: "Weekend at Langano",
    category: "Travel",
    status: "Completed",
    priority: "Low",
    progress: 100,
    cover: "/demo/langano.jpg",
    photos: ["/demo/langano.jpg"],
    completedDate: D("2026-12-05"),
    rating: 5,
    gained: { memories: "Watching the sun go down over the water.", felt: "Rested.", recommend: "yes", again: "yes" },
  });

  const items = [danakil, photo, macbook, camera, japan, books, lifolio, book2026, detection, mogle, wenchi, langano];
  const ev = (d: string, it: Item, type: LifeEvent["type"], text: string, h = 10): LifeEvent => ({ id: uid("e_"), at: at(d, h), itemId: it.id, type, text });
  const events: LifeEvent[] = [
    ev("2026-02-15", danakil, "completed", "Experienced: Visit the Danakil Depression"),
    ev("2026-07-05", wenchi, "completed", "Experienced: Boat ride on Lake Wenchi"),
    ev("2026-10-10", photo, "created", "Started: Learn photography"),
    ev("2026-11-08", mogle, "session", "Hiked Mount Mogle (4 h)"),
    ev("2026-12-05", langano, "completed", "Completed: Weekend at Langano"),
    ev("2026-12-15", detection, "created", "Started: Detection engineering"),
    ev("2026-12-20", photo, "session", "Practised photography (1 h)"),
    ev("2026-12-21", macbook, "progress", "Saved more for the MacBook Air M4"),
    ev("2026-12-22", books, "milestone", "Finished book 9 of 12"),
    ev("2026-12-24", lifolio, "created", "Started: Build Lifolio", 9),
  ];
  return { items, events };
}
