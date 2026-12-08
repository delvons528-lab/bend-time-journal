import "server-only";
import { PrismaClient } from "@/generated/prisma/client";
import { createPrismaAdapter } from "@/lib/prisma-adapter";

const databaseUrl = process.env.DATABASE_URL ?? "file:./prisma/dev.db";
const adapter = createPrismaAdapter(databaseUrl);
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? new PrismaClient({ adapter });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
