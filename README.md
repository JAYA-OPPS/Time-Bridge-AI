# Time Bridge

Personal anti-procrastination analytics app with time capsules, AI drawback coaching, and a continuous voice agent powered by **Express.js + SQLite + Sarvam AI + Google Gemini (free tier)**.

Needs **Node.js 22.13+**.

## 1. Add your AI API keys using Notepad
Open `backend\.env` in Notepad (if it doesn't exist, copy `backend\.env.example` to `backend\.env`) and paste your own keys:

```env
# Sarvam AI (recommended for voice STT/TTS & multilingual coach)
# https://dashboard.sarvam.ai
SARVAM_API_KEY=your_sarvam_key_here

# Google Gemini (FREE tier for extra reasoning, summaries & voice fallback)
# https://aistudio.google.com/apikey
GEMINI_API_KEY=your_free_gemini_key_here

# Optional: Anthropic Claude
# https://console.anthropic.com
ANTHROPIC_API_KEY=
```

> **Note:** Never commit or share `backend/.env`. Even before you add keys, Time Bridge runs cleanly with a built-in **local analytics engine** and **browser voice fallback**.

## 2. Run the app (two terminals)

**Terminal 1 — Backend (Express.js on port 5000):**
```powershell
cd backend
npm install
npm run dev
```

**Terminal 2 — Frontend (Vite + React on port 5173):**
```powershell
npm install
npm run dev
```

Open **http://localhost:5173**.

## Key Backend Endpoints
| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Server health & active AI engines |
| `GET` | `/api/capsules` | List all time capsules |
| `POST` | `/api/capsules` | Seal a new capsule |
| `PATCH` | `/api/capsules/:id` | Review outcome **or** postpone `targetDate` (tracks delay count) |
| `DELETE` | `/api/capsules/:id` | Delete a capsule |
| `GET` | `/api/analytics` | Procrastination risk score, confidence calibration, overdue & category stats |
| `GET` | `/api/ai/status` | Shows which AI providers are configured (no secrets leaked) |
| `POST` | `/api/ai/tips/:id` | AI drawback analysis & concrete next steps for a capsule |
| `POST` | `/api/ai/summary` | Cross-capsule personal analytics summary |
| `POST` | `/api/ai/voice` | Sarvam STT → Multi-turn Agent (can create capsules) → Sarvam TTS |
| `POST` | `/api/ai/chat` | Text/browser-speech turn with persistent conversation history |
| `GET`/`DELETE` | `/api/ai/chat/history` | Read or clear conversation memory |
