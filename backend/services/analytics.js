const todayISO = () => new Date().toLocaleDateString("en-CA");

const daysBetween = (fromISO, toISO) =>
  Math.round((new Date(toISO + "T00:00:00") - new Date(fromISO + "T00:00:00")) / 864e5);

const avg = nums => (nums.length ? Math.round(nums.reduce((a, b) => a + b, 0) / nums.length) : null);

export function computeAccuracy(list) {
  const done = list.filter(i => i.status !== "pending");
  if (!done.length) return null;
  const score = done.reduce(
    (s, i) => s + (i.status === "achieved" ? 1 : i.status === "partial" ? 0.5 : 0),
    0
  );
  return Math.round((score / done.length) * 100);
}

export function computeAnalytics(capsules = [], today = todayISO()) {
  const total = capsules.length;
  const sealedItems = capsules.filter(c => c.status === "pending");
  const achievedItems = capsules.filter(c => c.status === "achieved");
  const partialItems = capsules.filter(c => c.status === "partial");
  const missedItems = capsules.filter(c => c.status === "missed");
  const reviewedItems = [...achievedItems, ...partialItems, ...missedItems];

  const overdueItems = sealedItems
    .filter(c => c.targetDate && daysBetween(today, c.targetDate) < 0)
    .map(c => ({
      id: c.id,
      title: c.title,
      category: c.category || "Other",
      targetDate: c.targetDate,
      daysOverdue: Math.abs(daysBetween(today, c.targetDate)),
      confidence: Number(c.confidence) || 0,
      rescheduledCount: Number(c.rescheduledCount) || 0
    }))
    .sort((a, b) => b.daysOverdue - a.daysOverdue);

  const dueSoonItems = sealedItems
    .filter(c => {
      if (!c.targetDate) return false;
      const d = daysBetween(today, c.targetDate);
      return d >= 0 && d <= 14;
    })
    .map(c => ({
      id: c.id,
      title: c.title,
      category: c.category || "Other",
      targetDate: c.targetDate,
      daysLeft: daysBetween(today, c.targetDate)
    }))
    .sort((a, b) => a.daysLeft - b.daysLeft);

  const upcoming = sealedItems
    .filter(c => c.targetDate && daysBetween(today, c.targetDate) >= 0)
    .sort((a, b) => a.targetDate.localeCompare(b.targetDate))
    .slice(0, 5)
    .map(c => ({
      id: c.id,
      title: c.title,
      category: c.category || "Other",
      targetDate: c.targetDate,
      daysLeft: daysBetween(today, c.targetDate),
      confidence: Number(c.confidence) || 0
    }));

  const accuracy = computeAccuracy(capsules);
  const promiseRate = reviewedItems.length
    ? Math.round(((achievedItems.length + partialItems.length * 0.5) / reviewedItems.length) * 100)
    : null;

  const avgConfidenceAll = avg(capsules.map(c => Number(c.confidence) || 0));
  const avgConfidenceAchieved = avg(achievedItems.map(c => Number(c.confidence) || 0));
  const avgConfidenceMissed = avg(missedItems.map(c => Number(c.confidence) || 0));
  const avgConfidencePending = avg(sealedItems.map(c => Number(c.confidence) || 0));

  let calibrationInsight = "Review a few capsules to measure how accurate your confidence is.";
  let calibrationGap = null;
  if (reviewedItems.length > 0 && avgConfidenceAll !== null && accuracy !== null) {
    calibrationGap = avgConfidenceAll - accuracy;
    if (calibrationGap >= 20) {
      calibrationInsight = `You tend to be overconfident by ~${calibrationGap}%. Try cutting your target scope in half or adding a buffer.`;
    } else if (calibrationGap <= -20) {
      calibrationInsight = `You underestimate yourself by ~${Math.abs(calibrationGap)}%. You are more capable than you give yourself credit for.`;
    } else {
      calibrationInsight = "Your self-confidence closely matches your real follow-through.";
    }
  } else if (avgConfidencePending !== null && avgConfidencePending >= 85 && sealedItems.length > 0) {
    calibrationInsight = `Average confidence on sealed promises is ${avgConfidencePending}%. Watch out for optimism bias—list concrete obstacles early.`;
  }

  const totalReschedules = capsules.reduce((s, c) => s + (Number(c.rescheduledCount) || 0), 0);
  const vagueItems = sealedItems.filter(c => !(c.assumptions || "").trim());
  const longHorizonItems = sealedItems.filter(c => c.targetDate && daysBetween(today, c.targetDate) > 180);

  // Category breakdown
  const catMap = new Map();
  for (const c of capsules) {
    const key = c.category || "Other";
    if (!catMap.has(key)) catMap.set(key, []);
    catMap.get(key).push(c);
  }
  const categories = [...catMap.entries()]
    .map(([name, list]) => {
      const catOverdue = list.filter(i => i.status === "pending" && i.targetDate && daysBetween(today, i.targetDate) < 0).length;
      return {
        name,
        total: list.length,
        sealed: list.filter(i => i.status === "pending").length,
        overdue: catOverdue,
        achieved: list.filter(i => i.status === "achieved").length,
        partial: list.filter(i => i.status === "partial").length,
        missed: list.filter(i => i.status === "missed").length,
        accuracy: computeAccuracy(list),
        avgConfidence: avg(list.map(i => Number(i.confidence) || 0))
      };
    })
    .sort((a, b) => b.total - a.total);

  // Procrastination risk score (0 = low risk, 100 = high risk)
  const signals = [];
  let riskScore = 0;

  if (overdueItems.length > 0) {
    riskScore += Math.min(40, overdueItems.length * 18);
    signals.push(`${overdueItems.length} promise${overdueItems.length > 1 ? "s are" : " is"} past due and still unreviewed.`);
  }
  if (totalReschedules > 0) {
    riskScore += Math.min(25, totalReschedules * 8);
    signals.push(`You have postponed deadlines ${totalReschedules} time${totalReschedules > 1 ? "s" : ""}.`);
  }
  if (missedItems.length > 0) {
    const missRatio = missedItems.length / Math.max(1, reviewedItems.length);
    riskScore += Math.round(missRatio * 25);
    signals.push(`${missedItems.length} reviewed promise${missedItems.length > 1 ? "s were" : " was"} missed.`);
  }
  if (vagueItems.length > 0) {
    riskScore += Math.min(15, vagueItems.length * 5);
    signals.push(`${vagueItems.length} sealed promise${vagueItems.length > 1 ? "s lack" : " lacks"} "why / thoughts" context—harder to diagnose later.`);
  }
  if (avgConfidencePending !== null && avgConfidencePending >= 90 && sealedItems.length >= 2) {
    riskScore += 10;
    signals.push(`Very high average confidence (${avgConfidencePending}%) can mask hidden obstacles.`);
  }
  if (longHorizonItems.length > 0) {
    signals.push(`${longHorizonItems.length} goal${longHorizonItems.length > 1 ? "s are" : " is"} over 6 months away—add smaller weekly milestones.`);
  }
  if (!signals.length && total > 0) {
    signals.push("No procrastination red flags right now. Keep reviewing promises on time.");
  }

  riskScore = Math.min(100, riskScore);
  const riskLevel = riskScore >= 60 ? "High" : riskScore >= 30 ? "Moderate" : "Low";

  const missedPatterns = [...missedItems, ...partialItems]
    .slice(0, 8)
    .map(c => ({
      title: c.title,
      category: c.category || "Other",
      status: c.status,
      confidence: Number(c.confidence) || 0,
      rescheduledCount: Number(c.rescheduledCount) || 0,
      assumptions: c.assumptions || "",
      actualOutcome: c.actualOutcome || ""
    }));

  const voiceCreated = capsules.filter(c => c.source === "voice").length;

  return {
    today,
    totals: {
      total,
      sealed: sealedItems.length,
      overdue: overdueItems.length,
      dueSoon: dueSoonItems.length,
      achieved: achievedItems.length,
      partial: partialItems.length,
      missed: missedItems.length,
      reviewed: reviewedItems.length,
      totalReschedules,
      voiceCreated
    },
    accuracy,
    promiseRate,
    confidenceCalibration: {
      avgAll: avgConfidenceAll,
      avgAchieved: avgConfidenceAchieved,
      avgMissed: avgConfidenceMissed,
      avgPending: avgConfidencePending,
      gap: calibrationGap,
      insight: calibrationInsight
    },
    procrastination: {
      score: riskScore,
      level: riskLevel,
      signals
    },
    categories,
    overdueItems,
    dueSoonItems,
    upcoming,
    missedPatterns
  };
}
