import "server-only";
import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";

export function rateLimitKey(scope: string, identity: string) {
  const digest = createHash("sha256").update(`${scope}:${identity.trim().toLowerCase()}`).digest("hex");
  return `${scope}:${digest}`;
}

export async function consumeRateLimit(key: string, limit: number, windowMs: number) {
  const now = new Date();
  const staleAt = new Date(now.getTime() - windowMs);

  try {
    return await prisma.$transaction(async (tx) => {
      const current = await tx.rateLimit.findUnique({ where: { key } });
      if (!current) {
        await tx.rateLimit.create({ data: { key, attempts: 1, windowStartedAt: now } });
        return true;
      }

      if (current.windowStartedAt <= staleAt) {
        await tx.rateLimit.update({
          where: { key },
          data: { attempts: 1, windowStartedAt: now },
        });
        return true;
      }

      if (current.attempts >= limit) return false;
      await tx.rateLimit.update({ where: { key }, data: { attempts: { increment: 1 } } });
      return true;
    });
  } catch {
    // Fail closed if the counter cannot be updated (including a concurrent first insert).
    return false;
  }
}

export async function clearRateLimit(key: string) {
  await prisma.rateLimit.deleteMany({ where: { key } });
}
