"use server";

import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/dal";
import { onboardingProfileSchema, playbookSetupSchema, tradingAccountSchema } from "@/lib/validation/schemas";
import type { ActionResult } from "@/types";

function validationResult(error: { flatten: () => { fieldErrors: Record<string, string[] | undefined> } }): ActionResult {
  const fieldErrors = Object.fromEntries(Object.entries(error.flatten().fieldErrors).filter((entry): entry is [string, string[]] => Boolean(entry[1])));
  return { ok: false, message: "Please check the fields and try again.", fieldErrors };
}

export async function saveOnboardingProfile(input: unknown): Promise<ActionResult> {
  const parsed = onboardingProfileSchema.safeParse(input);
  if (!parsed.success) return validationResult(parsed.error);
  const userId = await requireUserId();
  await prisma.user.update({ where: { id: userId }, data: parsed.data });
  return { ok: true };
}

export async function createFirstAccount(input: unknown): Promise<ActionResult> {
  const parsed = tradingAccountSchema.safeParse(input);
  if (!parsed.success) return validationResult(parsed.error);
  const userId = await requireUserId();

  try {
    await prisma.$transaction(async (tx) => {
      const created = await tx.tradingAccount.upsert({
        where: { userId_name: { userId, name: parsed.data.name } },
        update: { ...parsed.data },
        create: { ...parsed.data, userId },
      });
      await tx.user.update({ where: { id: userId }, data: { defaultAccountId: created.id } });
    });
    return { ok: true };
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      return { ok: false, message: "An account with this name already exists." };
    }
    return { ok: false, message: "We couldn't save this account. Please try again." };
  }
}

export async function createFirstSetup(input: unknown): Promise<ActionResult> {
  const parsed = playbookSetupSchema.safeParse(input);
  if (!parsed.success) return validationResult(parsed.error);
  const userId = await requireUserId();
  try {
    await prisma.playbookSetup.create({
      data: {
        userId,
        name: parsed.data.name,
        description: parsed.data.description,
        entryCriteria: { create: parsed.data.entryCriteria.map((label, position) => ({ label, position })) },
      },
    });
    await prisma.user.update({ where: { id: userId }, data: { onboardingCompletedAt: new Date() } });
    return { ok: true, redirectTo: "/app/dashboard" };
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      return { ok: false, message: "A setup with this name already exists." };
    }
    return { ok: false, message: "We couldn't save this setup. Please try again." };
  }
}

export async function finishOnboarding(): Promise<ActionResult> {
  const userId = await requireUserId();
  await prisma.user.update({ where: { id: userId }, data: { onboardingCompletedAt: new Date() } });
  return { ok: true, redirectTo: "/app/dashboard" };
}
