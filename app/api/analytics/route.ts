import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import User from "@/lib/models/User";

export async function GET() {
  try {
    await connectToDatabase();

    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const recentRecords = await User.find({ createdAt: { $gte: twentyFourHoursAgo } }).lean();

    const totalRecent = recentRecords.length;
    const fakeCount = recentRecords.filter((r) => r.verdict === "Likely Fake").length;
    const suspiciousCount = recentRecords.filter((r) => r.verdict === "Suspicious").length;
    const genuineCount = recentRecords.filter((r) => r.verdict === "Genuine").length;

    const dailyFakeRate = totalRecent > 0 ? ((fakeCount / totalRecent) * 100).toFixed(2) : "0.00";

    await User.find({
      createdAt: { $gte: twentyFourHoursAgo },
      $or: [{ verdict: "Likely Fake" }, { riskLevel: "High" }],
    })
      .sort({ botPercentage: -1 })
      .limit(5)
      .select("fingerprint botPercentage verdict riskLevel email createdAt")
      .lean();

    const topRiskyFingerprints = await User.aggregate([
      {
        $match: {
          createdAt: { $gte: sevenDaysAgo },
          $or: [{ verdict: "Likely Fake" }, { riskLevel: "High" }],
        },
      },
      {
        $group: {
          _id: "$fingerprint",
          count: { $sum: 1 },
          avgBot: { $avg: "$botPercentage" },
          lastSeen: { $max: "$createdAt" },
        },
      },
      { $sort: { count: -1 } },
      { $limit: 5 },
    ]);

    const recentHighRiskUsers = await User.find({
      createdAt: { $gte: sevenDaysAgo },
      $or: [{ verdict: "Likely Fake" }, { riskLevel: "High" }],
    })
      .sort({ createdAt: -1 })
      .limit(10)
      .select("email fingerprint verdict riskLevel botPercentage createdAt")
      .lean();

    const last7DaysStats = [];
    for (let i = 6; i >= 0; i -= 1) {
      const dayStart = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
      dayStart.setHours(0, 0, 0, 0);
      const dayEnd = new Date(dayStart);
      dayEnd.setDate(dayEnd.getDate() + 1);

      const dayRecords = await User.find({
        createdAt: { $gte: dayStart, $lt: dayEnd },
      }).lean();

      const dayFake = dayRecords.filter((r) => r.verdict === "Likely Fake").length;
      const dayTotal = dayRecords.length;

      last7DaysStats.push({
        date: dayStart.toISOString().split("T")[0],
        fakeRate: dayTotal > 0 ? parseFloat(((dayFake / dayTotal) * 100).toFixed(2)) : 0,
        total: dayTotal,
        fakeCount: dayFake,
      });
    }

    const hourlyStats = [];
    for (let i = 23; i >= 0; i -= 1) {
      const hourStart = new Date(Date.now() - i * 60 * 60 * 1000);
      hourStart.setMinutes(0, 0, 0);
      const hourEnd = new Date(hourStart);
      hourEnd.setHours(hourEnd.getHours() + 1);

      const hourRecords = await User.find({
        createdAt: { $gte: hourStart, $lt: hourEnd },
      }).lean();

      const avgTrust = hourRecords.length > 0 
        ? hourRecords.reduce((sum, r) => sum + r.trustScore, 0) / hourRecords.length 
        : 0;
      const avgBot = hourRecords.length > 0 
        ? hourRecords.reduce((sum, r) => sum + r.botPercentage, 0) / hourRecords.length 
        : 0;

      hourlyStats.push({
        hour: `${hourStart.getHours()}:00`,
        avgTrust: parseFloat(avgTrust.toFixed(2)),
        avgBot: parseFloat(avgBot.toFixed(2)),
        count: hourRecords.length,
      });
    }

    return NextResponse.json({
      success: true,
      summary: {
        dailyFakeRate,
        totalRecent,
        fakeCount,
        suspiciousCount,
        genuineCount,
      },
      topRiskyFingerprints,
      recentHighRiskUsers,
      last7DaysStats,
      hourlyStats,
    });
  } catch (error) {
    console.error("Analytics error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch analytics" },
      { status: 500 },
    );
  }
}
