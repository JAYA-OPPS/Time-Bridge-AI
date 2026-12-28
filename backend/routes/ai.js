import express from "express";
import * as db from "../db.js";
import { createCapsule } from "./capsules.js";
import { computeAnalytics } from "../services/analytics.js";
import {
  buildLocalSummary,
  buildLocalTips,
  callReasoning,
  getProviderStatus,
  runAgentTurn,
  synthesizeSpeech,
  transcribeAudio
} from "../services/aiProviders.js";

const router = express.Router();
const todayISO = () => new Date().toLocaleDateString("en-CA");

// Shows which AI providers are configured (never returns secret keys)
router.get("/status", (req, res) => {
  res.json(getProviderStatus());
});

// Deep drawback + anti-procrastination coaching for a single capsule
router.post("/tips/:id", async (req, res) => {
  const capsule = db.get(req.params.id);
  if (!capsule) return res.status(404).json({ error: "Capsule not found" });

  const allCapsules = db.all();
  const analytics = computeAnalytics(allCapsules);

  const system =
    "You are Time Bridge, an honest, warm anti-procrastination coach. " +
    "Compare what the user promised and felt back in the day with where they are now. " +
    "Specifically explain: (1) Why this goal might be stalling or why it was missed (drawbacks & blind spots), " +
    "(2) How realistic it is based on their past thoughts and confidence, " +
    "(3) 3 to 5 tiny, concrete next steps to break procrastination today, " +
    "(4) A suggested revised checkpoint date if needed. Keep it under 220 words.";

  const payload = JSON.stringify({
    today: todayISO(),
    capsule,
    userAnalyticsSummary: {
      total: analytics.totals.total,
      overdue: analytics.totals.overdue,
      accuracy: analytics.accuracy,
      procrastinationRisk: analytics.procrastination,
      confidenceCalibration: analytics.confidenceCalibration
    }
  });

  const aiResult = await callReasoning(system, payload, { maxTokens: 1600 });
  return res.json(aiResult || buildLocalTips(capsule, analytics));
});

// Cross-capsule personal analytics summary & next-step roadmap
router.post("/summary", async (req, res) => {
  const list = db.all();
  if (!list.length) {
    return res.json({ text: "Create a capsule first (or ask the voice agent to seal one).", provider: "local", model: "heuristic-analytics" });
  }

  const analytics = computeAnalytics(list);
  const system =
    "You are Time Bridge, a personal self-awareness and anti-procrastination analyst. " +
    "Summarise this person's time capsules in under 230 words. Cover: " +
    "(1) Progress and promise-keeping rate, " +
    "(2) Recurring procrastination patterns, postponement habits, or optimism bias (compare confidence vs actual outcomes), " +
    "(3) Which promises are at risk right now, " +
    "(4) The top 3 concrete actions to take this week.";

  const payload = JSON.stringify({
    today: todayISO(),
    analytics,
    capsules: list.slice(0, 30)
  });

  const aiResult = await callReasoning(system, payload, { maxTokens: 1800 });
  return res.json(aiResult || buildLocalSummary(analytics));
});

// Persistent continuous conversation history
router.get("/chat/history", (req, res) => {
  res.json(db.getChatHistory(40));
});

router.delete("/chat/history", (req, res) => {
  db.clearChatHistory();
  res.json({ message: "Conversation cleared" });
});

async function handleAgentTurn(userText, clientHistory, languageCode = "en-IN", wantTts = false) {
  const capsules = db.all();
  const analytics = computeAnalytics(capsules);
  const persisted = db.getChatHistory(12);
  const history = Array.isArray(clientHistory) && clientHistory.length ? clientHistory : persisted;

  const turn = await runAgentTurn({ userText, history, capsules, analytics, languageCode });
  let reply = turn.reply;
  let created = false;
  let createdCapsule = null;

  if (turn.capsule) {
    const result = createCapsule(turn.capsule, "voice");
    if (result.error) {
      reply = `${reply} (Couldn't seal it yet: ${result.error})`;
    } else {
      created = true;
      createdCapsule = result.capsule;
    }
  }

  // Persist both turns so continuous voice & text chat remembers context
  db.addChatMessage("user", userText);
  db.addChatMessage("assistant", reply, {
    provider: turn.provider,
    created,
    capsuleTitle: createdCapsule?.title || null
  });

  let audio = null;
  if (wantTts && process.env.SARVAM_API_KEY?.trim()) {
    try {
      audio = await synthesizeSpeech(reply, languageCode);
    } catch (e) {
      console.warn("TTS failed (will fall back to browser speech):", e.message);
    }
  }

  return {
    heard: userText,
    reply,
    audio,
    created,
    capsule: createdCapsule,
    provider: turn.provider,
    model: turn.model || null,
    languageCode
  };
}

// Text turn (also used by browser SpeechRecognition fallback when SARVAM_API_KEY isn't set!)
router.post("/chat", async (req, res) => {
  const { text, history, languageCode = "en-IN", speak = false } = req.body ?? {};
  if (typeof text !== "string" || !text.trim()) {
    return res.status(400).json({ error: "Please enter or speak a message." });
  }
  const result = await handleAgentTurn(text.trim().slice(0, 1500), history, languageCode, Boolean(speak));
  res.json(result);
});

// Full Sarvam voice pipeline: Speech-to-Text -> Multi-turn Agent -> Capsule Creation -> Text-to-Speech
router.post("/voice", express.raw({ type: "audio/*", limit: "10mb" }), async (req, res) => {
  if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
    return res.status(400).json({ error: "No audio received. Please try speaking again." });
  }

  const heard = await transcribeAudio(req.body, req.headers["content-type"]);
  const transcript = String(heard?.transcript || "").trim();
  if (!transcript) {
    return res.status(400).json({ error: "I didn't catch that. Please try again." });
  }

  const result = await handleAgentTurn(transcript, null, heard.language_code || "en-IN", true);
  res.json(result);
});

export default router;
