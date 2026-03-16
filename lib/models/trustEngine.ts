export type TrustHistorySignals = {
  previousByFingerprint: number;
  previousDistinctEmails: number;
  previousDistinctIps: number;
  priorHighRiskCount: number;
};

export type TrustInput = {
  email: string;
  fingerprint?: string;
  ipAddress?: string;
  userAgent?: string;
  platform?: string;
  language?: string;
  timezone?: string;
  screen?: {
    width?: number;
    height?: number;
    colorDepth?: number;
  };
  behavior?: {
    typingEvents?: number;
    mouseMoves?: number;
    scrollEvents?: number;
    focusSwitches?: number;
    typingSpeedCpm?: number;
    sessionDurationMs?: number;
  };
  botHints?: {
    webdriver?: boolean;
    headlessUa?: boolean;
    automationKeywords?: boolean;
    pluginsLength?: number;
    touchSupport?: number;
    hardwareConcurrency?: number;
    deviceMemoryGb?: number;
  };
};

export type TrustResult = {
  trustScore: number;
  trustCore: number;
  riskLevel: "Low" | "Medium" | "High";
  botPercentage: number;
  verdict: "Genuine" | "Suspicious" | "Likely Fake";
  reasons: string[];
};

function clamp(value: number, min = 0, max = 100) {
  return Math.max(min, Math.min(max, value));
}

export function calculateTrustScore(
  input: TrustInput,
  history: TrustHistorySignals = {
    previousByFingerprint: 0,
    previousDistinctEmails: 0,
    previousDistinctIps: 0,
    priorHighRiskCount: 0,
  },
): TrustResult {
  let trustScore = 100;
  let botScore = 0;
  const reasons: string[] = [];

  const fingerprintAvailable = Boolean(input.fingerprint);
  const userAgent = input.userAgent ?? "";
  const behavior = input.behavior ?? {};
  const botHints = input.botHints ?? {};

  if (!fingerprintAvailable) {
    trustScore -= 16;
    botScore += 8;
    reasons.push("Fingerprint not available, relying on fallback signals.");
  }

  if (history.previousByFingerprint >= 8 && history.previousDistinctEmails >= 5) {
    trustScore -= 18;
    botScore += 12;
    reasons.push("Fingerprint reused across many email identities.");
  }

  if (history.previousDistinctIps >= 4) {
    trustScore -= 10;
    botScore += 6;
    reasons.push("Fingerprint observed across multiple IP addresses.");
  }

  if (history.priorHighRiskCount > 0) {
    trustScore -= Math.min(12, history.priorHighRiskCount * 2);
    botScore += Math.min(10, history.priorHighRiskCount * 2);
    reasons.push("This device has prior high-risk verification history.");
  }

  if (botHints.webdriver) {
    trustScore -= 30;
    botScore += 32;
    reasons.push("Automation flag detected (webdriver).");
  }

  if (botHints.headlessUa) {
    trustScore -= 22;
    botScore += 20;
    reasons.push("Headless browser indicators detected.");
  }

  if (botHints.automationKeywords) {
    trustScore -= 15;
    botScore += 14;
    reasons.push("User agent contains automation keywords.");
  }

  if ((botHints.pluginsLength ?? 1) === 0) {
    trustScore -= 8;
    botScore += 8;
    reasons.push("No browser plugins found, common in automation contexts.");
  }

  if ((behavior.typingEvents ?? 0) < 2 && (behavior.mouseMoves ?? 0) < 4) {
    trustScore -= 12;
    botScore += 12;
    reasons.push("Very low interaction pattern observed.");
  }

  if ((behavior.sessionDurationMs ?? 0) < 4000) {
    trustScore -= 8;
    botScore += 8;
    reasons.push("Session was very short, increasing uncertainty.");
  }

  const speed = behavior.typingSpeedCpm ?? 0;
  if (speed > 0 && speed > 850) {
    trustScore -= 10;
    botScore += 10;
    reasons.push("Typing speed is unrealistically high.");
  }

  if (speed > 0 && speed < 45) {
    trustScore -= 4;
    reasons.push("Very low typing speed lowered confidence slightly.");
  }

  if ((behavior.focusSwitches ?? 0) > 7) {
    trustScore -= 6;
    botScore += 5;
    reasons.push("Frequent focus switches detected during verification.");
  }

  const uaLower = userAgent.toLowerCase();
  if (!uaLower) {
    trustScore -= 10;
    botScore += 8;
    reasons.push("User agent missing from request.");
  }

  if (/(curl|python|wget|scrapy|postmanruntime)/i.test(uaLower)) {
    trustScore -= 28;
    botScore += 25;
    reasons.push("Programmatic client signature detected in user agent.");
  }

  if (!input.language || input.language.toLowerCase() === "unknown") {
    trustScore -= 3;
    botScore += 2;
  }

  trustScore = clamp(trustScore);
  const botPercentage = clamp(botScore);

  let riskLevel: TrustResult["riskLevel"] = "Low";
  if (trustScore < 75 || botPercentage >= 45) {
    riskLevel = "Medium";
  }
  if (trustScore < 55 || botPercentage >= 65) {
    riskLevel = "High";
  }

  let verdict: TrustResult["verdict"] = "Genuine";
  if (riskLevel === "Medium") {
    verdict = "Suspicious";
  }
  if (riskLevel === "High") {
    verdict = "Likely Fake";
  }

  if (reasons.length === 0) {
    reasons.push("Signals indicate stable and human-like activity.");
  }

  return {
    trustScore,
    trustCore: trustScore,
    riskLevel,
    botPercentage,
    verdict,
    reasons,
  };
}