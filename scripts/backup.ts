import path from "node:path";
import { backup } from "@/server/backup";
import { runScript } from "./run";

runScript(async () => {
  const folder = path.join("backups", new Date().toISOString().slice(0, 16).replace(/[T:]/g, "-"));
  console.table(await backup(folder));
  console.log(`Saved in ${folder}. It has patient names and phone numbers, so keep a copy somewhere safe and private.`);
});
