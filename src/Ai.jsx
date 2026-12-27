import { useCallback, useEffect, useRef, useState } from "react";
import { askAi, clearChatHistory, getChatHistory, saveAiKeys, sendChat, sendVoice } from "./api.js";

const PROVIDER_LABEL = {
  gemini: "Gemini AI",
  anthropic: "Claude AI",
  sarvam: "Sarvam AI",
  local: "Local analytics"
};

export function AiButton({ path, label }) {
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    try {
      const data = await askAi(path);
      setResult({ text: data.text, provider: data.provider || "local" });
    } catch (e) {
      setResult({ text: e.message, error: true });
    }
    setBusy(false);
  };

  return (
    <div className="ai-block">
      <button type="button" className="link ai" onClick={run} disabled={busy}>
        {busy ? "Analyzing…" : "✦ " + label}
      </button>
      {result && (
        <div className="answer-box" aria-live="polite">
          {!result.error && result.provider && (
            <small className="provider-pill">{PROVIDER_LABEL[result.provider] || result.provider}</small>
          )}
          <p className="answer">{result.text}</p>
        </div>
      )}
    </div>
  );
}

const getSpeechRecognition = () =>
  typeof window !== "undefined" ? window.SpeechRecognition || window.webkitSpeechRecognition : null;

export function VoiceAgent({ aiStatus, onCreated, onConfigure }) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState("idle"); // idle | starting | recording | thinking | speaking
  const [continuous, setContinuous] = useState(true);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [statusNote, setStatusNote] = useState("");

  const recorderRef = useRef(null);
  const recognitionRef = useRef(null);
  const audioRef = useRef(null);
  const continuousRef = useRef(continuous);
  const openRef = useRef(open);
  const endRef = useRef(null);
  const stopRequestedRef = useRef(false);
  const startRef = useRef(null);

  useEffect(() => { continuousRef.current = continuous; }, [continuous]);
  useEffect(() => { openRef.current = open; }, [open]);

  // Load persisted conversation once
  useEffect(() => {
    getChatHistory()
      .then(list => {
        if (Array.isArray(list)) setMessages(list);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, open, statusNote]);

  const stopAllMedia = useCallback(() => {
    stopRequestedRef.current = true;
    const r = recorderRef.current;
    if (r && r.state === "recording") {
      r.onstop = null;
      r.stop();
      r.stream?.getTracks().forEach(t => t.stop());
    }
    recorderRef.current = null;

    if (recognitionRef.current) {
      try { recognitionRef.current.stop(); } catch { /* already stopped */ }
      recognitionRef.current = null;
    }

    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    setState("idle");
    setStatusNote("");
  }, []);

  useEffect(() => () => stopAllMedia(), [stopAllMedia]);

  const appendTurn = (userText, assistantText, meta = {}) => {
    setMessages(prev => [
      ...prev,
      { role: "user", content: userText, createdAt: new Date().toISOString() },
      { role: "assistant", content: assistantText, meta, createdAt: new Date().toISOString() }
    ]);
  };

  const maybeContinue = useCallback(() => {
    if (continuousRef.current && openRef.current && !stopRequestedRef.current) {
      setTimeout(() => {
        if (continuousRef.current && openRef.current && !stopRequestedRef.current) {
          startRef.current?.();
        }
      }, 350);
    } else {
      setState("idle");
    }
  }, []);

  const speakResponse = useCallback(
    (text, base64Audio) => {
      if (stopRequestedRef.current) {
        setState("idle");
        return;
      }
      setState("speaking");

      if (base64Audio) {
        const audio = new Audio("data:audio/wav;base64," + base64Audio);
        audioRef.current = audio;
        audio.onended = () => { audioRef.current = null; maybeContinue(); };
        audio.onerror = () => { audioRef.current = null; maybeContinue(); };
        audio.play().catch(() => { audioRef.current = null; setState("idle"); });
        return;
      }

      if (typeof window !== "undefined" && window.speechSynthesis && text) {
        const u = new SpeechSynthesisUtterance(text);
        u.rate = 1.02;
        u.onend = () => maybeContinue();
        u.onerror = () => maybeContinue();
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(u);
        return;
      }

      maybeContinue();
    },
    [maybeContinue]
  );

  const handleAgentReply = useCallback(
    (res, shouldSpeak) => {
      appendTurn(res.heard || "", res.reply, {
        provider: res.provider,
        created: res.created,
        capsuleTitle: res.capsule?.title || null
      });
      if (res.created) onCreated?.();
      if (shouldSpeak) {
        speakResponse(res.reply, res.audio);
      } else {
        setState("idle");
      }
    },
    [onCreated, speakResponse]
  );

  // Browser Web Speech API fallback (works even without SARVAM_API_KEY!)
  const startBrowserSpeech = useCallback(() => {
    const Recognition = getSpeechRecognition();
    if (!Recognition) {
      setStatusNote("Mic speech fallback not supported in this browser. Type below or add SARVAM_API_KEY.");
      setState("idle");
      return;
    }
    try {
      const rec = new Recognition();
      rec.lang = "en-IN";
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      recognitionRef.current = rec;
      setState("recording");
      setStatusNote("Listening (browser voice)…");

      rec.onresult = async event => {
        const transcript = event.results?.[0]?.[0]?.transcript?.trim();
        recognitionRef.current = null;
        if (!transcript) {
          setStatusNote("Didn't catch that. Try again.");
          setState("idle");
          return;
        }
        setState("thinking");
        setStatusNote("Thinking…");
        try {
          const res = await sendChat(transcript, messages.slice(-10), Boolean(aiStatus?.sarvam));
          setStatusNote("");
          handleAgentReply({ ...res, heard: transcript }, true);
        } catch (e) {
          setStatusNote(e.message);
          setState("idle");
        }
      };

      rec.onerror = event => {
        recognitionRef.current = null;
        if (event.error !== "aborted") {
          setStatusNote(
            event.error === "not-allowed"
              ? "Allow microphone access to talk."
              : `Voice error: ${event.error}. Try typing below.`
          );
        }
        setState("idle");
      };

      rec.onend = () => {
        if (recognitionRef.current === rec) {
          recognitionRef.current = null;
          setState(s => (s === "recording" ? "idle" : s));
        }
      };

      rec.start();
    } catch {
      setStatusNote("Could not start microphone. Try typing below.");
      setState("idle");
    }
  }, [aiStatus, handleAgentReply, messages]);

  // Primary Sarvam STT/TTS voice recording
  const startSarvamRecording = useCallback(async () => {
    setState("starting");
    setStatusNote("Opening microphone…");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredTypes = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/mp4"];
      const supported = preferredTypes.find(t => MediaRecorder.isTypeSupported?.(t));
      const r = supported ? new MediaRecorder(stream, { mimeType: supported }) : new MediaRecorder(stream);
      const parts = [];
      let autoStopTimer = null;

      r.ondataavailable = e => { if (e.data.size > 0) parts.push(e.data); };
      r.onstop = async () => {
        if (autoStopTimer) clearTimeout(autoStopTimer);
        stream.getTracks().forEach(t => t.stop());
        recorderRef.current = null;
        if (stopRequestedRef.current) {
          setState("idle");
          setStatusNote("");
          return;
        }
        const blob = new Blob(parts, { type: r.mimeType || "audio/webm" });
        if (blob.size < 200) {
          setStatusNote("Recording was too short. Try again.");
          setState("idle");
          return;
        }
        setState("thinking");
        setStatusNote("Transcribing & thinking…");
        try {
          const res = await sendVoice(blob);
          setStatusNote("");
          handleAgentReply(res, true);
        } catch (e) {
          setStatusNote(e.message);
          setState("idle");
        }
      };

      recorderRef.current = r;
      r.start();
      setState("recording");
      setStatusNote("Listening via Sarvam… tap Stop when done.");
      autoStopTimer = setTimeout(() => {
        if (r.state === "recording") r.stop();
      }, 28000);
    } catch {
      setStatusNote("Allow microphone access to use voice.");
      setState("idle");
    }
  }, [handleAgentReply]);

  const startListening = useCallback(() => {
    stopRequestedRef.current = false;
    setOpen(true);
    if (aiStatus?.sarvam) startSarvamRecording();
    else startBrowserSpeech();
  }, [aiStatus?.sarvam, startBrowserSpeech, startSarvamRecording]);

  useEffect(() => { startRef.current = startListening; }, [startListening]);

  const handleVoiceButton = () => {
    if (state === "recording") {
      if (recorderRef.current?.state === "recording") {
        recorderRef.current.stop();
      } else if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      return;
    }
    if (state === "speaking") {
      stopAllMedia();
      return;
    }
    startListening();
  };

  const submitText = async e => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || state === "thinking") return;
    setDraft("");
    stopRequestedRef.current = false;
    setState("thinking");
    setStatusNote("Thinking…");
    try {
      const res = await sendChat(text, messages.slice(-10), false);
      setStatusNote("");
      handleAgentReply({ ...res, heard: text }, false);
    } catch (err) {
      setStatusNote(err.message);
      setState("idle");
    }
  };

  const resetChat = async () => {
    stopAllMedia();
    try { await clearChatHistory(); } catch { /* ignore if backend unreachable */ }
    setMessages([]);
    setStatusNote("Conversation cleared.");
  };

  const modeBadge = aiStatus?.sarvam
    ? "Sarvam Voice"
    : aiStatus?.gemini
      ? "Browser Voice + Gemini"
      : "Browser Voice (local)";

  return (
    <aside className={"voice" + (open ? " open" : "")}>
      {open && (
        <div className="card voice-panel">
          <div className="voice-head">
            <div>
              <strong>Time Bridge Coach</strong>
              <div className="tag-row" style={{ marginBottom: 0 }}>
                <small className="provider-pill">{modeBadge}</small>
                {aiStatus?.activeReasoning === "local" && onConfigure && (
                  <button
                    type="button"
                    className="mini-toggle"
                    onClick={() => { stopAllMedia(); setOpen(false); onConfigure(); }}
                  >
                    + Add AI key
                  </button>
                )}
              </div>
            </div>
            <div className="voice-head-actions">
              <button
                type="button"
                className={"mini-toggle" + (continuous ? " on" : "")}
                onClick={() => setContinuous(v => !v)}
                title="Automatically listen again after the AI finishes speaking"
              >
                {continuous ? "Loop ON" : "Loop OFF"}
              </button>
              <button type="button" className="link" onClick={resetChat} title="Clear chat">Clear</button>
              <button type="button" className="link" onClick={() => { stopAllMedia(); setOpen(false); }} title="Minimize">−</button>
            </div>
          </div>

          <div className="voice-log" aria-live="polite">
            {messages.length === 0 && (
              <p className="muted">
                Ask &ldquo;What promises are overdue?&rdquo; or say &ldquo;Create a capsule to run 5k by next month.&rdquo;
              </p>
            )}
            {messages.map((m, i) => (
              <div key={m.id || i} className={"bubble " + m.role}>
                <span>{m.content}</span>
                {m.meta?.created && (
                  <small className="capsule-toast">Capsule sealed{m.meta.capsuleTitle ? `: ${m.meta.capsuleTitle}` : ""}</small>
                )}
              </div>
            ))}
            {statusNote && <p className="muted voice-note">{statusNote}</p>}
            <div ref={endRef} />
          </div>

          <form className="voice-input" onSubmit={submitText}>
            <input
              value={draft}
              onChange={e => setDraft(e.target.value)}
              placeholder="Or type a message / capsule…"
              aria-label="Message Time Bridge coach"
            />
            <button type="submit" className="link send-btn" disabled={state === "thinking" || !draft.trim()}>Send</button>
          </form>
        </div>
      )}

      <div className="voice-fab-row">
        <button
          type="button"
          className="btn"
          disabled={state === "thinking" || state === "starting"}
          onClick={handleVoiceButton}
        >
          {state === "recording"
            ? "■ Stop"
            : state === "speaking"
              ? "■ Mute AI"
              : state === "thinking"
                ? "Thinking…"
                : state === "starting"
                  ? "Starting…"
                  : "🎙 Talk"}
        </button>
        {!open && (
          <button type="button" className="mini-open" onClick={() => setOpen(true)}>
            Chat
          </button>
        )}
      </div>
    </aside>
  );
}

