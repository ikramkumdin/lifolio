import { useData } from "../store";
import { Cover, Icon, Photo, Stars } from "../ui";
import { fmtDate, isDone } from "../util";

export default function Memories() {
  const { items } = useData();
  const done = items.filter(isDone).sort((a, b) => (b.completedDate ?? "").localeCompare(a.completedDate ?? ""));
  const seen = new Set<string>();
  const wall = items.flatMap((i) => i.photos.map((p) => ({ p, i }))).filter(({ p }) => !seen.has(p) && !!seen.add(p)).slice(0, 24);

  return (
    <div className="memories">
      <header className="page-head">
        <div>
          <h1>Memories</h1>
          <p>Everything you finished, bought and experienced, and what it gave you.</p>
        </div>
      </header>

      {!done.length && <p className="empty card">When you complete something, it lands here with what you gained.</p>}

      <div className="mem-grid">
        {done.map((i, k) => (
          <a key={i.id} href={`#/item/${i.id}`} className="mem" style={{ transform: `rotate(${[-1.5, 1, -0.5, 1.5][k % 4]}deg)` }}>
            <span className="mem-tape" />
            <Cover item={i} className="mem-img" />
            <span className="mem-body">
              <small>{i.status}{i.completedDate && ` · ${fmtDate(i.completedDate)}`}</small>
              <b>{i.title}</b>
              {(i.gained.memories || i.gained.learned) && <em>“{i.gained.memories || i.gained.learned}”</em>}
              {i.rating ? <Stars value={i.rating} size={15} /> : <span className="link-like">Write what you gained <Icon name="next" size={14} /></span>}
            </span>
          </a>
        ))}
      </div>

      {wall.length > 0 && (
        <section>
          <h2 className="sec-title"><Icon name="image" /> Photo wall</h2>
          <div className="wall">
            {wall.map(({ p, i }, k) => (
              <a key={p + k} href={`#/item/${i.id}`} title={i.title}>
                <Photo refId={p} />
              </a>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
