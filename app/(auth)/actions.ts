"use server";

import { createHash, randomBytes } from "node:crypto";
import { AuthError } from "next-auth";
import { signIn } from "@/auth";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { ensureDefaultTags } from "@/lib/default-tags";
import { sendEmail } from "@/lib/email";
import { clearRateLimit, consumeRateLimit, rateLimitKey } from "@/lib/security/rate-limit";
import { forgotPasswordSchema, loginSchema, registerSchema, resetPasswordSchema } from "@/lib/validation/schemas";
import type { ActionResult } from "@/types";

function validationResult(error: { flatten: () => { fieldErrors: Record<string, string[] | undefined> } }): ActionResult {
  const fieldErrors = Object.fromEntries(Object.entries(error.flatten().fieldErrors).filter((entry): entry is [string, string[]] => Boolean(entry[1])));
  return { ok: false, message: "Please check the fields and try again.", fieldErrors };
}

export async function registerAction(input: unknown): Promise<ActionResult> {
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) return validationResult(parsed.error);

  const { name, email, password } = parsed.data;
  try {
    const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (existing) return { ok: false, message: "An account with this email already exists." };

    const passwordHash = await hashPassword(password);
    const user = await prisma.user.create({ data: { name, email, passwordHash } });
    await ensureDefaultTags(user.id);

    try {
      await signIn("credentials", { email, password, rememberMe: "true", redirect: false });
      return { ok: true, redirectTo: "/onboarding" };
    } catch (error) {
      if (error instanceof AuthError) return { ok: true, message: "Account created. Please sign in to continue.", redirectTo: "/login" };
      throw error;
    }
  } catch (error) {
    if (isUniqueError(error)) return { ok: false, message: "An account with this email already exists." };
    return { ok: false, message: "We couldn't create your account. Please try again." };
  }
}

export async function loginAction(input: unknown): Promise<ActionResult> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return validationResult(parsed.error);

  try {
    await signIn("credentials", {
      email: parsed.data.email,
      password: parsed.data.password,
      rememberMe: parsed.data.rememberMe ? "true" : "false",
      redirectTo: "/app/dashboard",
      redirect: false,
    });
    return { ok: true, redirectTo: "/app/dashboard" };
  } catch (error) {
    if (error instanceof AuthError) return { ok: false, message: "Email or password is incorrect, or sign-in is temporarily limited." };
    return { ok: false, message: "We couldn't sign you in. Please try again." };
  }
}

export async function googleSignInAction() {
  if (!process.env.AUTH_GOOGLE_ID || !process.env.AUTH_GOOGLE_SECRET) return;
  await signIn("google", { redirectTo: "/app/dashboard" });
}

export async function forgotPasswordAction(input: unknown): Promise<ActionResult> {
  const parsed = forgotPasswordSchema.safeParse(input);
  if (!parsed.success) return validationResult(parsed.error);

  const genericMessage = "If an account exists, we've sent a reset link.";
  const { email } = parsed.data;
  const limitKey = rateLimitKey("password-reset-request", email);
  try {
    if (!(await consumeRateLimit(limitKey, 4, 60 * 60 * 1000))) return { ok: true, message: genericMessage };
    const user = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (user) {
      const token = randomBytes(32).toString("base64url");
      const tokenHash = createHash("sha256").update(token).digest("hex");
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
      await prisma.passwordResetToken.deleteMany({ where: { userId: user.id } });
      await prisma.passwordResetToken.create({ data: { userId: user.id, tokenHash, expiresAt } });
      const authUrl = process.env.AUTH_URL ?? (process.env.NODE_ENV === "development" ? "http://localhost:3000" : undefined);
      if (!authUrl) throw new Error("AUTH_URL must be configured outside development.");
      const resetUrl = new URL(`/reset-password/${token}`, authUrl).toString();
      await sendEmail({
        to: email,
        subject: "Reset your Bend Time Journal password",
        html: `<p>We received a request to reset your Bend Time Journal password.</p><p><a href="${resetUrl}">Reset your password</a></p><p>This link expires in 1 hour.</p>`,
      });
    }
  } catch {
    // Return the same message regardless of account existence or delivery state.
  }
  return { ok: true, message: genericMessage };
}

export async function resetPasswordAction(token: string, input: unknown): Promise<ActionResult> {
  const parsed = resetPasswordSchema.safeParse(input);
  if (!parsed.success) return validationResult(parsed.error);
  if (!/^[A-Za-z0-9_-]{30,80}$/.test(token)) return { ok: false, message: "This reset link is invalid or expired." };

  const tokenHash = createHash("sha256").update(token).digest("hex");
  if (!(await consumeRateLimit(rateLimitKey("password-reset-complete", tokenHash), 5, 15 * 60 * 1000))) {
    return { ok: false, message: "Too many attempts. Request a new reset link later." };
  }

  const record = await prisma.passwordResetToken.findFirst({
    where: { tokenHash, expiresAt: { gt: new Date() } },
    select: { id: true, userId: true },
  });
  if (!record) return { ok: false, message: "This reset link is invalid or expired." };

  const passwordHash = await hashPassword(parsed.data.password);
  await prisma.$transaction([
    prisma.user.update({ where: { id: record.userId }, data: { passwordHash } }),
    prisma.passwordResetToken.deleteMany({ where: { userId: record.userId } }),
  ]);
  await clearRateLimit(rateLimitKey("password-reset-complete", tokenHash));
  return { ok: true, message: "Password updated. You can now sign in.", redirectTo: "/login" };
}

function isUniqueError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}
