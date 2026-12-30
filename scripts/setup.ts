import mongoose from "mongoose";
import { prepareDatabase } from "@/server/db/models";
import { User } from "@/server/db/models/user";
import { personSchema, shopNameSchema } from "@/server/users/schemas";
import { createShopWithOwner } from "@/server/users/service";
import { ask } from "./prompt";
import { runScript } from "./run";

runScript(async () => {
  // Billing needs transactions, and MongoDB allows them only on a replica set.
  const hello = await mongoose.connection.db!.admin().command({ hello: 1 });
  if (!hello.setName && hello.msg !== "isdbgrid") {
    throw new Error("This MongoDB is not a replica set, so billing will not work. Use MongoDB Atlas.");
  }
  // Create the indexes now, so the unique email rule exists before the first user.
  await prepareDatabase();

  if (await User.exists({ role: "OWNER" })) {
    console.log("The database is ready, and the shop is already set up. To change a forgotten password, run: npm run reset-password");
    return;
  }
  const { name, email, password } = personSchema.shape;
  const shopName = await ask("Shop name", shopNameSchema);
  const owner = {
    name: await ask("Owner name", name),
    email: await ask("Owner email", email),
    password: await ask("Password (hidden while you type)", password, true),
  };
  await createShopWithOwner(shopName, owner);
  console.log(`\nDone. Run "npm run dev", open http://localhost:3000/admin and sign in as ${owner.email}.`);
});
