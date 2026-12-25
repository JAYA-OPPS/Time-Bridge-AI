import { Router } from "express";
import { readFile, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";

const router = Router();
const file = new URL("../data/capsules.json", import.meta.url);

// One operation at a time, so writes don't overwrite each other.
let queue = Promise.resolve();
function withData(operation) {
  const result = queue.then(async () => operation(JSON.parse(await readFile(file, "utf8"))));
  queue = result.catch(() => {});
  return result;
}
const save = data => writeFile(file, JSON.stringify(data, null, 2));
const text = v => typeof v === "string" && v.trim() !== "";
const missing = res => res.status(404).json({ error: "Capsule not found" });

router.get("/", async (req, res) => res.json(await withData(d => d)));

router.get("/:id", async (req, res) => {
  const found = await withData(d => d.find(i => i.id === req.params.id));
  return found ? res.json(found) : missing(res);
});

router.post("/", async (req, res) => {
  const { title, category = "Other", statement, assumptions = "", confidence = 70, targetDate } = req.body ?? {};
  if (!text(title) || !text(statement) || !/^\d{4}-\d{2}-\d{2}$/.test(targetDate) || Number.isNaN(Date.parse(targetDate)))
    return res.status(400).json({ error: "Valid title, statement and targetDate are required" });
  if (typeof confidence !== "number" || !(confidence >= 0 && confidence <= 100))
    return res.status(400).json({ error: "Confidence must be a number from 0 to 100" });
  if (typeof category !== "string" || typeof assumptions !== "string")
    return res.status(400).json({ error: "Category and assumptions must be text" });

  const capsule = {
    id: `TB-${randomUUID()}`, title: title.trim(), category, statement: statement.trim(),
    assumptions, confidence, targetDate, createdAt: new Date().toISOString(),
    status: "pending", actualOutcome: "", evidence: ""
  };
  await withData(d => save([capsule, ...d]));
  res.status(201).json(capsule);
});

router.patch("/:id", async (req, res) => {
  const { status, actualOutcome, evidence = "" } = req.body ?? {};
  if (!["achieved", "partial", "missed"].includes(status) || !text(actualOutcome) || typeof evidence !== "string")
    return res.status(400).json({ error: "Invalid review" });
  const updated = await withData(async d => {
    const item = d.find(i => i.id === req.params.id);
    if (!item) return null;
    Object.assign(item, { status, actualOutcome: actualOutcome.trim(), evidence, reviewedAt: new Date().toISOString() });
    await save(d);
    return item;
  });
  return updated ? res.json(updated) : missing(res);
});

router.delete("/:id", async (req, res) => {
  const deleted = await withData(async d => {
    const rest = d.filter(i => i.id !== req.params.id);
    if (rest.length === d.length) return false;
    await save(rest);
    return true;
  });
  return deleted ? res.json({ message: "Capsule deleted" }) : missing(res);
});

export default router;
