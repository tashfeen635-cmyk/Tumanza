import mongoose, { Schema, Model } from 'mongoose';

interface LoginAttempt {
  key: string;
  failures: number;
  lastFailure: Date;
  lockedUntil: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
}

const loginAttemptSchema = new Schema<LoginAttempt>(
  {
    key: { type: String, required: true, unique: true },
    failures: { type: Number, default: 0 },
    lastFailure: { type: Date, default: Date.now },
    lockedUntil: { type: Date, default: null },
  },
  { timestamps: true }
);

loginAttemptSchema.index({ updatedAt: 1 }, { expireAfterSeconds: 86400 });

export const LoginAttempt: Model<LoginAttempt> =
  (mongoose.models.LoginAttempt as Model<LoginAttempt>) ||
  mongoose.model<LoginAttempt>('LoginAttempt', loginAttemptSchema);
