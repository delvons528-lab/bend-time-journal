"use server";

import { revalidatePath } from "next/cache";
import { requireUserId } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { isOwnedScreenshotUrl, removeOwnedTradeScreenshot } from "@/lib/storage";
import type { ActionResult } from "@/types";

export async function undoImportAction(batchId: string): Promise<ActionResult> {
  if (typeof batchId !== "string" || !batchId.trim() || batchId.length > 120) return { ok: false, message: "This import could not be found." };
  const userId = await requireUserId();
  const batch = await prisma.importBatch.findFirst({
    where: { id: batchId, userId },
    select: { id: true, fileName: true },
  });
  if (!batch) return { ok: false, message: "This import could not be found." };

  const imageRows = await prisma.trade.findMany({
    where: { importBatchId: batch.id, account: { is: { userId } } },
    select: { beforeScreenshotUrl: true, afterScreenshotUrl: true },
  });
  await prisma.$transaction(async (tx) => {
    await tx.trade.deleteMany({ where: { importBatchId: batch.id, account: { is: { userId } } } });
    await tx.importBatch.delete({ where: { id: batch.id } });
  });

  const screenshotUrls = new Set(imageRows.flatMap((trade) => [trade.beforeScreenshotUrl, trade.afterScreenshotUrl].filter((url): url is string => Boolean(url))));
  await Promise.all([...screenshotUrls].map(async (url) => {
    if (!isOwnedScreenshotUrl(userId, url)) return;
    try {
      const references = await prisma.trade.count({ where: { account: { is: { userId } }, OR: [{ beforeScreenshotUrl: url }, { afterScreenshotUrl: url }] } });
      if (!references) {
        await removeOwnedTradeScreenshot(userId, url);
      }
    } catch {
      // The import has already been undone; a failed file cleanup should not reverse that result.
    }
  }));

  revalidatePath("/app/import");
  revalidatePath("/app/trades");
  revalidatePath("/app/dashboard");
  revalidatePath("/app/calendar");
  revalidatePath("/app/analytics");
  return { ok: true, message: `Import ${batch.fileName} was undone.` };
}
