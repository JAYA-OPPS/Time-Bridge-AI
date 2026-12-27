import { useCallback, useEffect, useState } from "react";
import Landing, { Logo } from "./Landing.jsx";
import { Dashboard, NewCapsule, Vault, Insights } from "./Screens.jsx";
import Backdrop from "./Backdrop.jsx";
import { play, setMuted } from "./sound.js";
import * as api from "./api.js";
import { VoiceAgent } from "./Ai.jsx";
import "./App.css";

const PAGES = { dashboard: "Dashboard", new: "New capsule", vault: "Vault", insights: "Insights" };

export default function App() {
  const [items, setItems] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [aiStatus, setAiStatus] = useState(null);
  const [page, setPage] = useState(window.location.hash.slice(1));
  const [error, setError] = useState("");

  const attempt = useCallback(async task => {
    try { setError(""); await task(); return true; }
    catch (e) { setError(e.message); return false; }
  }, []);

  const refreshData = useCallback(async () => {
    const [capsules, stats] = await Promise.all([api.getCapsules(), api.getAnalytics()]);
    setItems(capsules);
    setAnalytics(stats);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [capsules, stats] = await Promise.all([api.getCapsules(), api.getAnalytics()]);
        if (!active) return;
        setItems(capsules);
        setAnalytics(stats);
        setError("");
      } catch (e) {
        if (active) setError(e.message);
      }
      try {
        const status = await api.getAiStatus();
        if (active) setAiStatus(status);
      } catch { /* backend may be offline */ }
    })();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const onHash = () => { setPage(window.location.hash.slice(1)); window.scrollTo(0, 0); };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const [silent, setSilent] = useState(false);
  useEffect(() => {
    const onClick = e => {
      const el = e.target.closest("button, a, summary");
      if (!el || el.classList.contains("mute")) return;
      const submits = el.tagName === "BUTTON" && el.form && el.type === "submit";
      if (submits && !el.form.checkValidity()) return play("tap");
      play(submits ? "confirm" : el.matches(".btn") ? "press" : "tap");
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  const toggle = () => { setMuted(!silent); setSilent(!silent); };
  const frame = content => (
    <>
      <Backdrop />
      {content}
      <button className="mute" onClick={toggle} aria-pressed={silent}>{silent ? "Sound off" : "Sound on"}</button>
    </>
  );

  const go = p => { window.location.hash = p; };
  if (!PAGES[page]) return frame(<Landing start={() => go("dashboard")} />);

  const add = item => attempt(async () => {
    await api.createCapsule(item);
    await refreshData();
    go("vault");
  });

  const update = (id, changes) => attempt(async () => {
    await api.reviewCapsule(id, changes);
    await refreshData();
  });

  const postpone = (id, payload) => attempt(async () => {
    await api.postponeCapsule(id, payload);
    await refreshData();
  });

  const remove = id => window.confirm("Delete this capsule?") && attempt(async () => {
    await api.deleteCapsule(id);
    await refreshData();
  });

  return frame(
    <div className="page">
      <header className="nav">
        <Logo />
        <nav>
          {Object.entries(PAGES).map(([k, label]) => (
            <a key={k} href={"#" + k} className={page === k ? "on" : ""}>{label}</a>
          ))}
        </nav>
        <button className="btn" onClick={() => go("new")}>Create capsule</button>
      </header>
      <main className="screen">
        {error && <p className="error" role="alert">{error}</p>}
        {page === "dashboard" && <Dashboard items={items} analytics={analytics} go={go} />}
        {page === "new" && <NewCapsule add={add} />}
        {page === "vault" && <Vault items={items} update={update} postpone={postpone} remove={remove} />}
        {page === "insights" && <Insights items={items} analytics={analytics} aiStatus={aiStatus} onAiStatusChange={setAiStatus} />}
      </main>
      <VoiceAgent aiStatus={aiStatus} onCreated={() => attempt(refreshData)} onConfigure={() => go("insights")} />
    </div>
  );
}
