import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import { createSession, findUserBySession, type CurrentUser } from "@/server/auth/session-store";
import { Pharmacy } from "@/server/db/models/pharmacy";
import { Session } from "@/server/db/models/session";
import {
  addStaff,
  changeOwnPassword,
  checkLogin,
  createShopWithOwner,
  listStaff,
  resetStaffPassword,
  setStaffActive,
} from "@/server/users/service";
import { setUpShop } from "@/server/users/first-setup";
import { clearDb, startDb, stopDb } from "./helpers";

const PASSWORD = "correct-horse";
const IP = "10.0.0.1";
const person = (name: string) => ({ name, email: `${name.toLowerCase()}@example.com`, password: PASSWORD });

async function signIn(email: string, password = PASSWORD, ip = IP): Promise<CurrentUser & { token: string }> {
  const { token } = await createSession(await checkLogin(email, password, ip));
  return { ...(await findUserBySession(token))!, token };
}

beforeAll(() => startDb("users_test"));
afterAll(stopDb);

beforeEach(async () => {
  await clearDb();
  await createShopWithOwner("Arogya", person("Sunita"));
});

describe("passwords", () => {
  it("accepts the right password only, and never stores it as text", async () => {
    const hash = await hashPassword(PASSWORD);
    expect(hash).not.toContain(PASSWORD);
    expect(await verifyPassword(PASSWORD, hash)).toBe(true);
    expect(await verifyPassword("wrong", hash)).toBe(false);
  });
});

describe("setup", () => {
  it("saves no shop when the owner cannot be saved", async () => {
    await expect(createShopWithOwner("Second", person("Sunita"))).rejects.toThrow();
    expect(await Pharmacy.countDocuments()).toBe(1);
  });
});

describe("first setup in the browser", () => {
  const input = (code: string, ip = IP) => ({ code, shopName: "Arogya", owner: person("Sunita"), ip });
  beforeEach(() => {
    process.env.SETUP_CODE = "a-secret-code";
  });

  it("does nothing once there is an owner", async () => {
    await expect(setUpShop(input("a-secret-code"))).rejects.toThrow("already set up");
  });

  it("needs the code, and slows down guessing", async () => {
    await clearDb();
    for (let i = 0; i < 5; i++) await expect(setUpShop(input("guess"))).rejects.toThrow("code is wrong");
    await expect(setUpShop(input("a-secret-code"))).rejects.toThrow("Too many attempts");
    process.env.SETUP_CODE = "";
    await expect(setUpShop(input("", "10.0.0.9"))).rejects.toThrow("Add SETUP_CODE");
    expect(await Pharmacy.countDocuments()).toBe(0);
  });

  it("creates the shop and owner with the right code", async () => {
    await clearDb();
    await setUpShop(input("a-secret-code"));
    expect((await signIn("sunita@example.com")).role).toBe("OWNER");
  });
});

describe("login", () => {
  it("gives the same message for a wrong password and an unknown email", async () => {
    await expect(checkLogin("sunita@example.com", "nope", IP)).rejects.toThrow("Email or password is wrong.");
    await expect(checkLogin("nobody@example.com", "nope", IP)).rejects.toThrow("Email or password is wrong.");
  });

  it("allows only 5 attempts, even when 20 arrive together", async () => {
    const results = await Promise.allSettled(
      Array.from({ length: 20 }, () => checkLogin("sunita@example.com", "nope", IP)),
    );
    const checked = results.filter((r) => r.status === "rejected" && /is wrong/.test(r.reason.message));
    expect(checked).toHaveLength(5);
    await expect(checkLogin("sunita@example.com", PASSWORD, IP)).rejects.toThrow("Too many attempts");
    // The real owner, on another connection, is not locked out.
    await expect(checkLogin("sunita@example.com", PASSWORD, "10.0.0.2")).resolves.toBeTruthy();
  });

  it("rejects an expired session before MongoDB has removed it", async () => {
    const { token } = await signIn("sunita@example.com");
    await Session.updateMany({}, { expiresAt: new Date(Date.now() - 1000) });
    expect(await findUserBySession(token)).toBeNull();
  });

  it("does not store the session token itself", async () => {
    const { token } = await signIn("sunita@example.com");
    expect(JSON.stringify(await Session.find().lean())).not.toContain(token);
  });
});

describe("staff", () => {
  it("lets the owner add staff, but not twice with one email", async () => {
    const owner = await signIn("sunita@example.com");
    await addStaff(owner, person("Amit"));
    await expect(addStaff(owner, person("Amit"))).rejects.toThrow("already in use");
    expect((await signIn("amit@example.com")).role).toBe("STAFF");
  });

  it("stops staff from managing people", async () => {
    const owner = await signIn("sunita@example.com");
    await addStaff(owner, person("Amit"));
    const staff = await signIn("amit@example.com");
    await expect(listStaff(staff)).rejects.toThrow("Only the owner");
    await expect(addStaff(staff, person("Neha"))).rejects.toThrow("Only the owner");
    await expect(setStaffActive(staff, staff.id, false)).rejects.toThrow("Only the owner");
    await expect(resetStaffPassword(staff, owner.id, "new-password")).rejects.toThrow("Only the owner");
  });

  it("signs a blocked person out at once and stops the next login", async () => {
    const owner = await signIn("sunita@example.com");
    await addStaff(owner, person("Amit"));
    const staff = await signIn("amit@example.com");
    await setStaffActive(owner, staff.id, false);
    expect(await findUserBySession(staff.token)).toBeNull();
    await expect(checkLogin("amit@example.com", PASSWORD, IP)).rejects.toThrow("is wrong");
  });

  it("keeps two shops apart", async () => {
    await createShopWithOwner("Other shop", person("Ravi"));
    const [sunita, ravi] = [await signIn("sunita@example.com"), await signIn("ravi@example.com")];
    await addStaff(sunita, person("Amit"));
    const [amit] = await listStaff(sunita);
    expect(await listStaff(ravi)).toEqual([]);
    await expect(setStaffActive(ravi, amit.id, false)).rejects.toThrow("not found");
    await expect(resetStaffPassword(ravi, amit.id, "new-password")).rejects.toThrow("not found");
  });

  it("does not let an owner be blocked through the staff actions", async () => {
    const owner = await signIn("sunita@example.com");
    await expect(setStaffActive(owner, owner.id, false)).rejects.toThrow("not found");
  });
});

describe("changing your password", () => {
  it("needs the current password and signs out every device", async () => {
    const user = await signIn("sunita@example.com");
    await expect(changeOwnPassword(user, "wrong", "brand-new-pass")).rejects.toThrow("current password is wrong");
    await changeOwnPassword(user, PASSWORD, "brand-new-pass");
    expect(await findUserBySession(user.token)).toBeNull();
    await expect(signIn("sunita@example.com", "brand-new-pass")).resolves.toBeTruthy();
  });
});
