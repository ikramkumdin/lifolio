import { useState } from "react";
import { go, useRoute } from "./router";
import { useData } from "./store";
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

const NAV: [string, string, string][] = [
  ["home", "Home", "home"],
  ["wishlist", "Wishlist", "heart"],
  ["hobbies", "Hobbies", "hobby"],
  ["projects", "Projects", "project"],
  ["memories", "Memories", "image"],
  ["timeline", "Timeline", "calendar"],
  ["stats", "Statistics", "chart"],
  ["settings", "Settings", "gear"],
];

function Logo() {
  return (
    <svg width="46" height="38" viewBox="0 0 46 38" aria-hidden="true">
      <path d="M23 34c-6-4-13-5-20-4V8c7-1 14 0 20 4 6-4 13-5 20-4v22c-7-1-14 0-20 4z" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M23 12v22" stroke="currentColor" strokeWidth="2" />
      <path d="M23 13c0-6 4-10 10-11-1 6-4 10-10 11zM23 13c0-5-3-8-8-9 0 5 3 8 8 9z" fill="var(--gold)" />
    </svg>
  );
}

export default function App() {
  const route = useRoute();
  const { ready, settings } = useData();
  const [q, setQ] = useState("");
  const [menu, setMenu] = useState(false);
  const page = route[0];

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
  else if (page === "stats") body = <Stats />;
  else if (page === "settings") body = <Settings />;
  else body = <Home />;

  const active = (key: string) => (page === key ? "on" : "");
  const initials = (settings.name || "Me").split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();

  return (
    <div className="shell">
      <aside className="side">
        <a href="#/" className="brand">
          <Logo />
          <span>
            <b>Lifolio</b>
            <small>Dream · Plan · Live</small>
          </span>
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
          <Icon name="leaf" size={56} className="side-leaf" />
          <p>A life well planned<br />is a life well lived.</p>
        </div>
      </aside>

      <div className="main">
        <header className="top">
          <button className="icon-btn menu-btn" aria-label="Menu" onClick={() => setMenu(true)}>
            <Icon name="menu" />
          </button>
          <label className="search">
            <Icon name="search" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search your dreams, hobbies or projects…" aria-label="Search" />
            {q && (
              <button className="icon-btn" aria-label="Clear search" onClick={() => setQ("")}>
                <Icon name="x" size={16} />
              </button>
            )}
          </label>
          <button className="btn btn-brand add-top" onClick={() => go("new/wish")}>
            <Icon name="plus" size={18} /> <span>Add</span>
          </button>
          <a href="#/settings" className="avatar" aria-label="Settings">
            {initials}
          </a>
        </header>
        <main className="content">{body}</main>
      </div>

      {/* phone: bottom tabs */}
      <nav className="tabs" aria-label="Main">
        {NAV.slice(0, 5).map(([key, label, icon]) => (
          <a key={key} href={`#/${key === "home" ? "" : key}`} className={active(key)}>
            <Icon name={icon} size={22} />
            <span>{label}</span>
          </a>
        ))}
      </nav>

      {menu && (
        <div className="sheet-bg" onClick={() => setMenu(false)}>
          <div className="sheet" role="dialog" aria-label="Menu" onClick={(e) => e.stopPropagation()}>
            {NAV.map(([key, label, icon]) => (
              <a key={key} href={`#/${key === "home" ? "" : key}`} className="nav" onClick={() => setMenu(false)}>
                <Icon name={icon} /> {label}
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
