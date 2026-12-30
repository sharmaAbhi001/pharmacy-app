import { restore } from "@/server/backup";
import { prepareDatabase } from "@/server/db/models";
import { runScript } from "./run";

runScript(async () => {
  const folder = process.argv[2];
  if (!folder) throw new Error("Write the backup folder too, such as: npm run restore -- backups/2026-12-29-15-30");
  await prepareDatabase();
  console.table(await restore(folder));
  console.log("Restored.");
});
