import mongoose from "mongoose";
import { connectDb } from "@/server/db/connect";
import { closePrompt } from "./prompt";

// Loads .env, connects, runs the job, and always closes the connection.
export async function runScript(job: () => Promise<void>) {
  try {
    if (!process.env.MONGODB_URI) {
      try {
        process.loadEnvFile(".env");
      } catch {
        throw new Error("The .env file was not found. Copy .env.example to .env and add your connection string.");
      }
    }
    await connectDb();
    await job();
  } catch (error) {
    console.error(`\n${error instanceof Error ? error.message : error}`);
    process.exitCode = 1;
  } finally {
    closePrompt();
    await mongoose.disconnect();
  }
}
