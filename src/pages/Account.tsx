import { useAccount } from "../store";
import { Icon } from "../ui";

const GoogleG = () => (
  <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
);

export function SignIn() {
  const { signIn, authError, useThisDevice } = useAccount();
  return (
    <main className="gate">
      <div className="gate-card">
        <img className="gate-art" src="/brand/reader.jpg" alt="" />
        <h1>Lifolio</h1>
        <p className="gate-tag">Your life. Your wishes. Your experiences.</p>
        <p>Sign in to keep your Lifolio safe in your Google account. It syncs between your phone and computer, and nothing is lost if you change phones.</p>
        <button className="btn gate-google" onClick={signIn}><GoogleG /> Continue with Google</button>
        {authError && <p className="gate-err" role="alert">Sign-in didn't work ({authError}). Try again.</p>}
        <button className="gate-skip" onClick={useThisDevice}>Not now, use this phone only</button>
      </div>
    </main>
  );
}

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

/** first sign-in on a phone that already has Lifolio data */
export function CopyPrompt() {
  const { copy, copyNow, startFresh, user, signOutNow } = useAccount();
  if (!copy) return null;
  const { summary, running, error } = copy;
  const pct = running ? Math.round((running.done / Math.max(1, running.total)) * 100) : 0;
  return (
    <main className="gate">
      <div className="gate-card">
        <img className="gate-art" src="/brand/reader.jpg" alt="" />
        <h1>Bring your Lifolio along</h1>
        <p>This phone has <b>{plural(summary.items, "item")}</b>{summary.photos ? <> and <b>{plural(summary.photos, "photo")}</b></> : null}. Copy them into <b>{user?.email}</b> so they're safe and on all your devices.</p>
        <p className="muted small">The copy on this phone stays as a backup.</p>
        {running ? (
          <div className="copy-progress" role="status" aria-live="polite">
            <span className="bar"><span style={{ width: `${pct}%` }} /></span>
            <p>{running.what === "done" ? "All copied ✓" : `Copying ${running.what}… ${running.done} of ${running.total}`}</p>
            <p className="muted small">Keep Lifolio open. If you're offline, it finishes when you're back online.</p>
          </div>
        ) : (
          <>
            {error && <p className="gate-err" role="alert">Copying stopped ({error}). Nothing was lost. Try again.</p>}
            <button className="btn btn-brand" onClick={copyNow}><Icon name="upload" size={18} /> Copy to my account</button>
            <button className="btn btn-soft" onClick={() => confirm(`Start ${user?.email} empty? What's on this phone stays on this phone.`) && startFresh()}>Start this account fresh</button>
            <button className="gate-skip" onClick={signOutNow}>Use a different Google account</button>
          </>
        )}
      </div>
    </main>
  );
}

/** later: the phone still has data the account doesn't */
export function CopyBanner() {
  const { copy, copyNow, laterCopy } = useAccount();
  if (!copy || copy.blocking) return null;
  const pct = copy.running ? Math.round((copy.running.done / Math.max(1, copy.running.total)) * 100) : 0;
  return (
    <div className="copy-banner" role="status">
      <Icon name="upload" size={18} />
      {copy.running ? <span>Copying… {pct}%</span> : <span>This phone has {plural(copy.summary.items, "item")} that may not be in your account yet.</span>}
      {!copy.running && <><button className="btn btn-brand sm" onClick={copyNow}>Copy them</button><button className="icon-btn sm" aria-label="Not now" onClick={laterCopy}><Icon name="x" size={16} /></button></>}
    </div>
  );
}

export function SyncBanner() {
  const { syncError } = useAccount();
  if (!syncError) return null;
  return <div className="copy-banner err" role="alert"><Icon name="x" size={18} /><span>Couldn't sync ({syncError}). Your changes are kept on this phone and will sync when this is fixed.</span></div>;
}
