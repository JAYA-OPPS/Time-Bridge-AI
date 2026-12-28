import express from "express";
import { callReasoning } from "../services/aiProviders.js";

const router = express.Router();

router.post("/predict", async (req, res) => {
  const { title, statement, assumptions, category, targetDate } = req.body ?? {};
  if (!title || !statement || !targetDate) return res.status(400).json({ error: "Fill in title, promise and date" });
  const r = await fetch("https://api.sarvam.ai/v2/systemone", {
    method: "POST",
    headers: { "api-subscription-key": process.env.SARVAM_API_KEY?.trim() || "", "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "sarvam-prism",
      state: { today: new Date().toISOString().slice(0, 10), title, statement, assumptions, category, targetDate },
      questions: { keep: { type: "noul", instructions: "Will this promise be fulfilled by the target date?" } }
    }),
    signal: AbortSignal.timeout(30000)
  });
  const p = (await r.json().catch(() => ({})))?.answers?.keep?.noul;
  if (!r.ok || typeof p !== "number") return res.status(424).json({ error: "Prediction unavailable" });
  res.json({ confidence: Math.round(p * 100) });
});

router.post("/roadmap", async (req, res) => {
  const goal = String(req.body?.goal || "").trim().slice(0, 1500);
  if (!goal) return res.status(400).json({ error: "Describe your goal or confusion" });
  const result = await callReasoning(
    `You are a career and goal mentor. If the person is confused between options, compare at most 3 fairly and suggest a small experiment for each. Then give a roadmap: this week, this month, 3 months. End with one question. Do not promise jobs or salaries. Under 250 words. Reply in the language with code ${String(req.body?.language || "en-IN").slice(0, 6)}.`,
    goal, { maxTokens: 2000 });
  if (!result?.text) return res.status(424).json({ error: "The AI is unavailable. Try again." });
  res.json({ text: result.text });
});

export default router;
