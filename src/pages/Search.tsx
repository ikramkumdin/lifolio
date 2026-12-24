import { useData } from "../store";
import { Cover, StatusChip } from "../ui";
import { KIND_LABEL } from "../types";

export default function Search({ q, onPick }: { q: string; onPick: () => void }) {
  const { items } = useData();
  const s = q.trim().toLowerCase();
  const hits = items.filter((i) =>
    [i.title, i.description, i.category, i.status, i.nextStep, ...i.notes.map((n) => n.text), ...Object.values(i.gained)].join(" ").toLowerCase().includes(s),
  );
  return (
    <div className="search-page">
      <h1>{hits.length} result{hits.length === 1 ? "" : "s"} for “{q}”</h1>
      <div className="cards">
        {hits.map((i) => (
          <a key={i.id} href={`#/item/${i.id}`} className="icard" onClick={onPick}>
            <Cover item={i} className="icard-img" />
            <span className="icard-body">
              <b>{i.title}</b>
              <span className="tags">
                <span className="chip">{KIND_LABEL[i.kind]}</span>
                <StatusChip status={i.status} />
              </span>
            </span>
          </a>
        ))}
      </div>
    </div>
  );
}
