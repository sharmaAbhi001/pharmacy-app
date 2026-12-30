import { hashPassword } from "@/server/auth/password";
import { LoginAttempt } from "@/server/db/models/login-attempt";
import { Session } from "@/server/db/models/session";
import { User } from "@/server/db/models/user";
import { personSchema } from "@/server/users/schemas";
import { ask } from "./prompt";
import { runScript } from "./run";

// For an owner who forgot the password. It needs the .env file,
// so only someone with access to the server can run it.
runScript(async () => {
  const email = await ask("Email", personSchema.shape.email);
  const user = await User.findOne({ email });
  if (!user) throw new Error("No user has this email.");
  const password = await ask("New password (hidden while you type)", personSchema.shape.password, true);
  user.passwordHash = await hashPassword(password);
  await user.save();
  await Session.deleteMany({ userId: user._id });
  await LoginAttempt.deleteMany({});
  console.log("\nPassword changed. Sign in with the new password.");
});
