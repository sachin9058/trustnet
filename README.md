# TrustNet

TrustNet is a Next.js project that detects likely fake users and bots using:

- Browser fingerprinting (primary signal)
- Behavioral signals (typing, mouse, scrolling, focus changes)
- Bot hints (webdriver/headless/automation patterns)
- Historical fingerprint behavior from MongoDB
- Optional OTP verification for high-risk users

The app calculates and stores:

- Trust Score (and Trust Core)
- Bot Percentage
- Risk Level
- Verdict (Genuine, Suspicious, Likely Fake)
- Reasons and raw signal snapshot

Features:

- 🔐 CAPTCHA/OTP verification modal for Suspicious and Likely Fake verdicts
- 📊 Real-time admin analytics dashboard with trends and metrics
- 💾 Complete verification history stored in MongoDB
- 🎨 Beautiful, responsive modern UI
- 🔄 Graceful fallback analysis when API is unavailable

## Tech Stack

- Next.js 16 (App Router)
- React 19
- TypeScript
- Mongoose + MongoDB
- FingerprintJS

## Setup

1. Install dependencies:

npm install

2. Create environment file:

Create a `.env.local` file in project root with:

MONGODB_URI=your_mongodb_connection_string
MONGODB_DB_NAME=trustnet

3. Run dev server:

npm run dev

4. Open:

http://localhost:3000

## API

### POST /api/check-user

Request body (example):

{
  "email": "user@example.com",
  "fingerprint": "visitor-id",
  "userAgent": "...",
  "platform": "Win32",
  "language": "en-US",
  "timezone": "Asia/Kolkata",
  "screen": { "width": 1920, "height": 1080, "colorDepth": 24 },
  "behavior": {
    "typingEvents": 18,
    "mouseMoves": 25,
    "scrollEvents": 6,
    "focusSwitches": 1,
    "typingSpeedCpm": 220,
    "sessionDurationMs": 14500
  },
  "botHints": {
    "webdriver": false,
    "headlessUa": false,
    "automationKeywords": false,
    "pluginsLength": 5,
    "touchSupport": 0,
    "hardwareConcurrency": 8,
    "deviceMemoryGb": 8
  }
}

Response fields:

- trustScore
- trustCore
- botPercentage
- riskLevel
- verdict
- reasons
- fingerprintAvailable
- recordId

### GET /api/analytics

Returns comprehensive admin analytics over the last 24 hours and 7 days:

Response fields:

- summary: { dailyFakeRate, totalRecent, fakeCount, suspiciousCount, genuineCount }
- topRiskyFingerprints: [ { _id, count, avgBot, lastSeen }, ... ]
- recentHighRiskUsers: [ { email, fingerprint, verdict, riskLevel, botPercentage, createdAt }, ... ]
- last7DaysStats: [ { date, fakeRate, total, fakeCount }, ... ]
- hourlyStats: [ { hour, avgTrust, avgBot, count }, ... ]

## How Detection Works

TrustNet computes trust from multiple weighted checks:

1. Fingerprint availability and reuse behavior
2. Historical risk associated with the same fingerprint
3. Bot indicators from browser and user agent
4. Human interaction quality from behavior metrics
5. Session context quality (duration, focus patterns, etc.)

If API fails, frontend fallback analysis still returns a local decision.

## User Verification Flow

1. **Verification**: User enters email, TrustNet captures fingerprint, behavior signals, and bot hints
2. **Scoring**: API calculates trust score and verdict in real-time
3. **Optional Challenge**: If verdict is **Suspicious** or **Likely Fake**, a CAPTCHA/OTP modal appears
4. **OTP Verification**: User receives 6-digit OTP via email (integrate your email service)
5. **Record Stored**: Complete verification data persisted in MongoDB with timestamp

## Admin Analytics Dashboard

Access `/analytics` to view:

- **24h Summary**: Fake rate percentage, verdict distribution, total verifications
- **7-Day Trend**: Fake rate trend line chart
- **24h Metrics**: Trust score and bot percentage hourly trends
- **Top Risky Fingerprints**: List of fingerprints with highest risk counts in 7 days
- **Recent High-Risk Users**: Latest 10 users flagged as Suspicious or Likely Fake
- **Hourly Table**: Verification count and metrics by hour

## Data Model

Stored document fields include:

- email, ipAddress, fingerprint, userAgent
- trustScore, trustCore, botPercentage
- riskLevel, verdict, reasons
- signals (raw input)
- history (fingerprint history snapshot)
- createdAt, updatedAt

## Notes

- This is a risk-scoring system, not absolute identity proof.
- Tune thresholds in `lib/models/trustEngine.ts` based on real traffic.
- Add CAPTCHA, OTP, or external KYC for high-risk verdicts in production.

## Implementation Notes

### OTP Integration

The CAPTCHA/OTP modal is ready for production integration:

1. Replace the mock OTP logic in `app/page.tsx` > `CaptchaModal` component
2. Integrate your email service (SendGrid, AWS SES, Mailgun, etc.)
3. Add backend endpoint to generate and send OTP codes
4. Validate OTP server-side before allowing user to proceed
5. (Optional) Store OTP attempt history in MongoDB for rate-limiting

### Customizing Risk Thresholds

Edit `lib/models/trustEngine.ts` to tune detection:

- Adjust score deductions per signal type
- Change risk level cutoffs (currently 75 and 55)
- Modify bot percentage weights
- Add new behavior signals or remove existing ones

### Analytics Dashboard

The analytics endpoint runs aggregation queries on recent data:

- Adjust time windows (currently 24h and 7d) in `app/api/analytics/route.ts`
- Add more fingerprint metrics, region data, or verdict trends
- Optimize MongoDB indexes for performance (`.lean()` already optimized for read-only)
