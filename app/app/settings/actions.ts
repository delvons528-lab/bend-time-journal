"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUserId } from "@/lib/dal";
import { clearRateLimit, consumeRateLimit, rateLimitKey } from "@/lib/security/rate-limit";
import { hashPassword, verifyPassword } from "@/lib/password";
import { prisma } from "@/lib/prisma";
import { userPreferencesSchema } from "@/lib/validation/schemas";
import type { ActionResult } from "@/types";

const tagSchema = z.object({
  name: z.string().trim().min(2, "Use at least 2 characters.").max(40, "Use 40 characters or fewer."),
  type: z.enum(["Mistake", "Emotion"]),
});
const tagIdSchema = z.string().trim().min(1).max(120);
const passwordValue = z.string()
  .min(8, "Use at least 8 characters.")
  .max(72, "Password must be 72 characters or fewer.")
  .refine((value) => new TextEncoder().encode(value).length <= 72, "Password is too long.");
const changePasswordSchema = z.object({
  currentPassword: z.string().max(72).optional(),
  password: passwordValue,
  confirmPassword: z.string(),
}).refine((values) => values.password === values.confirmPassword, {
  path: ["confirmPassword"],
  message: "Passwords do not match.",
});

function validationResult(error: z.ZodError, message = "Check the fields and try again."): ActionResult {
  const fieldErrors = Object.fromEntries(Object.entries(error.flatten().fieldErrors).filter((entry): entry is [string, string[]] => Boolean(entry[1])));
  return { ok: false, message, fieldErrors };
}

export async function savePreferencesAction(input: unknown): Promise<ActionResult> {
  const parsed = userPreferencesSchema.safeParse(input);
  if (!parsed.success) return validationResult(parsed.error, "Check your preferences and try again.");
  const userId = await requireUserId();
  await prisma.user.update({ where: { id: userId }, data: parsed.data });
  for (const path of ["/app/settings", "/app/import", "/app/dashboard", "/app/calendar", "/app/analytics"]) revalidatePath(path);
  return { ok: true, message: "Preferences saved." };
}

export async function saveTagAction(id: string | null, input: unknown): Promise<ActionResult> {
  const parsed = tagSchema.safeParse(input);
  if (!parsed.success) return validationResult(parsed.error, "Check the tag name and try again.");
  const validId = id === null ? null : tagIdSchema.safeParse(id);
  if (id !== null && !validId?.success) return { ok: false, message: "This tag could not be found." };
  const userId = await requireUserId();
  try {
    if (validId?.success) {
      const tag = await prisma.tag.findFirst({ where: { id: validId.data, userId }, select: { id: true, name: true, type: true } });
      if (!tag) return { ok: false, message: "This tag could not be found." };
      if (tag.type !== parsed.data.type) return { ok: false, message: "A tag type cannot be changed. Create a new tag with the other type." };
      if (tag.type === "Emotion" && tag.name !== parsed.data.name) {
        await prisma.$transaction(async (tx) => {
          await tx.tag.update({ where: { id: tag.id }, data: { name: parsed.data.name } });
          await tx.trade.updateMany({ where: { account: { is: { userId } }, preEmotion: tag.name }, data: { preEmotion: parsed.data.name } });
          await tx.trade.updateMany({ where: { account: { is: { userId } }, postEmotion: tag.name }, data: { postEmotion: parsed.data.name } });
        });
      } else {
        await prisma.tag.update({ where: { id: tag.id }, data: { name: parsed.data.name } });
      }
    } else {
      const position = await prisma.tag.count({ where: { userId, type: parsed.data.type } });
      await prisma.tag.create({ data: { ...parsed.data, userId, position } });
    }
    revalidatePath("/app/settings");
    revalidatePath("/app/trades/new");
    revalidatePath("/app/trades");
    revalidatePath("/app/analytics");
    return { ok: true, message: id ? "Tag updated." : "Tag created." };
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") return { ok: false, message: "A tag with this name already exists." };
    return { ok: false, message: "We couldn't save this tag." };
  }
}

export async function deleteTagAction(id: string): Promise<ActionResult> {
  const validId = tagIdSchema.safeParse(id);
  if (!validId.success) return { ok: false, message: "This tag could not be found." };
  const userId = await requireUserId();
  const tag = await prisma.tag.findFirst({ where: { id: validId.data, userId }, select: { id: true, type: true } });
  if (!tag) return { ok: false, message: "This tag could not be found." };
  if (tag.type === "Mistake" && await prisma.tradeMistake.count({ where: { tagId: tag.id } })) {
    return { ok: false, message: "This mistake tag is used by trades. Rename it to preserve those records." };
  }
  await prisma.tag.delete({ where: { id: tag.id } });
  revalidatePath("/app/settings");
  revalidatePath("/app/trades/new");
  revalidatePath("/app/trades");
  revalidatePath("/app/analytics");
  return { ok: true, message: "Tag deleted." };
}

export async function changePasswordAction(input: unknown): Promise<ActionResult> {
  const parsed = changePasswordSchema.safeParse(input);
  if (!parsed.success) return validationResult(parsed.error, "Check the password fields and try again.");
  const userId = await requireUserId();
  const limitKey = rateLimitKey("password-change", userId);
  if (!(await consumeRateLimit(limitKey, 5, 15 * 60 * 1000))) return { ok: false, message: "Too many attempts. Try again in 15 minutes." };

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { passwordHash: true } });
  if (!user) return { ok: false, message: "Your account could not be found." };
  if (user.passwordHash && (!parsed.data.currentPassword || !(await verifyPassword(parsed.data.currentPassword, user.passwordHash)))) {
    return { ok: false, message: "Current password is incorrect." };
  }

  const passwordHash = await hashPassword(parsed.data.password);
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { passwordHash } }),
    prisma.passwordResetToken.deleteMany({ where: { userId } }),
  ]);
  try {
    await clearRateLimit(limitKey);
  } catch {
    // The password update has already committed; rate-limit cleanup can retry after its window expires.
  }
  revalidatePath("/app/settings");
  return { ok: true, message: user.passwordHash ? "Password changed." : "Password added to your account." };
}
