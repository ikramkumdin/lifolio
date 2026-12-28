import { CopyBanner, CopyPrompt, SignIn, SyncBanner } from "./pages/Account";
import { useEffect, useState } from "react";
import { go, useRoute } from "./router";
import { useAccount, useData } from "./store";
import { Icon } from "./ui";
import { PATH_KIND } from "./util";
import Home from "./pages/Home";
import List from "./pages/List";
import ItemPage from "./pages/Item";
import Edit from "./pages/Edit";
import Memories from "./pages/Memories";
import Timeline from "./pages/Timeline";
import Stats from "./pages/Stats";
import Settings from "./pages/Settings";
import Search from "./pages/Search";
import Recap from "./pages/Recap";
import RemindersPage from "./pages/Reminders";
import type { Span } from "./recap";

const NAV: [string, string, string][] = [
  ["home", "Home", "home"],
  ["wishlist", "Wishlist", "heart"],
  ["hobbies", "Hobbies", "hobby"],
  ["projects", "Projects", "project"],
  ["memories", "Memories", "image"],
  ["reminders", "Reminders", "bell"],
  ["recap", "Recaps", "recap"],
  ["timeline", "Timeline", "calendar"],
  ["stats", "Statistics", "chart"],
  ["settings", "Settings", "gear"],
];

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`wm ${className}`}>
      <span className="wm-text">Lifolio</span>
      <svg className="wm-leaf" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 21C4 11 10 4 21 3c0 10-6 17-17 18z" fill="currentColor" />
        <path d="M5 20c4-5 8-9 13-13" stroke="var(--wm-vein)" strokeWidth="1.2" fill="none" />
      </svg>
      <svg className="wm-swoosh" viewBox="0 0 140 18" aria-hidden="true">
        <path d="M6 7c30 9 62 9 98 2" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M118 15c-6-4-9-6-9-9a3 3 0 0 1 6-1 3 3 0 0 1 6 1c0 3-3 5-3 9z" fill="currentColor" />
      </svg>
    </span>
  );
}

function Badge({ size = 44 }: { size?: number }) {
  return <img className="logo-badge" src="/brand/badge.png" alt="" width={size} height={size} />;
}

export default function App() {
  const { mode, copy } = useAccount();
  if (mode === "loading") return <div className="loading gate-loading"><img src="/brand/badge.png" alt="" width={72} height={72} /><p>Opening your Lifolio…</p></div>;
  if (mode === "signedOut") return <SignIn />;
  if (copy?.blocking) return <CopyPrompt />;
  return <Shell />;
}