export function AiKeysPanel({ aiStatus, onSaved }) {
  const [sarvamKey, setSarvamKey] = useState("");
  const [geminiKey, setGeminiKey] = useState("");
  const [anthropicKey, setAnthropicKey] = useState("");
  const [selectedProvider, setSelectedProvider] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const reasoningProvider = selectedProvider || aiStatus?.reasoningProvider || "auto";

  const submit = async e => {
    e.preventDefault();
    setBusy(true);
    setNotice("");
    try {
      const updated = await saveAiKeys({ sarvamKey, geminiKey, anthropicKey, reasoningProvider });
      setSarvamKey("");
      setGeminiKey("");
      setAnthropicKey("");
      setSelectedProvider("");
      onSaved?.(updated);
      setNotice(`Saved & active immediately! Reasoning: ${updated.activeReasoning} · Voice: ${updated.activeVoice}`);
    } catch (err) {
      setNotice(err.message);
    }
    setBusy(false);
  };

  const clearOne = async (envName, label) => {
    setBusy(true);
    setNotice("");
    try {
      const updated = await saveAiKeys({ clear: [envName] });
      onSaved?.(updated);
      setNotice(`Removed ${label}.`);
    } catch (err) {
      setNotice(err.message);
    }
    setBusy(false);
  };

  return (
    <article className="card">
      <h3>AI engines &amp; keys (no Notepad needed)</h3>
      {aiStatus && (
        <div className="tag-row">
          <small className={"tag " + (aiStatus.sarvam ? "achieved" : "meta-tag")}>
            Sarvam AI: {aiStatus.sarvam ? "Connected" : "Not set"}
          </small>
          <small className={"tag " + (aiStatus.gemini ? "achieved" : "meta-tag")}>
            Google Gemini: {aiStatus.gemini ? "Connected" : "Not set"}
          </small>
          <small className={"tag " + (aiStatus.anthropic ? "achieved" : "meta-tag")}>
            Claude: {aiStatus.anthropic ? "Connected" : "Optional"}
          </small>
        </div>
      )}
      <p className="muted">
        Paste your key below and click Save—it activates instantly and saves locally to <code>backend/.env</code> (no restart required).
        Leave a field blank to keep its existing key.
      </p>

      <form className="form subform" onSubmit={submit}>
        <label>
          <span className="row">
            <span>Sarvam AI Key (voice STT/TTS + multilingual coach) — <a className="link" href="https://dashboard.sarvam.ai" target="_blank" rel="noreferrer">Get key ↗</a></span>
            {aiStatus?.sarvam && <button type="button" className="link" onClick={() => clearOne("SARVAM_API_KEY", "Sarvam AI key")}>Remove</button>}
          </span>
          <input
            type="password"
            autoComplete="off"
            value={sarvamKey}
            onChange={e => setSarvamKey(e.target.value)}
            placeholder={aiStatus?.sarvam ? "•••••••• (already saved — paste to replace)" : "Paste SARVAM_API_KEY"}
          />
        </label>

        <label>
          <span className="row">
            <span>Google Gemini Key (free tier for deep reasoning &amp; chat) — <a className="link" href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">Get free key ↗</a></span>
            {aiStatus?.gemini && <button type="button" className="link" onClick={() => clearOne("GEMINI_API_KEY", "Gemini key")}>Remove</button>}
          </span>
          <input
            type="password"
            autoComplete="off"
            value={geminiKey}
            onChange={e => setGeminiKey(e.target.value)}
            placeholder={aiStatus?.gemini ? "•••••••• (already saved — paste to replace)" : "Paste GEMINI_API_KEY"}
          />
        </label>

        <label>
          <span className="row">
            <span>Anthropic Claude Key (optional)</span>
            {aiStatus?.anthropic && <button type="button" className="link" onClick={() => clearOne("ANTHROPIC_API_KEY", "Anthropic key")}>Remove</button>}
          </span>
          <input
            type="password"
            autoComplete="off"
            value={anthropicKey}
            onChange={e => setAnthropicKey(e.target.value)}
            placeholder={aiStatus?.anthropic ? "•••••••• (already saved — paste to replace)" : "Paste ANTHROPIC_API_KEY (optional)"}
          />
        </label>

        <label>
          Reasoning priority
          <select value={reasoningProvider} onChange={e => setSelectedProvider(e.target.value)}>
            <option value="auto">Auto (Gemini → Claude → Sarvam → Local)</option>
            <option value="gemini">Google Gemini</option>
            <option value="sarvam">Sarvam AI</option>
            <option value="anthropic">Anthropic Claude</option>
            <option value="local">Local analytics only</option>
          </select>
        </label>

        <div className="row">
          <button className="btn" disabled={busy}>{busy ? "Saving…" : "Save & activate"}</button>
          {notice && <span className="muted">{notice}</span>}
        </div>
      </form>
    </article>
  );
}

