import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import type { z } from "zod";

let hidden = false;
const output = new Writable({
  write(chunk, _encoding, done) {
    if (!hidden) process.stdout.write(chunk);
    done();
  },
});
const rl = createInterface({ input: process.stdin, output, terminal: process.stdin.isTTY });
const lines = rl[Symbol.asyncIterator]();

// Asks again until the answer is valid.
export async function ask<T>(label: string, schema: z.ZodType<T>, secret = false): Promise<T> {
  for (;;) {
    process.stdout.write(`${label}: `);
    hidden = secret;
    const line = await lines.next();
    hidden = false;
    if (secret) process.stdout.write("\n");
    if (line.done) throw new Error("Stopped before all the answers were given.");
    const result = schema.safeParse(line.value);
    if (result.success) return result.data;
    console.log(`  ${result.error.issues[0].message}`);
  }
}

export const closePrompt = () => rl.close();
