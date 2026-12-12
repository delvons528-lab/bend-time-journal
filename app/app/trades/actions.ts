"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { requireUserId } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { removeOwnedTradeScreenshot, isOwnedScreenshotUrl } from "@/lib/storage";
import { calculateNetPnl } from "@/lib/calculations";
import { bulkTradeActionSchema, tradeFormSchema } from "@/lib/validation/schemas";
import type { ActionResult } from "@/types";

function validationResult(error: z.ZodError): ActionResult {
  const fieldErrors = Object.fromEntries(Object.entries(error.flatten().fieldErrors).filter((entry): entry is [string, string[]] => Boolean(entry[1])));
  return { ok: false, message: "Please check the trade details and try again.", fieldErrors };
}

async function validateOwnedRelations(
  userId: string,
  data: z.output<typeof tradeFormSchema>,
  allowedArchivedAccountId?: string,
) {
  const account = await prisma.tradingAccount.findFirst({
    where: {
      id: data.accountId,
      userId,
      ...(allowedArchivedAccountId === data.accountId ? {} : { isArchived: false }),
    },
    select: { id: true },
  });
  if (!account) return "The selected account is unavailable.";

  if (data.setupId) {
    const setup = await prisma.playbookSetup.findFirst({ where: { id: data.setupId, userId }, select: { id: true } });
    if (!setup) return "The selected setup is unavailable.";
  }

  const uniqueMistakeIds = [...new Set(data.mistakeTagIds)];
  if (uniqueMistakeIds.length !== data.mistakeTagIds.length) return "Remove duplicate mistake tags.";
  if (uniqueMistakeIds.length) {
    const tags = await prisma.tag.findMany({ where: { id: { in: uniqueMistakeIds }, userId, type: "Mistake" }, select: { id: true } });
    if (tags.length !== uniqueMistakeIds.length) return "One or more selected mistake tags are unavailable.";
  }

  const emotions = [data.preEmotion, data.postEmotion].filter((emotion): emotion is string => Boolean(emotion));
  if (emotions.length) {
    const tags = await prisma.tag.findMany({ where: { userId, type: "Emotion", name: { in: emotions } }, select: { name: true } });
    if (new Set(tags.map((tag) => tag.name)).size !== new Set(emotions).size) return "One or more selected emotions are unavailable.";
  }

  if (!isOwnedScreenshotUrl(userId, data.beforeScreenshotUrl) || !isOwnedScreenshotUrl(userId, data.afterScreenshotUrl)) {
    return "Choose screenshots uploaded to your account.";
  }
  return null;
}

async function resolveSetupId(
  tx: Prisma.TransactionClient,
  userId: string,
  data: z.output<typeof tradeFormSchema>,
) {
  const name = data.setupName?.trim();
  if (!name) return data.setupId;

  const setups = await tx.playbookSetup.findMany({ where: { userId }, select: { id: true, name: true, isActive: true } });
  const existing = setups.find((setup) => setup.name.toLowerCase() === name.toLowerCase());
  if (existing) {
    if (!existing.isActive) await tx.playbookSetup.updateMany({ where: { id: existing.id, userId }, data: { isActive: true } });
    return existing.id;
  }

  const setup = await tx.playbookSetup.upsert({
    where: { userId_name: { userId, name } },
    create: { userId, name },
    update: { isActive: true },
    select: { id: true },
  });
  return setup.id;
}

function tradeData(data: z.output<typeof tradeFormSchema>, setupId: string | null) {
  const { mistakeTagIds, setupName, setupId: _selectedSetupId, ...fields } = data;
  void mistakeTagIds;
  void setupName;
  void _selectedSetupId;
  return {
    ...fields,
    setupId,
    netPnl: calculateNetPnl(data.grossPnl, data.fees),
  };
}

async function cleanupScreenshotIfUnused(userId: string, url: string | null | undefined) {
  if (!url || !isOwnedScreenshotUrl(userId, url)) return;
  const references = await prisma.trade.count({
    where: {
      account: { is: { userId } },
      OR: [{ beforeScreenshotUrl: url }, { afterScreenshotUrl: url }],
    },
  });
  if (!references) await removeOwnedTradeScreenshot(userId, url);
}

export async function createTradeAction(input: unknown): Promise<ActionResult> {
  const parsed = tradeFormSchema.safeParse(input);
  if (!parsed.success) return validationResult(parsed.error);
  const userId = await requireUserId();
  const relationError = await validateOwnedRelations(userId, parsed.data);
  if (relationError) return { ok: false, message: relationError };

  try {
    const { mistakeTagIds } = parsed.data;
    await prisma.$transaction(async (tx) => {
      const setupId = await resolveSetupId(tx, userId, parsed.data);
      await tx.trade.create({
        data: {
          ...tradeData(parsed.data, setupId),
          mistakeTags: { create: mistakeTagIds.map((tagId) => ({ tag: { connect: { id: tagId } } })) },
        },
      });
    });
    revalidatePath("/app/trades");
    revalidatePath("/app/trades/new");
    if (parsed.data.setupName) revalidatePath("/app/playbook");
    revalidatePath("/app/dashboard");
    return { ok: true, message: "Trade logged." };
  } catch {
    return { ok: false, message: "We couldn't save this trade. Please try again." };
  }
}

