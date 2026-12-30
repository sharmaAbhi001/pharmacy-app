import { MongoMemoryReplSet } from "mongodb-memory-server";
import type { TestProject } from "vitest/node";

// A real MongoDB replica set, only for tests. Your Atlas data is never touched.
export default async function setup(project: TestProject) {
  const mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  project.provide("mongoUri", mongo.getUri("pharmacy_test"));
  return async () => {
    await mongo.stop();
  };
}

declare module "vitest" {
  export interface ProvidedContext {
    mongoUri: string;
  }
}
