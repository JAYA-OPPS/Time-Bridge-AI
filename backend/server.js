import express from "express";
import cors from "cors";
import capsules from "./routes/capsules.js";
import analytics from "./routes/analytics.js";
import ai from "./routes/ai.js";
import sarvam from "./routes/sarvam.js";
import { requireUser } from "./auth.js";
import { getProviderStatus } from "./services/aiProviders.js";

import coach from "./routes/coach.js";

const app = express();
app.set("trust proxy", 1);
const PORT = Number(process.env.PORT) || 5000;
const extraOrigins = (process.env.CORS_ORIGIN || "")
  .split(",")
  .map(s => s.trim())
  .filter(Boolean);
const allowedOrigins = new Set(["http://localhost:5173", "http://127.0.0.1:5173", ...extraOrigins]);

app.use(
  cors({
    origin(origin, cb) {
      if (!origin || allowedOrigins.has(origin)) return cb(null, true);
      return cb(new Error("Blocked by CORS"));
    }
  })
);
app.use(express.json({ limit: "256kb" }));

app.get("/", (req, res) => res.json({ message: "Time Bridge backend is running", ai: getProviderStatus() }));
app.get("/api/health", (req, res) => res.json({ ok: true, ai: getProviderStatus() }));
app.use("/api", (req, res, next) => (req.path === "/health" ? next() : requireUser(req, res, next)));
app.use("/api/capsules", capsules);
app.use("/api/coach", coach);
app.use("/api/sarvam", sarvam);
app.use("/api/analytics", analytics);
app.use("/api/ai", ai);

app.use((err, req, res, _next) => {
  console.error(err);
  const status = err.status || 500;
  res.status(status).json({ error: status < 500 ? err.message : "Internal server error" });
});

app.listen(PORT, "0.0.0.0", () => {
  const status = getProviderStatus();
  console.log(`Time Bridge backend running at http://localhost:${PORT}`);
  console.log(`AI reasoning: ${status.activeReasoning} | Voice: ${status.activeVoice}`);
});
