import { useRef, useState } from "react";
import * as db from "../db";
import { useData, usePhoto } from "../store";
import { Icon } from "../ui";

const BANNERS = ["/demo/welcome.jpg", "/demo/banner.jpg", "/demo/kilole.jpg", "/demo/salt.jpg", "/demo/langano.jpg", "/demo/mogle.jpg", "/demo/wenchi.jpg"];

export default function Settings() {
  const { settings, items } = useData();
  const [name, setName] = useState(settings.name);
  const [msg, setMsg] = useState("");
  const bannerFile = useRef<HTMLInputElement>(null);
  const restore = useRef<HTMLInputElement>(null);
  const banner = usePhoto(settings.banner);
  const save = (p: Partial<typeof settings>) => db.putSettings({ ...settings, ...p });
  const demoCount = items.filter((i) => i.photos.some((p) => p.startsWith("/demo/")) || ["MacBook Air M4", "Mirrorless camera", "Travel to Japan", "Read 12 books this year", "Build Lifolio", "Detection engineering"].includes(i.title)).length;

  async function backup() {
    const blob = await db.exportBackup();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `lifolio-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    setMsg("Backup downloaded. Keep it in Google Drive or another safe place.");
  }

  return (
    <div className="settings">
      <header className="page-head">
        <div>
          <h1>Settings</h1>
          <p>Lifolio keeps everything on this device. Nothing is uploaded anywhere.</p>
        </div>
      </header>

      <section className="card">
        <h2>You</h2>
        <form className="inline-form" onSubmit={(e) => { e.preventDefault(); save({ name: name.trim() }); setMsg("Name saved."); }}>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your first name" aria-label="Your name" />
          <button className="btn btn-soft">Save</button>
        </form>
        <label className="f" style={{ maxWidth: 220 }}>Currency
          <select value={settings.currency} onChange={(e) => save({ currency: e.target.value })}>
            {["ETB", "USD", "EUR", "GBP", "KES", "AED"].map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
      </section>

      <section className="card">
        <h2>Look</h2>
        <div className="themes" role="radiogroup" aria-label="Theme">
          {(["sage", "lavender"] as const).map((t) => (
            <button key={t} role="radio" aria-checked={settings.theme === t} className={`theme-pick tp-${t} ${settings.theme === t ? "on" : ""}`} onClick={() => save({ theme: t })}>
              <span className="tp-side" />
              <span className="tp-main"><i /><i /><i /></span>
              <b>{t === "sage" ? "Sage & ivory" : "Lavender & ivory"}</b>
            </button>
          ))}
        </div>
        <h3>Welcome banner</h3>
        <div className="banners">
          {BANNERS.map((b) => (
            <button key={b} className={`bpick ${settings.banner === b ? "on" : ""}`} onClick={() => save({ banner: b })} aria-label="Use this banner">
              <img src={b} alt="" />
            </button>
          ))}
          <button className="bpick bpick-up" onClick={() => bannerFile.current?.click()}>
            {settings.banner?.startsWith("p_") && banner ? <img src={banner} alt="" /> : <span><Icon name="upload" /> Your photo</span>}
          </button>
          <input ref={bannerFile} type="file" accept="image/*" hidden onChange={async (e) => e.target.files?.[0] && save({ banner: await db.savePhoto(e.target.files[0]) })} />
        </div>
      </section>

      <section className="card">
        <h2>Backup</h2>
        <p className="muted">Your data lives only in this browser. Download a backup now and then, and after big changes.</p>
        <div className="row-btns">
          <button className="btn btn-brand" onClick={backup}><Icon name="download" size={18} /> Download backup</button>
          <button className="btn btn-soft" onClick={() => restore.current?.click()}><Icon name="upload" size={18} /> Restore from backup</button>
        </div>
        <input
          ref={restore}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            const replace = confirm("Replace everything here with this backup?\n\nOK = replace, Cancel = add it to what's here.");
            try {
              await db.importBackup(f, replace ? "replace" : "merge");
              setMsg("Backup restored.");
            } catch (err) {
              setMsg(err instanceof Error ? err.message : "That file couldn't be read.");
            }
          }}
        />
      </section>

      <section className="card">
        <h2>Start fresh</h2>
        <p className="muted">Lifolio came with {demoCount} example items so you could see how it works.</p>
        <div className="row-btns">
          <button
            className="btn btn-soft"
            onClick={async () => {
              if (!confirm("Remove all items and start with an empty Lifolio? Download a backup first if you want to keep anything.")) return;
              await db.clearAll();
              await db.putSettings({ ...settings, seeded: true, banner: settings.banner?.startsWith("/demo/") ? settings.banner : "/demo/welcome.jpg" });
              setMsg("Your Lifolio is empty and ready.");
            }}
          >
            Remove all items
          </button>
        </div>
      </section>

      <section className="card">
        <h2>Add Lifolio to your home screen</h2>
        <p className="muted">iPhone: open in Safari, tap Share, then “Add to Home Screen”. Android: tap the ⋮ menu, then “Install app”.</p>
      </section>

      {msg && <p className="toast" role="status" onAnimationEnd={() => setMsg("")}>{msg}</p>}
    </div>
  );
}
