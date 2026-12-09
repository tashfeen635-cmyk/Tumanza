import mongoose, { Schema, Model } from 'mongoose';

interface RateLimitRecord {
  key: string;
  count: number;
  windowStart: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

const rateLimitSchema = new Schema<RateLimitRecord>(
  {
    key: { type: String, required: true, unique: true },
    count: { type: Number, default: 0 },
    windowStart: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

rateLimitSchema.index({ updatedAt: 1 }, { expireAfterSeconds: 86400 });

export const RateLimitRecordModel: Model<RateLimitRecord> =
  (mongoose.models.RateLimit as Model<RateLimitRecord>) ||
  mongoose.model<RateLimitRecord>('RateLimit', rateLimitSchema);
