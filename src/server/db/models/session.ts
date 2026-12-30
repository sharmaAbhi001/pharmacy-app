import { model, models, Schema, type InferSchemaType, type Model } from "mongoose";

const sessionSchema = new Schema({
  // Only a hash is stored. Someone who reads the database cannot sign in with it.
  tokenHash: { type: String, required: true, unique: true },
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  // MongoDB deletes the document by itself after this time.
  expiresAt: { type: Date, required: true, expires: 0 },
});

export type SessionFields = InferSchemaType<typeof sessionSchema>;

export const Session =
  (models.Session as Model<SessionFields>) ?? model<SessionFields>("Session", sessionSchema);
