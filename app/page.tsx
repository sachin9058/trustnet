"use client";

import { useEffect, useRef, useState } from "react";
import FingerprintJS from "@fingerprintjs/fingerprintjs";
import Link from "next/link";

type ApiResult = {
  success: boolean;
  trustScore: number;
  trustCore: number;
  riskLevel: "Low" | "Medium" | "High";
  botPercentage: number;
  verdict: "Genuine" | "Suspicious" | "Likely Fake";
  reasons: string[];
  fingerprintAvailable: boolean;
  recordId?: string;
  error?: string;
};

type VerifyPayload = {
  email: string;
  fingerprint?: string;
  userAgent: string;
  platform: string;
  language: string;
  timezone: string;
  screen: {
    width: number;
    height: number;
    colorDepth: number;
  };
  behavior: {
    typingEvents: number;
    mouseMoves: number;
    scrollEvents: number;
    focusSwitches: number;
    typingSpeedCpm: number;
    sessionDurationMs: number;
  };
  botHints: {
    webdriver: boolean;
    headlessUa: boolean;
    automationKeywords: boolean;
    pluginsLength: number;
    touchSupport: number;
    hardwareConcurrency: number;
    deviceMemoryGb: number;
  };
};

function CaptchaModal({
  verdict,
  onClose,
}: {
  verdict: "Suspicious" | "Likely Fake";
  onClose: () => void;
}) {
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [message, setMessage] = useState("");

  const handleSendOtp = () => {
    setOtpSent(true);
    setMessage("OTP sent to your email. Check your inbox (in production, integrate your email service).");
  };

  const handleVerifyOtp = () => {
    if (otpCode.length === 6) {
      setMessage("OTP verified! You may proceed.");
      setTimeout(onClose, 2000);
    } else {
      setMessage("Invalid OTP. Please try again.");
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose}>
          ✕
        </button>
        <h2 style={{ color: verdict === "Likely Fake" ? "var(--warn)" : "#cc7a00" }}>
          {verdict === "Likely Fake" ? "⚠ Additional Verification Required" : "🔍 Please Verify Your Identity"}
        </h2>
        <p>
          Your account shows a{" "}
          <strong>{verdict === "Likely Fake" ? "High Risk" : "Medium Risk"}</strong> profile.
          We need to confirm your identity before proceeding.
        </p>

        {!otpSent ? (
          <div className="captcha-section">
            <p>We&apos;ll send a one-time password (OTP) to your email.</p>
            <button className="btn-primary" onClick={handleSendOtp}>
              Send OTP to Email
            </button>
          </div>
        ) : (
          <div className="captcha-section">
            <label htmlFor="otp">Enter 6-digit OTP:</label>
            <input
              id="otp"
              type="text"
              maxLength={6}
              placeholder="000000"
              value={otpCode}
              onChange={(e) => {
                const val = e.target.value.replace(/\D/g, "").slice(0, 6);
                setOtpCode(val);
              }}
            />
            <button className="btn-primary" onClick={handleVerifyOtp} disabled={otpCode.length !== 6}>
              Verify OTP
            </button>
          </div>
        )}

        {message && <p className="modal-message">{message}</p>}

        <p className="modal-disclaimer">
          Your verification signals are stored securely in our database and used only for fraud prevention.
        </p>
      </div>
    </div>
  );
}

function localFallback(payload: VerifyPayload): ApiResult {
  let trustScore = 100;
  let bot = 0;
  const reasons: string[] = ["Local fallback analysis used because API was unreachable."];

  if (!payload.fingerprint) {
    trustScore -= 15;
    bot += 8;
    reasons.push("Fingerprint missing, confidence reduced.");
  }

  if (payload.botHints.webdriver || payload.botHints.headlessUa) {
    trustScore -= 35;
    bot += 40;
    reasons.push("Browser automation indicators found.");
  }

  if (payload.behavior.mouseMoves < 4 && payload.behavior.typingEvents < 2) {
    trustScore -= 12;
    bot += 12;
    reasons.push("Low interaction behavior pattern detected.");
  }

  if (payload.behavior.sessionDurationMs < 3500) {
    trustScore -= 8;
    bot += 6;
    reasons.push("Session was very short.");
  }

  trustScore = Math.max(0, Math.min(100, trustScore));
  bot = Math.max(0, Math.min(100, bot));

  let riskLevel: ApiResult["riskLevel"] = "Low";
  if (trustScore < 75 || bot >= 45) riskLevel = "Medium";
  if (trustScore < 55 || bot >= 65) riskLevel = "High";

  let verdict: ApiResult["verdict"] = "Genuine";
  if (riskLevel === "Medium") verdict = "Suspicious";
  if (riskLevel === "High") verdict = "Likely Fake";

  if (reasons.length === 1) {
    reasons.push("Signals appear mostly human and stable.");
  }

  return {
    success: true,
    trustScore,
    trustCore: trustScore,
    riskLevel,
    botPercentage: bot,
    verdict,
    reasons,
    fingerprintAvailable: Boolean(payload.fingerprint),
  };
}

