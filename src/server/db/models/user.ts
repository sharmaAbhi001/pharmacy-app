import { model, models, Schema, type InferSchemaType, type Model } from "mongoose";
import { ROLES } from "@/lib/roles";

const userSchema = new Schema(
  {
    pharmacyId: { type: Schema.Types.ObjectId, ref: "Pharmacy", required: true, index: true },
    name: { type: String, required: true, trim: true },
    // Unique across all shops, because people sign in with the email alone.
    email: { type: String, required: true, trim: true, lowercase: true, unique: true },
    // select: false keeps the hash out of every query that does not ask for it.
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, required: true },
    isActive: { type: Boolean, required: true, default: true },
  },
  { timestamps: true },
);

export type UserFields = InferSchemaType<typeof userSchema>;

export const User = (models.User as Model<UserFields>) ?? model<UserFields>("User", userSchema);
