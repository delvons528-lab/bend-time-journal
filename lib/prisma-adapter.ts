import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaPg } from "@prisma/adapter-pg";

export function createPrismaAdapter(databaseUrl: string) {
  return databaseUrl.startsWith("postgres://") || databaseUrl.startsWith("postgresql://")
    ? new PrismaPg({ connectionString: databaseUrl })
    : new PrismaBetterSqlite3({ url: databaseUrl });
}