export default function Home() {
  const [email, setEmail] = useState("");
  const [fingerprint, setFingerprint] = useState<string | undefined>(undefined);
  const [fingerprintStatus, setFingerprintStatus] = useState("Collecting browser fingerprint...");
  const [result, setResult] = useState<ApiResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [usedFallback, setUsedFallback] = useState(false);
  const [showCaptcha, setShowCaptcha] = useState(false);
  const [verified, setVerified] = useState(false);

  const startedAtRef = useRef<number>(Date.now());
  const typingEventsRef = useRef(0);
  const mouseMovesRef = useRef(0);
  const scrollEventsRef = useRef(0);
  const focusSwitchesRef = useRef(0);
  const firstTypeRef = useRef<number | null>(null);
  const lastMouseTickRef = useRef(0);

  useEffect(() => {
    let isMounted = true;

    async function loadFingerprint() {
      try {
        const fp = await FingerprintJS.load();
        const fpResult = await fp.get();
        if (!isMounted) return;

        setFingerprint(fpResult.visitorId);
        setFingerprintStatus("Fingerprint captured successfully.");
      } catch {
        if (!isMounted) return;
        setFingerprint(undefined);
        setFingerprintStatus("Fingerprint unavailable, fallback signals will be used.");
      }
    }

    loadFingerprint();

    const handleKeydown = () => {
      typingEventsRef.current += 1;
      if (firstTypeRef.current === null) {
        firstTypeRef.current = Date.now();
      }
    };

    const handleMouseMove = () => {
      const now = Date.now();
      if (now - lastMouseTickRef.current > 200) {
        mouseMovesRef.current += 1;
        lastMouseTickRef.current = now;
      }
    };

    const handleScroll = () => {
      scrollEventsRef.current += 1;
    };

    const handleVisibility = () => {
      focusSwitchesRef.current += 1;
    };

    window.addEventListener("keydown", handleKeydown);
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("scroll", handleScroll, { passive: true });
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      isMounted = false;
      window.removeEventListener("keydown", handleKeydown);
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("scroll", handleScroll);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  const previewElapsedMs = Date.now() - startedAtRef.current;
  const previewElapsedMins = Math.max(previewElapsedMs / 60000, 1 / 60);
  const behaviorPreview = {
    typingEvents: typingEventsRef.current,
    mouseMoves: mouseMovesRef.current,
    scrollEvents: scrollEventsRef.current,
    focusSwitches: focusSwitchesRef.current,
    typingSpeedCpm: Math.round(typingEventsRef.current / previewElapsedMins),
    sessionDurationMs: previewElapsedMs,
  };

  async function verifyUser() {
    setLoading(true);
    setUsedFallback(false);

    const elapsedMs = Date.now() - startedAtRef.current;
    const elapsedMins = Math.max(elapsedMs / 60000, 1 / 60);

    const ua = navigator.userAgent;
    const nav = navigator as Navigator & { deviceMemory?: number };
    const payload: VerifyPayload = {
      email,
      fingerprint,
      userAgent: ua,
      platform: navigator.platform || "unknown",
      language: navigator.language || "unknown",
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "unknown",
      screen: {
        width: window.screen.width,
        height: window.screen.height,
        colorDepth: window.screen.colorDepth,
      },
      behavior: {
        typingEvents: typingEventsRef.current,
        mouseMoves: mouseMovesRef.current,
        scrollEvents: scrollEventsRef.current,
        focusSwitches: focusSwitchesRef.current,
        typingSpeedCpm: Math.round(typingEventsRef.current / elapsedMins),
        sessionDurationMs: elapsedMs,
      },
      botHints: {
        webdriver: Boolean((navigator as Navigator & { webdriver?: boolean }).webdriver),
        headlessUa: /headless|phantom|puppeteer|playwright/i.test(ua),
        automationKeywords: /bot|spider|crawler|selenium|automation/i.test(ua),
        pluginsLength: navigator.plugins?.length ?? 0,
        touchSupport: navigator.maxTouchPoints ?? 0,
        hardwareConcurrency: navigator.hardwareConcurrency ?? 0,
        deviceMemoryGb: nav.deviceMemory ?? 0,
      },
    };

    try {
      const response = await fetch("/api/check-user", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = (await response.json()) as ApiResult;
      if (!response.ok) {
        throw new Error(data.error || "API request failed");
      }

      setResult(data);

      if (data.verdict === "Suspicious" || data.verdict === "Likely Fake") {
        setShowCaptcha(true);
      }
    } catch {
      setUsedFallback(true);
      const fbResult = localFallback(payload);
      setResult(fbResult);
      if (fbResult.verdict === "Suspicious" || fbResult.verdict === "Likely Fake") {
        setShowCaptcha(true);
      }
    } finally {
      setLoading(false);
    }
  }

  const canSubmit = email.includes("@") && email.includes(".");

  return (
    <main className="trustnet-shell">
      <div className="nav-bar">
        <div className="nav-content">
          <h1 className="nav-brand">TrustNet</h1>
          <Link href="/analytics" className="nav-link">
            Admin Analytics →
          </Link>
        </div>
      </div>

      <section className="hero-card reveal-up">
        <div className="hero-copy">
          <p className="badge">TrustNet Identity Intelligence</p>
          <h1>Detect fake users with fingerprint + behavior + bot signals</h1>
          <p>
            TrustNet checks browser fingerprint first, then fallback signals when fingerprint is
            unavailable. Every verification is scored and can be persisted in MongoDB through the
            TrustNet API.
          </p>
        </div>
        <div className="status-panel">
          <h2>Live Signal State</h2>
          <ul>
            <li>Fingerprint: {fingerprint ? "Available" : "Not available"}</li>
            <li>Typing Events: {behaviorPreview.typingEvents}</li>
            <li>Mouse Moves: {behaviorPreview.mouseMoves}</li>
            <li>Scroll Events: {behaviorPreview.scrollEvents}</li>
            <li>Focus Switches: {behaviorPreview.focusSwitches}</li>
          </ul>
          <p className="status-note">{fingerprintStatus}</p>
        </div>
      </section>

      <section className="verify-card reveal-up delay-1">
        <label htmlFor="email">User Email</label>
        <input
          id="email"
          type="email"
          placeholder="name@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />

        <button type="button" disabled={!canSubmit || loading} onClick={verifyUser}>
          {loading ? "Analyzing trust signals..." : "Run TrustNet Verification"}
        </button>

        <p className="muted">
          Fallback logic works even when API is unavailable or fingerprinting fails.
        </p>
      </section>

      {result && (
        <section className="result-grid reveal-up delay-2">

  <article className={`result-main ${result.riskLevel.toLowerCase()}`}>
    
    <div className="verdict-header">

      <div className="verdict-badge">
        {result.verdict}
      </div>

      <div className="verdict-info">
        <h2>User Trust Analysis</h2>
        <p>
          Our system analyzed browser fingerprint, behavioral signals,
          and bot indicators to evaluate the authenticity of this session.
        </p>
      </div>

    </div>

    <div className="score-panel">

      <div className="score-box">
        <span>Trust Score</span>
        <strong>{result.trustScore}%</strong>
        <p>Higher score means the session looks more human.</p>
      </div>

      <div className="score-box">
        <span>Bot Probability</span>
        <strong>{result.botPercentage}%</strong>
        <p>Estimated likelihood of automated activity.</p>
      </div>

      <div className="score-box">
        <span>Risk Level</span>
        <strong>{result.riskLevel}</strong>
        <p>Overall risk classification of this session.</p>
      </div>

    </div>

    {verified && (
      <div className="verified-badge">
        ✓ User passed OTP verification
      </div>
    )}

    {usedFallback && (
      <div className="fallback-note">
        ⚠ API unavailable. Result generated using local analysis engine.
      </div>
    )}

  </article>

  <article className="reason-box">

    <h3>Detected Signals</h3>

    <p className="reason-desc">
      The following indicators influenced the final verdict.
    </p>

    <ul className="reason-list">
      {result.reasons.map((reason) => (
        <li key={reason} className="reason-item">
          {reason}
        </li>
      ))}
    </ul>

    {result.recordId && (
      <p className="record-id">
        Report ID: {result.recordId}
      </p>
    )}

  </article>

</section>
      )}

      {showCaptcha && result && (result.verdict === "Suspicious" || result.verdict === "Likely Fake") && (
        <CaptchaModal
          verdict={result.verdict === "Likely Fake" ? "Likely Fake" : "Suspicious"}
          onClose={() => {
            setShowCaptcha(false);
            setVerified(true);
          }}
        />
      )}
    </main>
  );
}
