import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, readdir } from "node:fs/promises";
import path from "node:path";
import { createInterface } from "node:readline";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { createGunzip, createGzip } from "node:zlib";
import mongoose from "mongoose";

const { EJSON } = mongoose.mongo.BSON;
// Signed-in sessions and login attempts are not worth keeping.
const SKIP = ["sessions", "loginattempts"];

// Writes one compressed file for each collection. All of them are read from the
// same moment, so a bill saved during the backup is either in every file or in none.
export async function backup(folder: string): Promise<Record<string, number>> {
  await mkdir(folder, { recursive: true });
  const db = mongoose.connection.db!;
  const counts: Record<string, number> = {};
  const session = await mongoose.connection.getClient().startSession({ snapshot: true });
  try {
    const names = (await db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name);
    for (const name of names.filter((n) => !SKIP.includes(n) && !n.startsWith("system.")).sort()) {
      counts[name] = 0;
      const lines = async function* () {
        for await (const document of db.collection(name).find({}, { session })) {
          counts[name]++;
          // Keeps ids, dates and photos exactly as they are, not as plain text.
          yield `${EJSON.stringify(document, { relaxed: false })}\n`;
        }
      };
      await pipeline(Readable.from(lines()), createGzip(), createWriteStream(path.join(folder, `${name}.jsonl.gz`)));
    }
  } finally {
    await session.endSession();
  }
  return counts;
}

// Works only on an empty database, so it can never overwrite the data of a running shop.
export async function restore(folder: string): Promise<Record<string, number>> {
  const db = mongoose.connection.db!;
  if (await db.collection("pharmacies").findOne()) {
    throw new Error("This database already has a shop. Restore only into a new, empty database.");
  }
  const files = (await readdir(folder)).filter((f) => f.endsWith(".jsonl.gz"));
  if (!files.includes("pharmacies.jsonl.gz")) throw new Error("This folder is not a complete backup.");
  // The shop goes last. If the restore stops halfway, the check above still allows another try.
  files.sort((a, b) => Number(a.startsWith("pharmacies")) - Number(b.startsWith("pharmacies")));
  const counts: Record<string, number> = {};
  for (const file of files) {
    const name = file.replace(".jsonl.gz", "");
    await db.collection(name).deleteMany({});
    const lines = createInterface({ input: createReadStream(path.join(folder, file)).pipe(createGunzip()) });
    let group: object[] = [];
    counts[name] = 0;
    const flush = async () => {
      if (group.length) await db.collection(name).insertMany(group);
      counts[name] += group.length;
      group = [];
    };
    for await (const line of lines) {
      if (line) group.push(EJSON.parse(line, { relaxed: false }));
      if (group.length >= 500) await flush();
    }
    await flush();
  }
  return counts;
}
