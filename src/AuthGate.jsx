import { useEffect, useState } from "react";
import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut } from "firebase/auth";
import { auth } from "./firebase.js";

// Without Firebase settings the app opens with no login
export default function AuthGate({ children }) {
  const [user, setUser] = useState(undefined);
  const [error, setError] = useState("");
  useEffect(() => auth ? onAuthStateChanged(auth, setUser) : undefined, []);
  if (!auth) return children;
  if (user === undefined) return <p>Loading…</p>;
  if (user) return <>{children}<button className="btn" style={{ position: "fixed", right: 12, top: 12, zIndex: 20 }} onClick={() => signOut(auth)}>Sign out</button></>;
  return (
    <div style={{ minHeight: "100vh", display: "grid", placeContent: "center", justifyItems: "center", gap: 16 }}>
      <img src="/favicon.svg" alt="" width="72" />
      <h1>TimeBridge</h1>
      <button className="btn" onClick={() => signInWithPopup(auth, new GoogleAuthProvider()).catch(e => setError(e.message))}>Continue with Google</button>
      <p>{error}</p>
    </div>
  );
}
