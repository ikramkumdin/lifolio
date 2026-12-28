import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { getRedirectResult, onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut, type User } from "firebase/auth";
import * as db from "./db";
import * as cloud from "./cloud";
import { auth, google, hasFirebase } from "./firebase";
import { demoData } from "./seed";
import type { Item, LifeEvent, Settings } from "./types";

export type Mode = "loading" | "signedOut" | "local" | "cloud";
export type CopyState = { summary: cloud.LocalSummary; blocking: boolean; running?: { done: number; total: number; what: string }; error?: string } | null;
type Account = {
  mode: Mode;
  user: User | null;
  signIn: () => Promise<void>;
  signOutNow: () => Promise<void>;
  useThisDevice: () => void;
  authError?: string;
  syncError?: string;
  copy: CopyState;
  copyNow: () => Promise<void>;
  startFresh: () => Promise<void>;
  laterCopy: () => void;
};
type Data = { items: Item[]; events: LifeEvent[]; settings: Settings; ready: boolean };
const EMPTY_SETTINGS: Settings = { name: "", theme: "sage", currency: "ETB" };
const Ctx = createContext<Data>({ items: [], events: [], settings: EMPTY_SETTINGS, ready: false });
const AccountCtx = createContext<Account>(null as unknown as Account);

export const WELCOME = "/demo/welcome.jpg";
const LOCAL_ONLY = "lifolio-this-device-only";

async function seedDemo(s: Settings) {
  // signed in, the wishlist is shared with MIZAN: don't put example wishes there
  const { items, events } = demoData();
  const skip = new Set(db.sharedWishes() ? items.filter((i) => i.kind === "wish").map((i) => i.id) : []);
  for (const it of items) if (!skip.has(it.id)) await db.putItem(it);
  for (const e of events) if (!skip.has(e.itemId)) await db.logEvent(e);
  await db.putSettings({ ...s, seeded: true, banner: s.banner ?? WELCOME, bannerV: 2 });
}
async function upgradeSettings(s: Settings) {
  // one-time switch from the old default banner to the hourglass welcome
  if (s.seeded && !s.bannerV) await db.putSettings({ ...s, bannerV: 2, banner: !s.banner || s.banner === "/demo/banner.jpg" ? WELCOME : s.banner });
}
const standalone = () => window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;

export function DataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Data>({ items: [], events: [], settings: EMPTY_SETTINGS, ready: false });
  const [user, setUser] = useState<User | null | undefined>(hasFirebase ? undefined : null);
  const [localOnly, setLocalOnly] = useState(() => !hasFirebase || sessionStorage.getItem(LOCAL_ONLY) === "1");
  const [authError, setAuthError] = useState<string>();
  const [copy, setCopy] = useState<CopyState>(null);
  const [cloudSetUp, setCloudSetUp] = useState(false);
  const setupFor = useRef<string | null>(null);

  const mode: Mode = user === undefined ? "loading" : user ? "cloud" : localOnly ? "local" : "signedOut";

  // sign-in state
  useEffect(() => {
    if (!auth) return;
    getRedirectResult(auth).catch((e) => setAuthError(String(e?.code ?? e)));
    return onAuthStateChanged(auth, (u) => setUser(u));
  }, []);

  const load = useCallback(async () => {
    const [items, events, settings] = await Promise.all([db.getItems(), db.getEvents(), db.getSettings()]);
    setData({ items, events, settings, ready: true });
  }, []);

  // this device only
  useEffect(() => {
    if (mode !== "local") return;
    cloud.stop();
    let live = true;
    (async () => {
      const s = await db.getSettings();
      if (!s.seeded) await seedDemo(s); else await upgradeSettings(s);
      if (live) await load();
      db.persist();
    })();
    const off = db.subscribe(() => live && load());
    return () => { live = false; off(); };
  }, [mode, load]);

  // your account
  useEffect(() => {
    if (mode !== "cloud" || !user) return;
    setCloudSetUp(false);
    setupFor.current = null;
    cloud.start(user.uid);
    let live = true;
    const tick = async () => {
      if (!live || !cloud.isReady()) return;
      if (setupFor.current !== user.uid) {
        if (!cloud.settingsChecked()) return; // wait for the server before deciding anything
        setupFor.current = user.uid;
        const summary = await cloud.localSummary();
        if (cloud.hasCloudSettings()) {
          await upgradeSettings(await db.getSettings());
          if (summary) setCopy({ summary, blocking: false });
        } else if (summary && !(await cloud.declined())) {
          setCopy({ summary, blocking: true }); // new account + data on this phone: ask first
        } else {
          await seedDemo(await db.getSettings());
        }
        setCloudSetUp(true);
      }
      await load();
    };
    const off = db.subscribe(tick);
    tick();
    return () => { live = false; off(); };
  }, [mode, user, load]);

  useEffect(() => {
    document.documentElement.dataset.theme = data.settings.theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", data.settings.theme === "lavender" ? "#f8f2ea" : "#f9f2e7");
  }, [data.settings.theme]);

  const account: Account = {
    mode, user: user ?? null, authError, syncError: cloud.syncError, copy,
    signIn: async () => {
      if (!auth) return;
      setAuthError(undefined);
      try {
        if (standalone()) await signInWithRedirect(auth, google);
        else await signInWithPopup(auth, google);
      } catch (e) {
        const code = (e as { code?: string }).code ?? String(e);
        if (code === "auth/popup-blocked") await signInWithRedirect(auth, google);
        else if (code !== "auth/popup-closed-by-user" && code !== "auth/cancelled-popup-request") setAuthError(code);
      }
    },
    signOutNow: async () => {
      sessionStorage.removeItem(LOCAL_ONLY);
      setLocalOnly(false);
      setCopy(null);
      if (auth) await signOut(auth);
      cloud.stop();
      setData((d) => ({ ...d, items: [], events: [], ready: false }));
    },
    useThisDevice: () => { sessionStorage.setItem(LOCAL_ONLY, "1"); setLocalOnly(true); },
    copyNow: async () => {
      if (!copy) return;
      try {
        await cloud.copyLocalToCloud((done, total, what) => setCopy((c) => (c ? { ...c, running: { done, total, what } } : c)));
        await upgradeSettings(await db.getSettings());
        setCopy(null);
        await load();
      } catch (e) {
        setCopy((c) => (c ? { ...c, running: undefined, error: (e as { code?: string }).code ?? String(e) } : c));
      }
    },
    startFresh: async () => { await cloud.startFresh(() => seedDemo(EMPTY_SETTINGS)); setCopy(null); await load(); },
    laterCopy: () => setCopy(null),
  };

  const ready = data.ready && (mode !== "cloud" || cloudSetUp);
  return (
    <AccountCtx.Provider value={account}>
      <Ctx.Provider value={{ ...data, ready }}>{children}</Ctx.Provider>
    </AccountCtx.Provider>
  );
}

export const useData = () => useContext(Ctx);
export const useAccount = () => useContext(AccountCtx);

// A photo reference: "/demo/…" is a bundled file, "p_…" is a stored photo.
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