export async function updateTradeAction(id: string, input: unknown): Promise<ActionResult> {
  const validId = z.string().trim().min(1).max(120).safeParse(id);
  const parsed = tradeFormSchema.safeParse(input);
  if (!validId.success) return { ok: false, message: "This trade could not be found." };
  if (!parsed.success) return validationResult(parsed.error);
  const userId = await requireUserId();

  const existing = await prisma.trade.findFirst({
    where: { id: validId.data, account: { is: { userId } } },
    select: { id: true, accountId: true, beforeScreenshotUrl: true, afterScreenshotUrl: true },
  });
  if (!existing) return { ok: false, message: "This trade could not be found." };
  const relationError = await validateOwnedRelations(userId, parsed.data, existing.accountId);
  if (relationError) return { ok: false, message: relationError };

  try {
    const { mistakeTagIds } = parsed.data;
    await prisma.$transaction(async (tx) => {
      const owned = await tx.trade.findFirst({
        where: { id: validId.data, account: { is: { userId } } },
        select: { id: true },
      });
      if (!owned) throw new Error("Trade no longer belongs to this account.");
      const setupId = await resolveSetupId(tx, userId, parsed.data);
      await tx.trade.update({ where: { id: validId.data }, data: tradeData(parsed.data, setupId) });
      await tx.tradeMistake.deleteMany({ where: { tradeId: validId.data } });
      if (mistakeTagIds.length) {
        await tx.tradeMistake.createMany({ data: mistakeTagIds.map((tagId) => ({ tradeId: validId.data, tagId })) });
      }
    });
    await Promise.all([
      cleanupScreenshotIfUnused(userId, existing.beforeScreenshotUrl),
      cleanupScreenshotIfUnused(userId, existing.afterScreenshotUrl),
    ]);
    revalidatePath("/app/trades");
    revalidatePath(`/app/trades/${validId.data}`);
    revalidatePath("/app/trades/new");
    if (parsed.data.setupName) revalidatePath("/app/playbook");
    revalidatePath("/app/dashboard");
    return { ok: true, redirectTo: `/app/trades/${validId.data}`, message: "Trade updated." };
  } catch {
    return { ok: false, message: "We couldn't update this trade. Please try again." };
  }
}

export async function deleteTradeAction(id: string): Promise<ActionResult> {
  const validId = z.string().trim().min(1).max(120).safeParse(id);
  if (!validId.success) return { ok: false, message: "This trade could not be found." };
  const userId = await requireUserId();
  const trade = await prisma.trade.findFirst({
    where: { id: validId.data, account: { is: { userId } } },
    select: { id: true, beforeScreenshotUrl: true, afterScreenshotUrl: true },
  });
  if (!trade) return { ok: false, message: "This trade could not be found." };

  await prisma.trade.delete({ where: { id: trade.id } });
  await Promise.all([
    cleanupScreenshotIfUnused(userId, trade.beforeScreenshotUrl),
    cleanupScreenshotIfUnused(userId, trade.afterScreenshotUrl),
  ]);
  revalidatePath("/app/trades");
  revalidatePath("/app/dashboard");
  return { ok: true, redirectTo: "/app/trades", message: "Trade deleted." };
}

export async function bulkTradeAction(input: unknown): Promise<ActionResult> {
  const parsed = bulkTradeActionSchema.safeParse(input);
  if (!parsed.success) return validationResult(parsed.error);
  const userId = await requireUserId();
  const ids = [...new Set(parsed.data.ids)];
  const ownedTrades = await prisma.trade.findMany({
    where: { id: { in: ids }, account: { is: { userId } } },
    select: { id: true, beforeScreenshotUrl: true, afterScreenshotUrl: true },
  });
  if (ownedTrades.length !== ids.length) return { ok: false, message: "One or more selected trades are unavailable." };

  if (parsed.data.action === "set-setup" && parsed.data.setupId) {
    const setup = await prisma.playbookSetup.findFirst({ where: { id: parsed.data.setupId, userId }, select: { id: true } });
    if (!setup) return { ok: false, message: "The selected setup is unavailable." };
  }

  await prisma.$transaction(async (tx) => {
    if (parsed.data.action === "delete") {
      await tx.trade.deleteMany({ where: { id: { in: ids } } });
    } else {
      await tx.trade.updateMany({ where: { id: { in: ids } }, data: { setupId: parsed.data.setupId } });
    }
  });

  if (parsed.data.action === "delete") {
    const urls = new Set(ownedTrades.flatMap((trade) => [trade.beforeScreenshotUrl, trade.afterScreenshotUrl].filter((url): url is string => Boolean(url))));
    await Promise.all([...urls].map((url) => cleanupScreenshotIfUnused(userId, url)));
  }
  revalidatePath("/app/trades");
  revalidatePath("/app/dashboard");
  return { ok: true, message: parsed.data.action === "delete" ? `${ids.length} trade${ids.length === 1 ? "" : "s"} deleted.` : "Setup updated for selected trades." };
}
