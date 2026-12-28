import { createRemoteJWKSet, jwtVerify } from "jose";
import { AsyncLocalStorage } from "node:async_hooks";

export const userStore = new AsyncLocalStorage();
const hits = new Map();

// No login: each browser sends its own random ID, so data stays separate
const keys = createRemoteJWKSet(new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"));

export async function requireUser(req, res, next) {
  const project = process.env.FIREBASE_PROJECT_ID;
  let id = String(req.headers["x-visitor-id"] || "");
  if (project) {
    try {
      const token = (req.headers.authorization || "").replace("Bearer ", "");
      const { payload } = await jwtVerify(token, keys, { audience: project, issuer: `https://securetoken.google.com/${project}` });
      return start(payload.sub);
    } catch {
      return res.status(401).json({ error: "Please sign in again." });
    }
  }
  if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ error: "Please refresh the page." });
  return start(id);

  function start(id) {
  // Protect your API credits: 40 AI calls per user per hour
  if (req.method === "POST" && /^\/(ai|sarvam|coach)/.test(req.path)) {
    const recent = (hits.get(req.ip) || []).filter(t => Date.now() - t < 36e5);
    if (recent.length >= 40) return res.status(429).json({ error: "Hourly AI limit reached." });
    hits.set(req.ip, [...recent, Date.now()]);
  }
  userStore.run(id, next);
  }
}
