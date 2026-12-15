import "dotenv/config";
import { PrismaClient } from "../generated/prisma/client";
import { defaultTags } from "../lib/default-tag-data";
import { createPrismaAdapter } from "../lib/prisma-adapter";
import { isOwnedScreenshotUrl, removeOwnedTradeScreenshot } from "../lib/storage";

const DEMO_EMAIL = "demo@bendtime.dev";
const DEMO_PASSWORD_HASH = "$2b$12$M4ZK1M4HpQuNtaguJQDtF.FQb9dQF40If/9t879LI99YwyeFG9W5G";
const DEMO_USER_ID = "demo-user";
const PERSONAL_ACCOUNT_ID = "demo-account-personal";
const PROP_ACCOUNT_ID = "demo-account-prop";
const DAY = 24 * 60 * 60 * 1000;

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL must be set.");
const adapter = createPrismaAdapter(databaseUrl);
const prisma = new PrismaClient({ adapter });

const round = (value: number) => Math.round(value * 100) / 100;

async function seed() {
  const user = await prisma.user.upsert({
    where: { email: DEMO_EMAIL },
    update: {
      name: "Demo Trader",
      passwordHash: DEMO_PASSWORD_HASH,
      timezone: "Africa/Nairobi",
      baseCurrency: "USD",
      onboardingCompletedAt: new Date(),
    },
    create: {
      id: DEMO_USER_ID,
      name: "Demo Trader",
      email: DEMO_EMAIL,
      passwordHash: DEMO_PASSWORD_HASH,
      timezone: "Africa/Nairobi",
      baseCurrency: "USD",
      emailVerified: new Date(),
      onboardingCompletedAt: new Date(),
    },
  });

  const [personal, prop] = await Promise.all([
    prisma.tradingAccount.upsert({
      where: { id: PERSONAL_ACCOUNT_ID },
      update: { name: "Personal account", type: "Personal", startingBalance: 10000, dailyDrawdownLimit: 350, maxDrawdownLimit: 900, monthlyProfitTarget: 750, currency: "USD", isArchived: false, userId: user.id },
      create: { id: PERSONAL_ACCOUNT_ID, userId: user.id, name: "Personal account", type: "Personal", startingBalance: 10000, dailyDrawdownLimit: 350, maxDrawdownLimit: 900, monthlyProfitTarget: 750, currency: "USD" },
    }),
    prisma.tradingAccount.upsert({
      where: { id: PROP_ACCOUNT_ID },
      update: { name: "Prop evaluation", broker: "Demo broker", type: "Prop Challenge", startingBalance: 25000, dailyDrawdownLimit: 1250, maxDrawdownLimit: 2500, monthlyProfitTarget: 1500, currency: "USD", isArchived: false, userId: user.id },
      create: { id: PROP_ACCOUNT_ID, userId: user.id, name: "Prop evaluation", broker: "Demo broker", type: "Prop Challenge", startingBalance: 25000, dailyDrawdownLimit: 1250, maxDrawdownLimit: 2500, monthlyProfitTarget: 1500, currency: "USD" },
    }),
  ]);

  const accountIds = [personal.id, prop.id];
  const previousTrades = await prisma.trade.findMany({
    where: { accountId: { in: accountIds } },
    select: { beforeScreenshotUrl: true, afterScreenshotUrl: true },
  });
  await prisma.trade.deleteMany({ where: { accountId: { in: accountIds } } });
  await prisma.importBatch.deleteMany({ where: { userId: user.id } });
  const screenshotUrls = new Set(previousTrades.flatMap((trade) => [trade.beforeScreenshotUrl, trade.afterScreenshotUrl].filter((url): url is string => Boolean(url))));
  await Promise.all([...screenshotUrls].map(async (url) => {
    if (!isOwnedScreenshotUrl(user.id, url)) return;
    const references = await prisma.trade.count({ where: { account: { is: { userId: user.id } }, OR: [{ beforeScreenshotUrl: url }, { afterScreenshotUrl: url }] } });
    if (!references) await removeOwnedTradeScreenshot(user.id, url);
  }));
  await prisma.playbookSetup.deleteMany({ where: { userId: user.id } });
  await prisma.tag.deleteMany({ where: { userId: user.id } });
  await prisma.user.update({ where: { id: user.id }, data: { defaultAccountId: personal.id } });

  const tagMap = new Map<string, string>();
  for (const [position, [type, name]] of defaultTags.entries()) {
    const tag = await prisma.tag.create({ data: { userId: user.id, type, name, position } });
    tagMap.set(type + ":" + name, tag.id);
  }

  const setupSpecs = [
    { name: "London Breakout Retest", description: "Trade a clear break of the London range after price returns to test the level.", criteria: ["Higher-timeframe direction is clear", "Price retested a planned level", "Risk and target fit the setup"] },
    { name: "Trend Pullback", description: "Join a directional move after a controlled pullback into a planned area.", criteria: ["Trend structure is intact", "Pullback reaches a marked zone", "Entry has clear invalidation"] },
  ];
  const setups = [];
  for (const spec of setupSpecs) {
    const setup = await prisma.playbookSetup.create({
      data: {
        userId: user.id,
        name: spec.name,
        description: spec.description,
        entryCriteria: { create: spec.criteria.map((label, position) => ({ label, position })) },
      },
    });
    setups.push(setup);
  }

  const symbols = ["EURUSD", "GBPUSD", "USDJPY", "AUDUSD", "EURJPY", "GBPJPY"];
  const sessions = ["Asia", "London", "NY AM", "NY PM"];
  const resultsInR = [1.4, -1, 0.9, 1.7, -0.8, 1.1, -1, 2, -0.6, 1.5];
  const emotions = ["Calm", "Confident", "Anxious", "Greedy", "Fearful", "Focused"];
  const mistakeNames = ["FOMO entry", "Moved stop loss", "Oversized", "Early exit", "Revenge trade", "No setup"];
  const now = new Date();

  for (let index = 0; index < 60; index += 1) {
    const account = index % 2 === 0 ? personal : prop;
    const symbol = symbols[(index * 5 + 2) % symbols.length];
    const direction = index % 3 === 0 ? "Short" : "Long";
    const session = sessions[(index * 3 + 1) % sessions.length];
    const resultR = resultsInR[index % resultsInR.length];
    const risk = account.id === personal.id ? 80 + (index % 4) * 15 : 150 + (index % 5) * 20;
    const fee = round(2 + (index % 4) * 0.75);
    const grossPnl = round(risk * resultR);
    const netPnl = round(grossPnl - fee);
    const daysAgo = 89 - Math.floor(index * 89 / 60);
    const entryAt = new Date(now.getTime() - daysAgo * DAY);
    entryAt.setUTCHours(6 + (index % 12), (index * 17) % 60, 0, 0);
    const durationMinutes = 22 + ((index * 37) % 265);
    const exitAt = new Date(entryAt.getTime() + durationMinutes * 60 * 1000);
    const isJpy = symbol.includes("JPY");
    const entryPrice = isJpy ? 148 + (index % 140) / 100 : 1.04 + (index % 220) / 10000;
    const priceStep = isJpy ? 0.12 : 0.0012;
    const sign = direction === "Long" ? 1 : -1;
    const plannedEntry = round(entryPrice - sign * priceStep * 0.12);
    const actualEntry = round(entryPrice);
    const stopLoss = round(actualEntry - sign * priceStep);
    const takeProfit = round(actualEntry + sign * priceStep * 2);
    const actualExit = round(actualEntry + sign * priceStep * resultR);
    const followedPlan = index % 7 !== 0 && index % 11 !== 0;
    const mistake = followedPlan ? null : mistakeNames[index % mistakeNames.length];
    const setup = setups[index % 3 === 0 ? 0 : 1];
    const preEmotion = emotions[index % emotions.length];
    const postEmotion = resultR > 0 ? "Calm" : "Frustrated";
    const lotSize = round(0.1 + (index % 5) * 0.1);

    await prisma.trade.create({
      data: {
        accountId: account.id,
        symbol,
        direction,
        session,
        entryAt,
        exitAt,
        plannedEntry,
        actualEntry,
        stopLoss,
        takeProfit,
        actualExit,
        lotSize,
        initialRisk: risk,
        fees: fee,
        grossPnl,
        netPnl,
        exitReason: resultR >= 1.7 ? "TP Hit" : resultR < 0 ? "SL Hit" : "Manual close",
        setupId: setup.id,
        marketCondition: ["Trending", "Ranging", "High volatility", "News-driven"][index % 4],
        preEmotion,
        postEmotion,
        planFollowed: followedPlan,
        executionRating: 2 + (index % 4),
        preTradeThesis: "Price returned to a planned level with the session structure still intact.",
        postTradeNotes: resultR > 0 ? "Waited for the planned confirmation and managed the exit to the target." : "Review whether the entry met every setup condition before taking a similar trade.",
        createdAt: exitAt,
        mistakeTags: mistake ? { create: { tag: { connect: { id: tagMap.get("Mistake:" + mistake)! } } } } : undefined,
      },
    });
  }

  console.info("Seeded demo@bendtime.dev with two accounts and 60 illustrative trades.");
}

seed()
  .catch((error) => {
    console.error("Database seed failed.", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
