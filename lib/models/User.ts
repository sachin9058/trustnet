import mongoose from "mongoose";

const UserSchema = new mongoose.Schema({
  email: { type: String, required: true, index: true },
  ipAddress: { type: String, default: "unknown", index: true },
  fingerprint: { type: String, default: "not-available", index: true },
  userAgent: { type: String, default: "" },
  trustScore: { type: Number, required: true },
  trustCore: { type: Number, required: true },
  botPercentage: { type: Number, required: true },
  riskLevel: {
    type: String,
    enum: ["Low", "Medium", "High"],
    required: true,
    index: true,
  },
  verdict: {
    type: String,
    enum: ["Genuine", "Suspicious", "Likely Fake"],
    required: true,
  },
  reasons: [{ type: String }],
  signals: { type: mongoose.Schema.Types.Mixed, default: {} },
  history: {
    previousByFingerprint: { type: Number, default: 0 },
    previousDistinctEmails: { type: Number, default: 0 },
    previousDistinctIps: { type: Number, default: 0 },
    priorHighRiskCount: { type: Number, default: 0 },
  },
}, { timestamps: true });

export default mongoose.models.User || mongoose.model("User", UserSchema);