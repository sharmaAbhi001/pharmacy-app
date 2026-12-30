import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import mongoose from "mongoose";
import { afterAll, beforeAll, expect, it } from "vitest";
import { backup, restore } from "@/server/backup";
import { listPharmacists, getPhoto, savePharmacist } from "@/server/shop/service";
import { addStock, checkBooks, clearDb, newShop, startDb, stopDb } from "./helpers";

let folder: string;
beforeAll(async () => {
  await startDb("backup_test");
  folder = await mkdtemp(path.join(tmpdir(), "backup-"));
});
afterAll(async () => {
  await stopDb();
  await rm(folder, { recursive: true });
});

it("brings everything back exactly, and never over a running shop", async () => {
  const { owner } = await newShop();
  await addStock(owner, {}, { batch: "DL2" });
  const photo = new Uint8Array([0xff, 0xd8, 0xff, 0, 1, 2, 3, 250, 251, 252, 253, 254]);
  await savePharmacist(owner, null, { name: "Rakesh", regNumber: "1", photoConsent: true, isShown: true }, photo);
  const read = async () => {
    const all: Record<string, unknown> = {};
    for (const [name, model] of Object.entries(mongoose.models)) all[name] = await model.find().sort({ _id: 1 }).lean();
    return JSON.stringify(all);
  };
  const before = await read();
  const counts = await backup(folder);
  expect(counts.batches).toBe(2);
  await expect(restore(folder)).rejects.toThrow("already has a shop");
  await clearDb();
  expect(await restore(folder)).toEqual(counts);
  expect(await read()).toBe(before);
  expect(await checkBooks()).toEqual([]);
  const [p] = await listPharmacists(owner);
  expect((await getPhoto(p.id, false))!.bytes).toEqual(photo);
});
