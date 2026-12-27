import { Router } from "express";
import * as db from "../db.js";
import { computeAnalytics } from "../services/analytics.js";

const router = Router();

router.get("/", (req, res) => {
  res.json(computeAnalytics(db.all()));
});

export default router;
