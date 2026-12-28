import { useState, useEffect } from "react";
import { AiButton } from "./Ai.jsx";
import SarvamTools from "./SarvamTools.jsx";
import { askCoach } from "./api.js";

const CATEGORIES = ["Technology", "Personal", "Career", "Society", "Other"];
const LABEL = { pending: "Sealed", achieved: "Achieved", partial: "Partly true", missed: "Missed" };
const today = () => new Date().toLocaleDateString("en-CA");
const nice = d =>
  d ? new Date(d + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "No date";

const daysDiff = d => Math.round((new Date(d + "T00:00:00") - new Date(today() + "T00:00:00")) / 864e5);

const countdown = d => {
  const n = daysDiff(d);
  if (n > 0) return `${n} day${n === 1 ? "" : "s"} to go`;
  if (n === 0) return "Opens today";
  return `${Math.abs(n)} day${Math.abs(n) === 1 ? "" : "s"} overdue`;
};

function accuracy(list) {
  const done = list.filter(i => i.status !== "pending");
  if (!done.length) return null;
  const score = done.reduce((s, i) => s + (i.status === "achieved" ? 1 : i.status === "partial" ? 0.5 : 0), 0);
  return Math.round((score / done.length) * 100);
}

export function Dashboard({ items, analytics, go }) {
  const sealed = items.filter(i => i.status === "pending").sort((a, b) => a.targetDate.localeCompare(b.targetDate));
  const overdue = analytics?.overdueItems || sealed.filter(i => daysDiff(i.targetDate) < 0);
  const acc = analytics ? analytics.accuracy : accuracy(items);
  const risk = analytics?.procrastination;

  return (
    <>
      <h1>Your time bridge</h1>
      <div className="grid stats-grid">
        <article className="card stat"><b>{items.length}</b>Capsules</article>
        <article className="card stat"><b>{sealed.length}</b>Sealed</article>
        <article className="card stat"><b>{overdue.length}</b>Overdue</article>
        <article className="card stat"><b>{acc === null ? "–" : acc + "%"}</b>Accuracy</article>
        <article className="card stat">
          <b>{risk ? risk.level : "Low"}</b>
          Procrastination risk{risk ? ` (${risk.score})` : ""}
        </article>
      </div>

      {analytics?.confidenceCalibration?.insight && (
        <article className="card callout">
          <strong>Past-self insight:</strong> {analytics.confidenceCalibration.insight}
        </article>
      )}

      {overdue.length > 0 && (
        <section>
          <h3>Needs honest review</h3>
          {overdue.slice(0, 3).map(i => (
            <article key={i.id} className="card row overdue-card">
              <span>{i.title}</span>
              <button type="button" className="link" onClick={() => go("vault")}>
                <em>{countdown(i.targetDate)} →</em>
              </button>
            </article>
          ))}
        </section>
      )}

      <section>
        <h3>Opening next</h3>
        {sealed.filter(i => daysDiff(i.targetDate) >= 0).slice(0, 4).map(i => (
          <article key={i.id} className="card row">
            <span>{i.title}</span>
            <em>{countdown(i.targetDate)}</em>
          </article>
        ))}
        {!sealed.length && (
          <button className="btn" onClick={() => go("new")}>Create your first capsule</button>
        )}
      </section>
    </>
  );
}

export function NewCapsule({ add }) {
  const [f, setF] = useState({
    title: "",
    category: CATEGORIES[0],
    statement: "",
    assumptions: "",
    confidence: 70,
    targetDate: ""
  });
  const [auto, setAuto] = useState(true);
  useEffect(() => {
    if (!auto || !f.title || f.statement.length < 8 || !f.targetDate) return;
    let stale = false;
    const timer = setTimeout(() => {
      askCoach("predict", f).then(r => !stale && setF(now => ({ ...now, confidence: r.confidence }))).catch(() => {});
    }, 1500);
    return () => { stale = true; clearTimeout(timer); };
  }, [auto, f.title, f.statement, f.assumptions, f.category, f.targetDate]); // eslint-disable-line react-hooks/exhaustive-deps
  const bind = key => ({ value: f[key], onChange: e => setF({ ...f, [key]: e.target.value }) });
  const submit = e => {
    e.preventDefault();
    add({
      title: f.title,
      category: f.category,
      statement: f.statement,
      assumptions: f.assumptions,
      confidence: Number(f.confidence),
      targetDate: f.targetDate
    });
  };
  return (
    <form className="card form" onSubmit={submit}>
      <h1>Seal a promise</h1>
      <p className="muted">Capture what you believe and feel today so your future self can diagnose what helped—or what got in the way.</p>
      <label>Title<input required placeholder="e.g. Ship my portfolio website" {...bind("title")} /></label>
      <label>Your promise or prediction<textarea required rows="4" placeholder="What exactly will be true on the open date?" {...bind("statement")} /></label>
      <label>Your thoughts right now &amp; potential obstacles<textarea rows="2" placeholder="Why do you feel confident? What might make you procrastinate?" {...bind("assumptions")} /></label>
      <label>Category<select {...bind("category")}>{CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></label>
      <label>Open on<input type="date" required min={today()} {...bind("targetDate")} /></label>
      <label>Confidence: {f.confidence}% {auto ? "(AI predicts once title, promise and date are filled)" : "(set by you)"}<input type="range" min="0" max="100" value={f.confidence} onChange={e => { setAuto(false); setF({ ...f, confidence: e.target.value }); }} /></label>
      <button className="btn">Seal capsule</button>
    </form>
  );
}

function Capsule({ item, update, postpone, remove }) {
  const [mode, setMode] = useState(null); // null | "review" | "postpone"
  const isOverdue = item.status === "pending" && item.targetDate && daysDiff(item.targetDate) < 0;
  const rescheduled = Number(item.rescheduledCount) || 0;

  const saveReview = async e => {
    e.preventDefault();
    if (await update(item.id, Object.fromEntries(new FormData(e.target)))) setMode(null);
  };

  const savePostpone = async e => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    if (await postpone(item.id, data)) setMode(null);
  };

  return (
    <article className={"card" + (isOverdue ? " overdue-card" : "")}>
      <div className="tag-row">
        <small className={"tag " + item.status}>{LABEL[item.status]}</small>
        {isOverdue && <small className="tag missed">Overdue</small>}
        {rescheduled > 0 && <small className="tag meta-tag">Delayed ×{rescheduled}</small>}
        {item.source === "voice" && <small className="tag meta-tag">Voice</small>}
      </div>

      <h4>{item.title}</h4>
      <p>{item.statement}</p>
      {item.assumptions && <p className="muted"><b>Past thoughts:</b> {item.assumptions}</p>}
      <p className="muted">
        {item.category} · {item.confidence}% sure · {item.status === "pending" ? countdown(item.targetDate) : `opened ${nice(item.targetDate)}`}
      </p>
      {item.actualOutcome && <p><b>Outcome:</b> {item.actualOutcome}</p>}
      {item.evidence && <p><b>Evidence:</b> {item.evidence}</p>}

      {item.status !== "achieved" && (
        <AiButton path={"tips/" + encodeURIComponent(item.id)} label="AI drawbacks & next steps" />
      )}

      {mode === "review" && (
        <form className="form subform" onSubmit={saveReview}>
          <select name="status" defaultValue={item.status === "pending" ? "achieved" : item.status}>
            {["achieved", "partial", "missed"].map(s => <option key={s} value={s}>{LABEL[s]}</option>)}
          </select>
          <textarea name="actualOutcome" required placeholder="What actually happened?" defaultValue={item.actualOutcome} />
          <input name="evidence" placeholder="Evidence or link (optional)" defaultValue={item.evidence} />
          <div className="row">
            <button className="btn">Save review</button>
            <button type="button" className="link" onClick={() => setMode(null)}>Cancel</button>
          </div>
        </form>
      )}

      {mode === "postpone" && (
        <form className="form subform" onSubmit={savePostpone}>
          <label>New target date<input type="date" name="targetDate" required min={today()} defaultValue={item.targetDate >= today() ? item.targetDate : today()} /></label>
          <textarea name="reason" placeholder="Why are you delaying this? (helps AI spot patterns)" />
          <div className="row">
            <button className="btn">Update date</button>
            <button type="button" className="link" onClick={() => setMode(null)}>Cancel</button>
          </div>
        </form>
      )}

      {!mode && (
        <div className="row actions-row">
          <button type="button" className="link" onClick={() => setMode("review")}>Review</button>
          {item.status === "pending" && (
            <button type="button" className="link" onClick={() => setMode("postpone")}>Postpone</button>
          )}
          <button type="button" className="link" onClick={() => remove(item.id)}>Delete</button>
        </div>
      )}
    </article>
  );
}

export function Vault({ items, update, postpone, remove }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");

  const shown = items.filter(i => {
    const matchCat = cat === "All" || i.category === cat;
    const matchQuery = (i.title + " " + i.statement + " " + (i.assumptions || "")).toLowerCase().includes(q.toLowerCase());
    const matchStatus =
      statusFilter === "All"
        ? true
        : statusFilter === "overdue"
          ? i.status === "pending" && daysDiff(i.targetDate) < 0
          : i.status === statusFilter;
    return matchCat && matchQuery && matchStatus;
  });

  return (
    <>
      <h1>Capsule vault</h1>
      <div className="form row">
        <input aria-label="Search" placeholder="Search capsules" value={q} onChange={e => setQ(e.target.value)} />
        <select aria-label="Category" value={cat} onChange={e => setCat(e.target.value)}>
          {["All", ...CATEGORIES].map(c => <option key={c}>{c}</option>)}
        </select>
        <select aria-label="Status" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
          <option value="All">All statuses</option>
          <option value="pending">Sealed</option>
          <option value="overdue">Overdue</option>
          <option value="achieved">Achieved</option>
          <option value="partial">Partly true</option>
          <option value="missed">Missed</option>
        </select>
      </div>
      <div className="grid">
        {shown.map(i => (
          <Capsule key={i.id} item={i} update={update} postpone={postpone} remove={remove} />
        ))}
      </div>
      {!shown.length && <p>No capsules found. Create one or change the filter.</p>}
    </>
  );
}

export function Insights({ items, analytics }) {
  const exportData = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(items, null, 2)], { type: "application/json" }));
    a.download = "time-bridge.json";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const risk = analytics?.procrastination;
  const cal = analytics?.confidenceCalibration;
  const cats = analytics?.categories || [];

  return (
    <>
      <h1>Personal analytics</h1>

      <article className="card">
        <h3>AI coach report</h3>
        <AiButton path="summary" label="Summarise my capsules & patterns" />
      </article>

      {risk && (
        <article className="card">
          <div className="row">
            <strong>Procrastination risk: {risk.level}</strong>
            <em>{risk.score}/100</em>
          </div>
          <progress max="100" value={risk.score} />
          <ul className="signal-list">
            {risk.signals.map((s, idx) => <li key={idx}>{s}</li>)}
          </ul>
        </article>
      )}

      {cal && (
        <article className="card">
          <h3>Confidence vs reality</h3>
          <p>{cal.insight}</p>
          <div className="grid mini-stats">
            <div><small className="muted">Avg confidence (all)</small><b>{cal.avgAll ?? "–"}{cal.avgAll !== null ? "%" : ""}</b></div>
            <div><small className="muted">Achieved confidence</small><b>{cal.avgAchieved ?? "–"}{cal.avgAchieved !== null ? "%" : ""}</b></div>
            <div><small className="muted">Missed confidence</small><b>{cal.avgMissed ?? "–"}{cal.avgMissed !== null ? "%" : ""}</b></div>
            <div><small className="muted">Postponements</small><b>{analytics?.totals?.totalReschedules ?? 0}</b></div>
          </div>
        </article>
      )}

      <section>
        <h3>By category</h3>
        <div className="grid">
          {cats.length > 0 ? (
            cats.map(c => (
              <article key={c.name} className="card">
                <div className="row">
                  <span>{c.name} ({c.total})</span>
                  <em>{c.accuracy === null ? "Not reviewed" : c.accuracy + "% accurate"}</em>
                </div>
                <progress max="100" value={c.accuracy ?? 0} />
                <p className="muted">
                  Sealed: {c.sealed} · Overdue: {c.overdue} · Avg confidence: {c.avgConfidence ?? "–"}%
                </p>
              </article>
            ))
          ) : (
            <p className="muted">Create capsules to unlock category analytics.</p>
          )}
        </div>
      </section>

      <SarvamTools items={items} />

      <button className="btn" onClick={exportData}>Export data (JSON)</button>
    </>
  );
}
