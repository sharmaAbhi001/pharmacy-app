import { z } from "zod";

export const newPassword = z
  .string()
  .min(8, "Use at least 8 characters.")
  .max(128, "Use 128 characters or fewer.");

const name = z.string().trim().min(1, "Enter a name.").max(80, "Use 80 characters or fewer.");
const email = z.string().trim().toLowerCase().max(254).pipe(z.email("Enter a valid email."));

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password.").max(128, "This password is too long."),
});

export const personSchema = z.object({ name, email, password: newPassword });

export const shopNameSchema = z
  .string()
  .trim()
  .min(1, "Enter the shop name.")
  .max(120, "Use 120 characters or fewer.");

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password.").max(128),
    newPassword,
    repeatPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.repeatPassword, {
    path: ["repeatPassword"],
    message: "The two passwords do not match.",
  });
