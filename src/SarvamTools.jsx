import { useState } from "react";
import { askSarvam, askCoach, scanFile, createCapsule } from "./api.js";

const LANGS = { "en-IN": "English", "hi-IN": "Hindi", "bn-IN": "Bengali", "ta-IN": "Tamil", "te-IN": "Telugu",
  "kn-IN": "Kannada", "ml-IN": "Malayalam", "mr-IN": "Marathi", "gu-IN": "Gujarati", "pa-IN": "Punjabi", "od-IN": "Odia" };

export default function SarvamTools({ items }) {
  const [language, setLanguage] = useState(localStorage.getItem("lang") || "en-IN");
  const [output, setOutput] = useState("");
  const [lines, setLines] = useState([]);
  const [date, setDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [pick, setPick] = useState("");
  const [goal, setGoal] = useState("");

  const run = async task => {
    setBusy(true);
    try { await task(); } catch (e) { setOutput(e.message); }
    setBusy(false);
  };
  const show = async text =>
    setOutput(language === "en-IN" ? text : (await askSarvam("translate", { text, language })).text);

  return (
    <section style={{ display: "grid", gap: 12, marginTop: 24 }}>
      <h2>Sarvam tools</h2>
      <label>Coach language (used for chat, roadmaps and tool answers){" "}
        <select value={language} onChange={e => { setLanguage(e.target.value); localStorage.setItem("lang", e.target.value); }}>
          {Object.entries(LANGS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </label>

      <label>Career or goal confusion?
        <textarea rows="3" value={goal} onChange={e => setGoal(e.target.value)} placeholder="e.g. Should I learn web development or data science?" />
      </label>
      <button className="btn" disabled={busy || !goal.trim()} onClick={() => run(async () =>
        setOutput((await askCoach("roadmap", { goal, language })).text))}>Make my roadmap</button>

      <select value={pick} onChange={e => setPick(e.target.value)}>
        <option value="">Choose a capsule</option>
        {items.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
      </select>
      <button className="btn" disabled={busy || !pick} onClick={() => run(async () => {
        const { probability } = await askSarvam("odds/" + pick);
        await show(`Chance you keep this promise: ${Math.round(probability * 100)}%`);
      })}>Check my odds (Prism)</button>

      <button className="btn" disabled={busy} onClick={() => run(async () => show((await askSarvam("weekly")).text))}>
        Plan my week (Token Factory)
      </button>

      <label>Scan a to-do list (Document AI){" "}
        <input type="file" accept="image/jpeg,image/png,application/pdf" disabled={busy}
          onChange={e => e.target.files[0] && run(async () => setLines((await scanFile(e.target.files[0], language)).lines))} />
      </label>
      {lines.length > 0 && <label>Target date <input type="date" value={date} onChange={e => setDate(e.target.value)} /></label>}
      {lines.map((line, i) => (
        <button className="btn" key={i} disabled={busy || !date} onClick={() => run(async () => {
          await createCapsule({ title: line, statement: line, targetDate: date });
          setLines(all => all.filter((_, n) => n !== i));
          setOutput("Capsule sealed. Refresh to see it in your Vault.");
        })}>Seal: {line}</button>
      ))}

      {busy && <p>Working…</p>}
      {output && <p style={{ whiteSpace: "pre-wrap" }}>{output}</p>}
    </section>
  );
}
