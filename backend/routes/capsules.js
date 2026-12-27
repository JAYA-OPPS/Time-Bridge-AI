import { Router } from "express";
import { randomUUID } from "node:crypto";
import * as db from "../db.js";

const router = Router();
const VALID_CATEGORIES = ["Technology", "Personal", "Career", "Society", "Other"];
const VALID_STATUSES = ["achieved", "partial", "missed"];
const text = v => typeof v === "string" && v.trim() !== "";
const validDate = v => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
const missing = res => res.status(404).json({ error: "Capsule not found" });

router.get("/", (req, res) => res.json(db.all()));

router.get("/:id", (req, res) => {
  const found = db.get(req.params.id);
  return found ? res.json(found) : missing(res);
});

export function createCapsule(body, source = "manual") {
  const {
    title,
    category = "Other",
    statement,
    assumptions = "",
    confidence = 70,
    targetDate
  } = body ?? {};

  if (!text(title) || !text(statement) || !validDate(targetDate)) {
    return { error: "Valid title, statement and targetDate (YYYY-MM-DD) are required" };
  }

  const conf = Number(confidence);
  if (!Number.isFinite(conf) || conf < 0 || conf > 100) {
    return { error: "Confidence must be a number from 0 to 100" };
  }

  if (typeof assumptions !== "string") {
    return { error: "Assumptions must be text" };
  }

  const safeCategory = VALID_CATEGORIES.includes(category) ? category : "Other";

  const capsule = {
    id: `TB-${randomUUID()}`,
    title: title.trim().slice(0, 120),
    category: safeCategory,
    statement: statement.trim().slice(0, 2000),
    assumptions: assumptions.trim().slice(0, 1500),
    confidence: Math.round(conf),
    targetDate,
    createdAt: new Date().toISOString(),
    status: "pending",
    actualOutcome: "",
    evidence: "",
    source: source === "voice" ? "voice" : "manual",
    rescheduledCount: 0,
    revisions: []
  };

  db.put(capsule);
  return { capsule };
}

router.post("/", (req, res) => {
  const { capsule, error } = createCapsule(req.body, "manual");
  return error ? res.status(400).json({ error }) : res.status(201).json(capsule);
});

router.patch("/:id", (req, res) => {
  const item = db.get(req.params.id);
  if (!item) return missing(res);

  const { status, actualOutcome, evidence = "", targetDate, reason = "", assumptions } = req.body ?? {};

  // Mode 1: Postpone / reschedule target date (tracks procrastination count!)
  if (targetDate !== undefined && status === undefined) {
    if (!validDate(targetDate)) {
      return res.status(400).json({ error: "Provide a valid targetDate (YYYY-MM-DD)" });
    }
    const previousDate = item.targetDate;
    if (previousDate !== targetDate) {
      const revisions = Array.isArray(item.revisions) ? item.revisions : [];
      revisions.push({
        from: previousDate,
        to: targetDate,
        reason: typeof reason === "string" ? reason.trim().slice(0, 500) : "",
        at: new Date().toISOString()
      });
      item.targetDate = targetDate;
      item.rescheduledCount = (Number(item.rescheduledCount) || 0) + 1;
      item.revisions = revisions;
    }
    if (typeof assumptions === "string" && assumptions.trim()) {
      item.assumptions = assumptions.trim().slice(0, 1500);
    }
    db.put(item);
    return res.json(item);
  }

  // Mode 2: Review outcome
  if (!VALID_STATUSES.includes(status) || !text(actualOutcome) || typeof evidence !== "string") {
    return res.status(400).json({ error: "Invalid review. Provide status, actualOutcome, and optional evidence." });
  }

  Object.assign(item, {
    status,
    actualOutcome: actualOutcome.trim().slice(0, 2000),
    evidence: evidence.trim().slice(0, 1000),
    reviewedAt: new Date().toISOString()
  });
  db.put(item);
  return res.json(item);
});

router.delete("/:id", (req, res) =>
  db.remove(req.params.id) ? res.json({ message: "Capsule deleted" }) : missing(res)
);

export default router;
