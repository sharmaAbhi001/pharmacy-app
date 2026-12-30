import { LoginAttempt } from "@/server/db/models/login-attempt";

const WINDOW_MS = 15 * 60 * 1000;
const MAX_FROM_ONE_PLACE = 5;
// Higher on purpose: a stranger who knows the owner's email
// should not be able to lock the owner out easily.
const MAX_FOR_ONE_EMAIL = 50;

function keysFor(email: string, ip: string) {
  const window = Math.floor(Date.now() / WINDOW_MS);
  return { place: `place:${email}:${ip}:${window}`, email: `email:${email}:${window}` };
}

async function countUp(key: string): Promise<number> {
  const attempt = await LoginAttempt.findOneAndUpdate(
    { key },
    { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(Date.now() + WINDOW_MS) } },
    { upsert: true, returnDocument: "after" },
  );
  return attempt.count;
}

// Counts the attempt before the password is checked. If it counted afterwards,
// many requests sent together could all get through before the first was counted.
export async function allowLoginAttempt(email: string, ip: string): Promise<boolean> {
  const keys = keysFor(email, ip);
  if ((await countUp(keys.place)) > MAX_FROM_ONE_PLACE) return false;
  return (await countUp(keys.email)) <= MAX_FOR_ONE_EMAIL;
}

export async function clearLoginAttempts(email: string, ip: string): Promise<void> {
  await LoginAttempt.deleteOne({ key: keysFor(email, ip).place });
}
