import { useState } from "react";

const CATEGORIES = ["Technology", "Personal", "Career", "Society", "Other"];
const LABEL = { pending: "Sealed", achieved: "Achieved", partial: "Partly true", missed: "Missed" };
const today = () => new Date().toLocaleDateString("en-CA");
const nice = d => d ? new Date(d + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "No date";
const countdown = d => {
  const n = Math.round((new Date(d) - new Date(today())) / 864e5);
  return n > 0 ? `${n} days to go` : "Ready to revisit";
};

function accuracy(list) {
  const done = list.filter(i => i.status !== "pending");
  if (!done.length) return null;
  const score = done.reduce((s, i) => s + (i.status === "achieved" ? 1 : i.status === "partial" ? 0.5 : 0), 0);
  return Math.round(score / done.length * 100);
}

export function Dashboard({ items, go }) {
  const sealed = items.filter(i => i.status === "pending").sort((a, b) => a.targetDate.localeCompare(b.targetDate));
  const acc = accuracy(items);
  return (
    <>
      <h1>Your time bridge</h1>
      <div className="grid">
        {[["Capsules", items.length], ["Sealed", sealed.length], ["Accuracy", acc === null ? "–" : acc + "%"]].map(([l, v]) =>
          <article key={l} className="card stat"><b>{v}</b>{l}</article>)}
      </div>
      <h3>Opening next</h3>
      {sealed.slice(0, 3).map(i => <article key={i.id} className="card row"><span>{i.title}</span><em>{countdown(i.targetDate)}</em></article>)}
      {!sealed.length && <button className="btn" onClick={() => go("new")}>Create your first capsule</button>}
    </>
  );
}

export function NewCapsule({ add }) {
  const [f, setF] = useState({ title: "", category: CATEGORIES[0], statement: "", assumptions: "", confidence: 70, targetDate: "" });
  const bind = key => ({ value: f[key], onChange: e => setF({ ...f, [key]: e.target.value }) });
  const submit = e => {
    e.preventDefault();
    add({ ...f, id: "TB-" + Date.now(), confidence: Number(f.confidence), createdAt: today(), status: "pending", actualOutcome: "", evidence: "" });
  };
  return (
    <form className="card form" onSubmit={submit}>
      <h1>Create a capsule</h1>
      <label>Title<input required {...bind("title")} /></label>
      <label>Your message or prediction<textarea required rows="4" {...bind("statement")} /></label>
      <label>Why do you think so?<textarea rows="2" {...bind("assumptions")} /></label>
      <label>Category<select {...bind("category")}>{CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></label>
      <label>Open on<input type="date" required min={today()} {...bind("targetDate")} /></label>
      <label>Confidence: {f.confidence}%<input type="range" min="0" max="100" {...bind("confidence")} /></label>
      <button className="btn">Seal capsule</button>
    </form>
  );
}

function Capsule({ item, update, remove }) {
  const [editing, setEditing] = useState(false);
  const save = async e => {
    e.preventDefault();
    if (await update(item.id, Object.fromEntries(new FormData(e.target)))) setEditing(false);
  };
  return (
    <article className="card">
      <small className={"tag " + item.status}>{LABEL[item.status]}</small>
      <h4>{item.title}</h4>
      <p>{item.statement}</p>
      <p className="muted">{item.category}, {item.confidence}% sure, opens {nice(item.targetDate)}</p>
      {item.actualOutcome && <p><b>Outcome:</b> {item.actualOutcome}</p>}
      {item.evidence && <p><b>Evidence:</b> {item.evidence}</p>}
      {editing ? (
        <form className="form" onSubmit={save}>
          <select name="status" defaultValue={item.status === "pending" ? "achieved" : item.status}>
            {["achieved", "partial", "missed"].map(s => <option key={s} value={s}>{LABEL[s]}</option>)}
          </select>
          <textarea name="actualOutcome" required placeholder="What happened?" defaultValue={item.actualOutcome} />
          <input name="evidence" placeholder="Evidence" defaultValue={item.evidence} />
          <button className="btn">Save review</button>
        </form>
      ) : (
        <div className="row">
          <button className="link" onClick={() => setEditing(true)}>Review</button>
          <button className="link" onClick={() => remove(item.id)}>Delete</button>
        </div>
      )}
    </article>
  );
}

export function Vault({ items, update, remove }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("All");
  const shown = items.filter(i => (cat === "All" || i.category === cat) && (i.title + i.statement).toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <h1>Capsule vault</h1>
      <div className="form row">
        <input aria-label="Search" placeholder="Search capsules" value={q} onChange={e => setQ(e.target.value)} />
        <select aria-label="Category" value={cat} onChange={e => setCat(e.target.value)}>{["All", ...CATEGORIES].map(c => <option key={c}>{c}</option>)}</select>
      </div>
      <div className="grid">{shown.map(i => <Capsule key={i.id} item={i} update={update} remove={remove} />)}</div>
      {!shown.length && <p>No capsules found. Create one or change the search.</p>}
    </>
  );
}

export function Insights({ items }) {
  const exportData = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(items, null, 2)], { type: "application/json" }));
    a.download = "time-bridge.json";
    a.click();
    URL.revokeObjectURL(a.href);
  };
  return (
    <>
      <h1>Insights</h1>
      {CATEGORIES.map(c => {
        const list = items.filter(i => i.category === c);
        const acc = accuracy(list);
        return list.length > 0 && (
          <article key={c} className="card">
            <div className="row"><span>{c} ({list.length})</span><em>{acc === null ? "Not reviewed yet" : acc + "% accurate"}</em></div>
            <progress max="100" value={acc ?? 0} />
          </article>
        );
      })}
      <button className="btn" onClick={exportData}>Export data</button>
    </>
  );
}
