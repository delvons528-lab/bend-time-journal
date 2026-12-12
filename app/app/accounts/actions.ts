"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/dal";
import { tradingAccountSchema } from "@/lib/validation/schemas";
import type { ActionResult } from "@/types";

const idSchema = z.string().trim().min(1).max(120);
const deleteSchema = z.object({ id: idSchema, confirmation: z.string().trim().max(80), accountName: z.string().trim().min(1).max(80) });

function errors(error: z.ZodError): ActionResult {
  const fieldErrors = Object.fromEntries(Object.entries(error.flatten().fieldErrors).filter((row): row is [string, string[]] => Boolean(row[1])));
  return { ok: false, message: "Check the account details and try again.", fieldErrors };
}

export async function saveAccountAction(id: string | null, input: unknown): Promise<ActionResult> {
  const parsed = tradingAccountSchema.safeParse(input);
  if (!parsed.success) return errors(parsed.error);
  const validId = id === null ? null : idSchema.safeParse(id);
  if (id !== null && !validId?.success) return { ok: false, message: "This account could not be found." };
  const userId = await requireUserId();
  try {
    if (validId?.success) {
      const existing = await prisma.tradingAccount.findFirst({ where: { id: validId.data, userId }, select: { id: true } });
      if (!existing) return { ok: false, message: "This account could not be found." };
      await prisma.tradingAccount.update({ where: { id: existing.id }, data: parsed.data });
    } else {
      const created = await prisma.tradingAccount.create({ data: { ...parsed.data, userId } });
      await prisma.user.updateMany({ where: { id: userId, defaultAccountId: null }, data: { defaultAccountId: created.id } });
    }
    revalidatePath("/app/accounts");
    revalidatePath("/app/dashboard");
    return { ok: true, message: id ? "Account updated." : "Account created." };
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") return { ok: false, message: "An account with this name already exists." };
    return { ok: false, message: "We couldn't save this account." };
  }
}

export async function setAccountArchivedAction(id: string, archived: boolean): Promise<ActionResult> {
  const validId = idSchema.safeParse(id);
  const parsedArchived = z.boolean().safeParse(archived);
  if (!validId.success || !parsedArchived.success) return { ok: false, message: "This account could not be updated." };
  const userId = await requireUserId();
  const account = await prisma.tradingAccount.findFirst({ where: { id: validId.data, userId }, select: { id: true, isArchived: true } });
  if (!account) return { ok: false, message: "This account could not be found." };
  await prisma.$transaction(async (tx) => {
    await tx.tradingAccount.update({ where: { id: account.id }, data: { isArchived: parsedArchived.data } });
    if (parsedArchived.data) {
      const user = await tx.user.findUnique({ where: { id: userId }, select: { defaultAccountId: true } });
      if (user?.defaultAccountId === account.id) {
        const replacement = await tx.tradingAccount.findFirst({ where: { userId, isArchived: false, id: { not: account.id } }, select: { id: true }, orderBy: { createdAt: "asc" } });
        await tx.user.update({ where: { id: userId }, data: { defaultAccountId: replacement?.id ?? null } });
      }
    }
  });
  revalidatePath("/app/accounts");
  revalidatePath("/app/dashboard");
  return { ok: true, message: parsedArchived.data ? "Account archived." : "Account restored." };
}

export async function deleteEmptyAccountAction(input: unknown): Promise<ActionResult> {
  const parsed = deleteSchema.safeParse(input);
  if (!parsed.success) return errors(parsed.error);
  if (parsed.data.confirmation !== parsed.data.accountName) return { ok: false, message: "Type the account name exactly to confirm." };
  const userId = await requireUserId();
  const account = await prisma.tradingAccount.findFirst({ where: { id: parsed.data.id, userId }, select: { id: true, name: true } });
  if (!account) return { ok: false, message: "This account could not be found." };
  if (account.name !== parsed.data.accountName) return { ok: false, message: "The account name has changed. Refresh and try again." };
  const tradeCount = await prisma.trade.count({ where: { accountId: account.id, account: { is: { userId } } } });
  if (tradeCount) return { ok: false, message: "This account contains trades. Archive it to preserve its history." };
  await prisma.tradingAccount.delete({ where: { id: account.id } });
  revalidatePath("/app/accounts");
  return { ok: true, message: "Empty account deleted." };
}
