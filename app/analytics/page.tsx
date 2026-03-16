"use client";

import { useEffect, useState } from "react";

type AnalyticsData = {
  success: boolean;
  summary: {
    dailyFakeRate: string;
    totalRecent: number;
    fakeCount: number;
    suspiciousCount: number;
    genuineCount: number;
  };
  topRiskyFingerprints: Array<{
    _id: string;
    count: number;
    avgBot: number;
    lastSeen: string;
  }>;
  recentHighRiskUsers: Array<{
    email: string;
    fingerprint: string;
    verdict: string;
    riskLevel: string;
    botPercentage: number;
    createdAt: string;
  }>;
  last7DaysStats: Array<{
    date: string;
    fakeRate: number;
    total: number;
    fakeCount: number;
  }>;
  hourlyStats: Array<{
    hour: string;
    avgTrust: number;
    avgBot: number;
    count: number;
  }>;
};

function SimpleLineChart({
  data,
  dataKey,
  label,
  color,
}: {
  data: Array<{ [key: string]: number | string }>;
  dataKey: string;
  label: string;
  color: string;
}) {
  if (!data || data.length === 0) return null;

  const values = data.map((d) => Number(d[dataKey]) || 0);
  const maxValue = Math.max(...values);
  const minValue = Math.min(...values);
  const range = maxValue - minValue || 1;

  const width = 600;
  const height = 250;
  const padding = 40;
  const graphWidth = width - padding * 2;
  const graphHeight = height - padding * 2;

  const points = values.map((value, i) => {
    const x = padding + (i / (values.length - 1 || 1)) * graphWidth;
    const normalized = (value - minValue) / range;
    const y = padding + graphHeight - normalized * graphHeight;
    return `${x},${y}`;
  });

  const pathD = `M ${points.join(" L ")}`;

  const xLabels = data.map((d) => String(d.date || d.hour || ""));

  return (
    <div className="chart-container">
      <h3>{label}</h3>
      <svg viewBox={`0 0 ${width} ${height}`} className="chart-svg">
        <defs>
          <linearGradient id={`grad-${dataKey}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={color} stopOpacity="0.3" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>

        <path
          d={pathD}
          stroke={color}
          strokeWidth="2"
          fill="none"
          vectorEffect="non-scaling-stroke"
        />

        <path
          d={`${pathD} L ${padding + graphWidth},${padding + graphHeight} L ${padding},${
            padding + graphHeight
          } Z`}
          fill={`url(#grad-${dataKey})`}
        />

        {points.map((point, i) => (
          <circle
            key={i}
            cx={point.split(",")[0]}
            cy={point.split(",")[1]}
            r="3"
            fill={color}
            opacity="0.7"
          />
        ))}

        {xLabels.map((label, i) => {
          const x = padding + (i / (xLabels.length - 1 || 1)) * graphWidth;
          return (
            <text key={i} x={x} y={height - 10} textAnchor="middle" fontSize="10">
              {label}
            </text>
          );
        })}

        <text x={20} y={20} fontSize="12" fontWeight="bold">
          {minValue.toFixed(1)} - {maxValue.toFixed(1)}
        </text>
      </svg>
    </div>
  );
}

function TrustGauge({ score }: { score: number }) {
  const radius = 60;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;

  return (
    <div className="gauge-card">
      <h3>Average Trust Score</h3>

      <svg width="160" height="160" className="gauge-svg">
        <circle
          r={radius}
          cx="80"
          cy="80"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth="10"
          fill="transparent"
        />

        <circle
          r={radius}
          cx="80"
          cy="80"
          stroke="var(--accent)"
          strokeWidth="10"
          fill="transparent"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          transform="rotate(-90 80 80)"
        />

        <text x="80" y="90" textAnchor="middle" fontSize="22" fontWeight="bold">
          {score}
        </text>
      </svg>

      <p className="gauge-meta">Higher = more genuine users</p>
    </div>
  );
}

function FakeRateBar({ rate }: { rate: number }) {
  return (
    <div className="fake-rate-card">
      <h3>Fake User Rate</h3>

      <div className="fake-bar">
        <div
          className="fake-bar-fill"
          style={{ width: `${rate}%` }}
        />
      </div>

      <p>{rate.toFixed(1)}% fake verifications detected</p>
    </div>
  );
}

function RiskPie({
  genuine,
  suspicious,
  fake,
}: {
  genuine: number;
  suspicious: number;
  fake: number;
}) {

  const total = genuine + suspicious + fake;

  const genuineAngle = (genuine / total) * 360;
  const suspiciousAngle = (suspicious / total) * 360;

  return (
    <div className="pie-card">
      <h3>Risk Distribution</h3>

      <div
        className="pie-chart"
        style={{
          background: `conic-gradient(
            var(--success) 0deg ${genuineAngle}deg,
            var(--warning) ${genuineAngle}deg ${genuineAngle + suspiciousAngle}deg,
            var(--danger) ${genuineAngle + suspiciousAngle}deg 360deg
          )`,
        }}
      />

      <div className="pie-legend">
        <span className="legend genuine">Genuine</span>
        <span className="legend suspicious">Suspicious</span>
        <span className="legend fake">Fake</span>
      </div>
    </div>
  );
}

function ActivityFeed({
  users,
}: {
  users: Array<{
    email: string;
    verdict: string;
    botPercentage: number;
    createdAt: string;
    riskLevel: string;
  }>;
}) {
  return (
    <div className="activity-card">
      <h3>Recent Risk Activity</h3>

      <ul className="activity-list">
        {users.slice(0,6).map((u, i) => (
          <li key={i}>
            <div className={`activity-dot ${u.riskLevel.toLowerCase()}`} />
            <div>
              <strong>{u.email}</strong>
              <p>
                {u.verdict} • Bot {u.botPercentage}% •{" "}
                {new Date(u.createdAt).toLocaleTimeString()}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}



export default function AnalyticsDashboard() {
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchAnalytics() {
      try {
        const res = await fetch("/api/analytics");
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to load analytics");
        setAnalytics(data);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Unknown error");
        setAnalytics(null);
      } finally {
        setLoading(false);
      }
    }

    fetchAnalytics();
  }, []);

  if (loading)
    return (
      <main className="analytics-shell">
        <p>Loading analytics...</p>
      </main>
    );
  if (error)
    return (
      <main className="analytics-shell">
        <p style={{ color: "var(--warn)" }}>Error: {error}</p>
      </main>
    );
  if (!analytics)
    return (
      <main className="analytics-shell">
        <p>No data available</p>
      </main>
    );

  return (
    <main className="analytics-shell">
      <div className="analytics-header reveal-up">
        <h1>TrustNet Admin Analytics</h1>
        <p>Real-time insight into user verification signals and risk patterns</p>
      </div>

      <section className="advanced-dashboard reveal-up delay-1">

  <TrustGauge
    score={Math.round(
      analytics.hourlyStats[analytics.hourlyStats.length - 1]?.avgTrust || 0
    )}
  />

  <FakeRateBar
    rate={Number(analytics.summary.dailyFakeRate)}
  />

  <RiskPie
    genuine={analytics.summary.genuineCount}
    suspicious={analytics.summary.suspiciousCount}
    fake={analytics.summary.fakeCount}
  />

  <ActivityFeed
    users={analytics.recentHighRiskUsers}
  />

</section>

      <section className="summary-cards reveal-up delay-1">
        <div className="stat-card">
          <span className="stat-label">24h Fake Rate</span>
          <strong className="stat-value">{analytics.summary.dailyFakeRate}%</strong>
          <p className="stat-meta">{analytics.summary.fakeCount} of {analytics.summary.totalRecent}</p>
        </div>
        <div className="stat-card">
          <span className="stat-label">Genuine (24h)</span>
          <strong className="stat-value">{analytics.summary.genuineCount}</strong>
          <p className="stat-meta">
            {((analytics.summary.genuineCount / analytics.summary.totalRecent) * 100).toFixed(1)}%
          </p>
        </div>
        <div className="stat-card">
          <span className="stat-label">Suspicious (24h)</span>
          <strong className="stat-value">{analytics.summary.suspiciousCount}</strong>
          <p className="stat-meta">
            {((analytics.summary.suspiciousCount / analytics.summary.totalRecent) * 100).toFixed(1)}%
          </p>
        </div>
        <div className="stat-card">
          <span className="stat-label">Total (24h)</span>
          <strong className="stat-value">{analytics.summary.totalRecent}</strong>
          <p className="stat-meta">Verifications</p>
        </div>
      </section>

      <section className="charts-row reveal-up delay-2">
        <div className="chart-wrapper">
          <SimpleLineChart
            data={analytics.last7DaysStats}
            dataKey="fakeRate"
            label="7-Day Fake Rate Trend"
            color="var(--warn)"
          />
        </div>
        <div className="chart-wrapper">
          <SimpleLineChart
            data={analytics.hourlyStats}
            dataKey="avgTrust"
            label="24h Trust Score Trend"
            color="var(--accent)"
          />
        </div>
      </section>

      <section className="charts-row reveal-up delay-3">
        <div className="chart-wrapper">
          <SimpleLineChart
            data={analytics.hourlyStats}
            dataKey="avgBot"
            label="24h Bot Percentage Trend"
            color="var(--accent-2)"
          />
        </div>
        <div className="chart-wrapper">
          <div className="table-container">
            <h3>Hourly Verification Count</h3>
            <table className="hourly-table">
              <thead>
                <tr>
                  <th>Hour</th>
                  <th>Count</th>
                  <th>Avg Trust</th>
                  <th>Avg Bot %</th>
                </tr>
              </thead>
              <tbody>
                {analytics.hourlyStats.slice(-6).map((stat, i) => (
                  <tr key={i}>
                    <td>{stat.hour}</td>
                    <td>{stat.count}</td>
                    <td>{stat.avgTrust.toFixed(1)}</td>
                    <td>{stat.avgBot.toFixed(1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="data-tables reveal-up delay-4">
        <article className="table-card">
          <h2>Top 5 Risky Fingerprints (7d)</h2>
          <table>
            <thead>
              <tr>
                <th>Fingerprint</th>
                <th>High-Risk Count</th>
                <th>Avg Bot %</th>
                <th>Last Seen</th>
              </tr>
            </thead>
            <tbody>
              {analytics.topRiskyFingerprints.map((fp, i) => (
                <tr key={i}>
                  <td className="fp-cell">{fp._id.slice(0, 16)}...</td>
                  <td>{fp.count}</td>
                  <td>{fp.avgBot.toFixed(1)}%</td>
                  <td>{new Date(fp.lastSeen).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </article>

        <article className="table-card">
          <h2>Recent High-Risk Users (7d)</h2>
          <table>
            <thead>
              <tr>
                <th>Email</th>
                <th>Verdict</th>
                <th>Risk Level</th>
                <th>Bot %</th>
                <th>Time</th>
              </tr>
            </thead>
            <tbody>
              {analytics.recentHighRiskUsers.map((user, i) => (
                <tr key={i} className={`risk-${user.riskLevel.toLowerCase()}`}>
                  <td>{user.email}</td>
                  <td className={`verdict-${user.verdict.replace(/\s/g, "-").toLowerCase()}`}>
                    {user.verdict}
                  </td>
                  <td>{user.riskLevel}</td>
                  <td>{user.botPercentage}%</td>
                  <td>{new Date(user.createdAt).toLocaleTimeString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </article>
      </section>
    </main>
  );
}
