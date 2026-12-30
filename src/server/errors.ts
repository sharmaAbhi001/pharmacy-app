import mongoose from "mongoose";

// A problem the person can fix. The message is shown on screen as it is.
export class UserError extends Error {
  constructor(message: string, public field?: string) {
    super(message);
  }
}

export const isDuplicate = (error: unknown) =>
  error instanceof mongoose.mongo.MongoServerError && error.code === 11000;
