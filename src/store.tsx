import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import * as db from "./db";
import { demoData } from "./seed";
import type { Item, LifeEvent, Settings } from "./types";

type Data = { items: Item[]; events: LifeEvent[]; settings: Settings; ready: boolean };
const Ctx = createContext<Data>({ items: [], events: [], settings: { name: "", theme: "sage", currency: "ETB" }, ready: false });

export const WELCOME = "/demo/welcome.jpg";

async function seedOnce(s: Settings) {
  if (s.seeded) {
    // one-time switch from the old default banner to the hourglass welcome
    if (!s.bannerV) await db.putSettings({ ...s, bannerV: 2, banner: !s.banner || s.banner === "/demo/banner.jpg" ? WELCOME : s.banner });
    return;
  }
  const { items, events } = demoData();
  for (const it of items) await db.putItem(it);
  for (const e of events) await db.logEvent(e);
  await db.putSettings({ ...s, seeded: true, banner: s.banner ?? WELCOME, bannerV: 2 });
}

export function DataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Data>({ items: [], events: [], settings: { name: "", theme: "sage", currency: "ETB" }, ready: false });

  useEffect(() => {
    let live = true;
    const load = async () => {
      const [items, events, settings] = await Promise.all([db.getItems(), db.getEvents(), db.getSettings()]);
      if (live) setData({ items, events, settings, ready: true });
    };
    (async () => {
      await seedOnce(await db.getSettings());
      await load();
      db.persist();
    })();
    const off = db.subscribe(load);
    return () => {
      live = false;
      off();
    };
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = data.settings.theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", data.settings.theme === "lavender" ? "#f8f2ea" : "#f9f2e7");
  }, [data.settings.theme]);

  return <Ctx.Provider value={data}>{children}</Ctx.Provider>;
}

export const useData = () => useContext(Ctx);

// A photo reference: "/demo/…" is a bundled file, "p_…" is a blob on this device.
export function usePhoto(ref?: string): string | undefined {
  const [url, setUrl] = useState<string | undefined>(ref && !ref.startsWith("p_") ? ref : undefined);
  useEffect(() => {
    if (!ref) return void setUrl(undefined);
    if (!ref.startsWith("p_")) return void setUrl(ref);
    let u: string | undefined;
    let live = true;
    db.getPhoto(ref).then((b) => {
      if (b && live) setUrl((u = URL.createObjectURL(b)));
    });
    return () => {
      live = false;
      if (u) URL.revokeObjectURL(u);
    };
  }, [ref]);
  return url;
}
