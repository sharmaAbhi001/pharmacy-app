import { model, models, Schema, type InferSchemaType, type Model } from "mongoose";

const loginAttemptSchema = new Schema({
  key: { type: String, required: true, unique: true },
  count: { type: Number, required: true, default: 0 },
  expiresAt: { type: Date, required: true, expires: 0 },
});

export type LoginAttemptFields = InferSchemaType<typeof loginAttemptSchema>;

export const LoginAttempt =
  (models.LoginAttempt as Model<LoginAttemptFields>) ??
  model<LoginAttemptFields>("LoginAttempt", loginAttemptSchema);
