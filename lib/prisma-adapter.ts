import { PrismaPg } from "@prisma/adapter-pg";

export function createPrismaAdapter(databaseUrl: string) {
  if (!databaseUrl.startsWith("postgres://") && !databaseUrl.startsWith("postgresql://")) {
    throw new Error("DATABASE_URL must use PostgreSQL.");
  }

  const driverUrl = new URL(databaseUrl);
  driverUrl.searchParams.delete("pgbouncer");

  return new PrismaPg({ connectionString: driverUrl.toString() });
}