function Shell() {
  const route = useRoute();
  const { ready, settings } = useData();
  const [q, setQ] = useState("");
  const [menu, setMenu] = useState(false);
  const [searching, setSearching] = useState(false);
  const page = route[0];
  useEffect(() => {
    if (!menu) return;
    const close = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [menu]);
  const addKind = page === "hobbies" ? "hobby" : page === "projects" ? "project" : "wish";

  let body;
  if (!ready) body = <div className="loading">Opening your Lifolio…</div>;
  else if (q.trim()) body = <Search q={q} onPick={() => setQ("")} />;
  else if (page === "home") body = <Home />;
  else if (PATH_KIND[page]) body = <List kind={PATH_KIND[page]} />;
  else if (page === "item" && route[1]) body = <ItemPage id={route[1]} />;
  else if (page === "new") body = <Edit kind={(route[1] as "wish" | "hobby" | "project") || "wish"} />;
  else if (page === "edit" && route[1]) body = <Edit id={route[1]} />;
  else if (page === "memories") body = <Memories />;
  else if (page === "timeline") body = <Timeline />;
  else if (page === "reminders") body = <RemindersPage />;
  else if (page === "recap") body = <Recap key={route.join("/")} span={(["week", "month", "year"].includes(route[1]) ? route[1] : "week") as Span} offset={Math.min(0, Number(route[2]) || 0)} />;
  else if (page === "stats") body = <Stats />;
  else if (page === "settings") body = <Settings />;
  else body = <Home />;

  const active = (key: string) => (page === key ? "on" : "");
  const initials = (settings.name || "Me").split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();

  return (
    <div className="shell">
      <aside className="side">
        <a href="#/" className="brand" aria-label="Lifolio home">
          <Badge size={84} />
          <Wordmark />
        </a>
        <nav aria-label="Main">
          {NAV.map(([key, label, icon], i) => (
            <a key={key} href={`#/${key === "home" ? "" : key}`} className={`nav ${active(key)}`} aria-current={active(key) ? "page" : undefined}>
              <Icon name={icon} />
              {label}
              {i === 4 && <span className="nav-sep" />}
            </a>
          ))}
        </nav>
        <div className="side-foot">
          <svg className="side-sprig" viewBox="0 0 120 60" aria-hidden="true">
            <path d="M8 56C40 46 70 30 112 6" fill="none" stroke="currentColor" strokeWidth="1.6" />
            <path d="M34 48c-2-10 4-18 14-20-1 10-6 17-14 20zM58 36c-3-10 2-19 12-22 0 10-4 18-12 22zM82 22c-3-9 1-17 10-20 1 9-3 16-10 20zM40 45c8-6 18-6 26-1-8 5-18 6-26 1zM64 31c8-6 18-7 26-2-8 6-18 7-26 2z" fill="currentColor" />
          </svg>
          <p>Keep going <span aria-hidden="true">♡</span></p>
        </div>
      </aside>

      <div className="main">
        <header className={`top ${searching || q ? "searching" : ""}`}>
          <a href="#/" className="top-brand" aria-label="Lifolio home">
            <Badge size={40} />
            <Wordmark className="wm-sm" />
          </a>
          <label className="search">
            <Icon name="search" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search your dreams…" aria-label="Search" autoFocus={searching} />
            {(q || searching) && (
              <button type="button" className="icon-btn" aria-label="Close search" onClick={() => { setQ(""); setSearching(false); }}>
                <Icon name="x" size={16} />
              </button>
            )}
          </label>
          <button className="icon-btn search-btn" aria-label="Search" onClick={() => setSearching(true)}>
            <Icon name="search" />
          </button>
          <button className="btn btn-brand add-top" onClick={() => go(`new/${addKind}`)}>
            <Icon name="plus" size={18} /> <span>Add</span>
          </button>
          <a href="#/settings" className="avatar" aria-label="Settings">
            {initials}
          </a>
        </header>
        <main className="content"><SyncBanner /><CopyBanner />{body}</main>
      </div>

      {/* phone: bottom tabs + add button */}
      {!["new", "edit"].includes(page) && (
      <nav className="tabs" aria-label="Main">
        {NAV.slice(0, 4).map(([key, label, icon]) => (
          <a key={key} href={`#/${key === "home" ? "" : key}`} className={active(key)} aria-current={active(key) ? "page" : undefined}>
            <Icon name={icon} size={22} />
            <span>{label}</span>
          </a>
        ))}
        <button className={NAV.slice(4).some(([k]) => k === page) ? "on" : ""} onClick={() => setMenu(true)} aria-haspopup="dialog">
          <Icon name="menu" size={22} />
          <span>More</span>
        </button>
      </nav>
      )}
      {ready && !["new", "edit", "item"].includes(page) && (
        <button className="fab" aria-label="Add new item" onClick={() => go(`new/${addKind}`)}>
          <Icon name="plus" size={26} />
        </button>
      )}

      {menu && (
        <div className="sheet-bg" onClick={() => setMenu(false)}>
          <div className="sheet" role="dialog" aria-label="Menu" onClick={(e) => e.stopPropagation()}>
            <span className="sheet-grip" aria-hidden="true" />
            {NAV.slice(4).map(([key, label, icon]) => (
              <a key={key} href={`#/${key}`} className={`nav ${active(key)}`} onClick={() => setMenu(false)}>
                <Icon name={icon} /> {label}
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
