import { auth } from "./firebase.js";
const API_ROOT = import.meta.env.VITE_API_URL || "http://localhost:5000";

let visitorId = localStorage.getItem("visitorId");
if (!visitorId) localStorage.setItem("visitorId", (visitorId = crypto.randomUUID()));
const authHeaders = async () => ({
  "X-Visitor-Id": visitorId,
  ...(auth?.currentUser && { Authorization: "Bearer " + await auth.currentUser.getIdToken() })
});

async function request(path, method = "GET", body) {
  const res = await fetch(API_ROOT + path, {
    method,
    headers: { ...(await authHeaders()), ...(body !== undefined && { "Content-Type": "application/json" }) },
    body: body !== undefined ? JSON.stringify(body) : undefined
  }).catch(() => {
    throw new Error("Cannot reach the backend. Is it running on port 5000?");
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}

// Capsules
export const getCapsules = () => request("/api/capsules");
export const createCapsule = capsule => request("/api/capsules", "POST", capsule);
export const reviewCapsule = (id, review) => request("/api/capsules/" + encodeURIComponent(id), "PATCH", review);
export const postponeCapsule = (id, payload) => request("/api/capsules/" + encodeURIComponent(id), "PATCH", payload);
export const deleteCapsule = id => request("/api/capsules/" + encodeURIComponent(id), "DELETE");

// Personal Analytics
export const getAnalytics = () => request("/api/analytics");

// AI & Voice Agent
export const getAiStatus = () => request("/api/ai/status");
export const saveAiKeys = payload => request("/api/ai/keys", "POST", payload);
export const askAi = (path, body) => request("/api/ai/" + path, "POST", body);
export const getChatHistory = () => request("/api/ai/chat/history");
export const clearChatHistory = () => request("/api/ai/chat/history", "DELETE");
export const sendChat = (text, history = [], speak = false) =>
  request("/api/ai/chat", "POST", { text, history, speak, languageCode: localStorage.getItem("lang") || "en-IN" });

export async function sendVoice(blob) {
  const mime = (blob.type || "audio/webm").split(";")[0].trim() || "audio/webm";
  const res = await fetch(API_ROOT + "/api/ai/voice", {
    method: "POST",
    headers: { ...(await authHeaders()), "Content-Type": mime },
    body: blob
  }).catch(() => {
    throw new Error("Cannot reach the backend. Is it running on port 5000?");
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Voice request failed");
  return data;
}

export const askSarvam = (path, body = {}) => request("/api/sarvam/" + path, "POST", body);
export async function scanFile(file, language) {
  const res = await fetch(`${API_ROOT}/api/sarvam/scan?language=${language}`, {
    method: "POST", headers: { ...(await authHeaders()), "Content-Type": file.type }, body: file
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Scan failed");
  return data;
}

export const askCoach = (path, body) => request("/api/coach/" + path, "POST", body);
