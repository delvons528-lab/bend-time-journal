import "server-only";
import { prisma } from "@/lib/prisma";
import { defaultTags } from "@/lib/default-tag-data";

export async function ensureDefaultTags(userId: string) {
  await Promise.all(defaultTags.map(([type, name], position) => prisma.tag.upsert({
    where: { userId_type_name: { userId, type, name } },
    create: { userId, type, name, position },
    update: {},
  })));
}
