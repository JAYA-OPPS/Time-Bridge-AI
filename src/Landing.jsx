const scrollTo = id => document.getElementById(id).scrollIntoView({ behavior: "smooth" });

export const Logo = () => (
  <a className="logo" href="#home"><img src="/favicon.svg" alt="" width="28" height="28" />Time<em>Bridge</em></a>
);

function Art() {
  const numerals = ["XII","I","II","III","IV","V","VI","VII","VIII","IX","X","XI"];
  return (
    <div className="art">
      <svg viewBox="0 0 600 440" role="img" aria-label="Glowing bridge in front of a clock">
        <defs><radialGradient id="glow"><stop stopColor="#fff1d6"/><stop offset=".3" stopColor="#e879f9" stopOpacity=".7"/><stop offset="1" stopColor="#7c3aed" stopOpacity="0"/></radialGradient></defs>
        <circle cx="330" cy="250" r="200" fill="url(#glow)"/>
        <g fill="none" stroke="#d8a6ff" strokeWidth="4"><circle cx="330" cy="200" r="150"/><circle cx="330" cy="200" r="105" opacity=".4"/>
          <path d="M275 165 L330 200 L395 130" strokeLinecap="round"/></g>
        {numerals.map((n, i) => {
          const a = i * Math.PI / 6;
          return <text key={n} x={330 + 127 * Math.sin(a)} y={208 - 127 * Math.cos(a)} fill="#f0d9ff" fontSize="22" textAnchor="middle">{n}</text>;
        })}
        <path d="M20 390 Q330 130 600 370 L600 405 L520 395 Q330 240 140 395 Z" fill="#240a63" stroke="#e879f9" strokeWidth="3"/>
        <path d="M45 345 Q330 85 590 325" fill="none" stroke="#8b5cf6" strokeWidth="6"/>
        <path d="M45 362 Q330 108 590 345" fill="none" stroke="#3b168c" strokeWidth="38" strokeDasharray="5 18"/>
        <path d="M120 405H540 M180 418H480 M250 431H420" stroke="#f0abfc" strokeWidth="3" opacity=".5"/>
      </svg>
      <i className="photo p1">🌅</i><i className="photo p2">🏔️</i><i className="photo p3">🌷</i>
    </div>
  );
}

const SECTIONS = [
  ["about", "About us", [["A bridge to your future self", "Write down what you believe today, then come back and see what happened."]]],
  ["features", "Features", [["Time capsules", "Save a prediction or memory with a date to revisit it."], ["Honest reviews", "Record the outcome and your evidence."], ["Insights", "See how often you were right."]]],
  ["how", "How it works", [["1. Create", "Write your capsule and pick a date."], ["2. Wait", "It stays in your vault with a countdown."], ["3. Revisit", "Compare your words with reality."]]],
];

export default function Landing({ start }) {
  const cta = <button className="btn" onClick={start}>Get started →</button>;
  return (
    <div className="page">
      <header className="nav">
        <Logo />
        <nav>{[...SECTIONS, ["faq", "FAQ"]].map(([id, t]) => <button key={id} onClick={() => scrollTo(id)}>{t}</button>)}</nav>
        {cta}
      </header>
      <section className="hero">
        <div>
          <h1>Time<em>Bridge</em></h1>
          <h2>Connect Today,<br/>Revisit <em>Tomorrow.</em></h2>
          <p>Create your time capsule, store your memories, and relive them anytime in the future.</p>
          {cta}
        </div>
        <Art />
      </section>
      {SECTIONS.map(([id, title, cards]) => (
        <section key={id} id={id} className="band">
          <h3>{title}</h3>
          <div className="grid">{cards.map(([h, t]) => <article key={h} className="card"><h4>{h}</h4><p>{t}</p></article>)}</div>
        </section>
      ))}
      <section id="faq" className="band">
        <h3>FAQ</h3>
        <details className="card"><summary>Where is my data kept?</summary><p>In a SQLite database on this computer. AI features send capsule text and voice to the AI providers.</p></details>
        <details className="card"><summary>Can I review before the date?</summary><p>Yes, you can record an outcome at any time.</p></details>
      </section>
    </div>
  );
}
