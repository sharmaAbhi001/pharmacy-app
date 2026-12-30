import mongoose from "mongoose";

// One connection is shared by the whole server. It lives on globalThis because
// the dev server reloads modules, and each reload would open a new connection.
const store = globalThis as typeof globalThis & {
  mongooseConnection?: Promise<typeof mongoose>;
};

export function connectDb(): Promise<typeof mongoose> {
  if (!store.mongooseConnection) {
    const uri = process.env.MONGODB_URI;
    if (!uri) {
      throw new Error("MONGODB_URI is missing. Copy .env.example to .env and add your connection string.");
    }
    store.mongooseConnection = mongoose
      .connect(uri, { serverSelectionTimeoutMS: 8000 })
      .catch((error) => {
        // Forget the failed attempt, so the next request tries again.
        store.mongooseConnection = undefined;
        throw error;
      });
  }
  return store.mongooseConnection;
}
