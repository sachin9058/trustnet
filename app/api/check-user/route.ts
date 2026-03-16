import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import User from "@/lib/models/User";
import {
  calculateTrustScore,
  type TrustHistorySignals,
  type TrustInput,
} from "@/lib/models/trustEngine";

export async function POST(req: Request) {
  try {
    await connectToDatabase();
    const body = await req.json();

    const forwarded = req.headers.get("x-forwarded-for") ?? "";
    const ipFromHeader = forwarded.split(",")[0]?.trim();

    const email = String(body?.email ?? "").trim().toLowerCase();
    if (!email) {
      return NextResponse.json(
        { error: "Email is required for verification." },
        { status: 400 },
      );
    }

    const fingerprint =
      typeof body?.fingerprint === "string" && body.fingerprint.trim()
        ? body.fingerprint.trim()
        : undefined;

    const trustInput: TrustInput = {
      email,
      fingerprint,
      ipAddress: String(body?.ipAddress ?? ipFromHeader ?? "unknown"),
      userAgent: String(body?.userAgent ?? body?.device ?? ""),
      platform: typeof body?.platform === "string" ? body.platform : "unknown",
      language: typeof body?.language === "string" ? body.language : "unknown",
      timezone: typeof body?.timezone === "string" ? body.timezone : "unknown",
      screen: {
        width: Number(body?.screen?.width ?? 0),
        height: Number(body?.screen?.height ?? 0),
        colorDepth: Number(body?.screen?.colorDepth ?? 0),
      },
      behavior: {
        typingEvents: Number(body?.behavior?.typingEvents ?? 0),
        mouseMoves: Number(body?.behavior?.mouseMoves ?? 0),
        scrollEvents: Number(body?.behavior?.scrollEvents ?? 0),
        focusSwitches: Number(body?.behavior?.focusSwitches ?? 0),
        typingSpeedCpm: Number(body?.behavior?.typingSpeedCpm ?? 0),
        sessionDurationMs: Number(body?.behavior?.sessionDurationMs ?? 0),
      },
      botHints: {
        webdriver: Boolean(body?.botHints?.webdriver),
        headlessUa: Boolean(body?.botHints?.headlessUa),
        automationKeywords: Boolean(body?.botHints?.automationKeywords),
        pluginsLength: Number(body?.botHints?.pluginsLength ?? 0),
        touchSupport: Number(body?.botHints?.touchSupport ?? 0),
        hardwareConcurrency: Number(body?.botHints?.hardwareConcurrency ?? 0),
        deviceMemoryGb: Number(body?.botHints?.deviceMemoryGb ?? 0),
      },
    };

    let history: TrustHistorySignals = {
      previousByFingerprint: 0,
      previousDistinctEmails: 0,
      previousDistinctIps: 0,
      priorHighRiskCount: 0,
    };

    if (fingerprint) {
      const recentWithFingerprint = await User.find({ fingerprint })
        .sort({ createdAt: -1 })
        .limit(40)
        .select("email ipAddress riskLevel verdict")
        .lean();

      history = {
        previousByFingerprint: recentWithFingerprint.length,
        previousDistinctEmails: new Set(recentWithFingerprint.map((item) => item.email)).size,
        previousDistinctIps: new Set(recentWithFingerprint.map((item) => item.ipAddress)).size,
        priorHighRiskCount: recentWithFingerprint.filter(
          (item) => item.riskLevel === "High" || item.verdict === "Likely Fake",
        ).length,
      };
    }

    const analysis = calculateTrustScore(trustInput, history);

    const record = await User.create({
      email,
      ipAddress: trustInput.ipAddress,
      fingerprint: fingerprint ?? "not-available",
      userAgent: trustInput.userAgent,
      trustScore: analysis.trustScore,
      trustCore: analysis.trustCore,
      botPercentage: analysis.botPercentage,
      riskLevel: analysis.riskLevel,
      verdict: analysis.verdict,
      reasons: analysis.reasons,
      signals: trustInput,
      history,
    });

    return NextResponse.json({
      success: true,
      trustScore: analysis.trustScore,
      trustCore: analysis.trustCore,
      riskLevel: analysis.riskLevel,
      botPercentage: analysis.botPercentage,
      verdict: analysis.verdict,
      reasons: analysis.reasons,
      fingerprintAvailable: Boolean(fingerprint),
      recordId: String(record._id),
    });
  } catch (error) {
    console.error("TrustNet check-user error", error);
    return NextResponse.json(
      {
        success: false,
        error: "Unable to complete trust analysis right now.",
      },
      { status: 500 },
    );
  }
}
