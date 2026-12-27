import { AsyncLocalStorage } from "node:async_hooks";

export const userStore = new AsyncLocalStorage();
const hits = new Map();

// No login: each browser sends its own random ID, so data stays separate
export function requireUser(req, res, next) {
  const id = String(req.headers["x-visitor-id"] || "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ error: "Please refresh the page." });
  // Protect your API credits: 40 AI calls per user per hour
  if (req.method === "POST" && /^\/(ai|sarvam)/.test(req.path)) {
    const recent = (hits.get(req.ip) || []).filter(t => Date.now() - t < 36e5);
    if (recent.length >= 40) return res.status(429).json({ error: "Hourly AI limit reached." });
    hits.set(req.ip, [...recent, Date.now()]);
  }
  userStore.run(id, next);
}
