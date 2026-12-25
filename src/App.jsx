import { useEffect, useState } from "react";
import Landing, { Logo } from "./Landing.jsx";
import { Dashboard, NewCapsule, Vault, Insights } from "./Screens.jsx";
import "./App.css";

const KEY = "time-bridge-v1";
const PAGES = { dashboard: "Dashboard", new: "New capsule", vault: "Vault", insights: "Insights" };

function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; }
}

export default function App() {
  const [items, setItems] = useState(load);
  const [page, setPage] = useState(window.location.hash.slice(1));

  useEffect(() => localStorage.setItem(KEY, JSON.stringify(items)), [items]);
  useEffect(() => {
    const onHash = () => { setPage(window.location.hash.slice(1)); window.scrollTo(0, 0); };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const go = p => { window.location.hash = p; };
  if (!PAGES[page]) return <Landing start={() => go("dashboard")} />;

  const add = item => { setItems(list => [item, ...list]); go("vault"); };
  const update = (id, changes) => setItems(list => list.map(i => i.id === id ? { ...i, ...changes } : i));
  const remove = id => window.confirm("Delete this capsule?") && setItems(list => list.filter(i => i.id !== id));

  return (
    <div className="page">
      <header className="nav">
        <Logo />
        <nav>{Object.entries(PAGES).map(([k, label]) =>
          <a key={k} href={"#" + k} className={page === k ? "on" : ""}>{label}</a>)}</nav>
        <button className="btn" onClick={() => go("new")}>Create capsule</button>
      </header>
      <main className="screen">
        {page === "dashboard" && <Dashboard items={items} go={go} />}
        {page === "new" && <NewCapsule add={add} />}
        {page === "vault" && <Vault items={items} update={update} remove={remove} />}
        {page === "insights" && <Insights items={items} />}
      </main>
    </div>
  );
}