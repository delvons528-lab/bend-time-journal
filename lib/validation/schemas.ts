import { z } from "zod";
import { MAX_SCREENSHOT_BYTES, MAX_SCREENSHOT_SIZE_LABEL } from "@/lib/upload-limits";
import { ACCOUNT_TYPES, DIRECTIONS, RISK_UNITS } from "@/types";

const email = z.string().trim().email("Enter a valid email address.").max(254).transform((value) => value.toLowerCase());
const password = z.string()
  .min(8, "Use at least 8 characters.")
  .max(72, "Password must be 72 characters or fewer.")
  .refine((value) => new TextEncoder().encode(value).length <= 72, "Password is too long.");

const rememberMe = z.union([z.boolean(), z.string()])
  .optional()
  .transform((value) => value === true || value === "true" || value === "on" || value === "1");

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password.").max(72),
  rememberMe,
});

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(80),
  email,
  password,
  confirmPassword: z.string(),
  acceptedTerms: z.boolean().refine(Boolean, "Please agree to the Terms to continue."),
}).refine((values) => values.password === values.confirmPassword, {
  path: ["confirmPassword"],
  message: "Passwords do not match.",
});

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z.object({
  password,
  confirmPassword: z.string(),
}).refine((values) => values.password === values.confirmPassword, {
  path: ["confirmPassword"],
  message: "Passwords do not match.",
});

export const onboardingProfileSchema = z.object({
  timezone: z.string().trim().min(1).max(80).refine((value) => {
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: value });
      return true;
    } catch {
      return false;
    }
  }, "Choose a valid timezone."),
  baseCurrency: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/, "Use a three-letter currency code."),
});

export const tradingAccountSchema = z.object({
  name: z.string().trim().min(2, "Enter an account name.").max(80),
  type: z.enum(ACCOUNT_TYPES),
  broker: z.string().trim().max(80).optional().transform((value) => value || null),
  startingBalance: z.coerce.number().finite().positive("Balance must be greater than zero."),
  dailyDrawdownLimit: z.coerce.number().finite().positive("Enter a daily drawdown limit."),
  maxDrawdownLimit: z.coerce.number().finite().positive("Enter a maximum drawdown limit."),
  monthlyProfitTarget: z.coerce.number().finite().min(0, "Target cannot be negative."),
  currency: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/, "Use a three-letter currency code."),
});

export const playbookSetupSchema = z.object({
  name: z.string().trim().min(2, "Enter a setup name.").max(80),
  description: z.string().trim().max(500).default(""),
  entryCriteria: z.array(z.string().trim().min(2).max(160)).max(50),
});

const nullableNumber = z.preprocess(
  (value) => value === "" || value === undefined || (typeof value === "number" && Number.isNaN(value)) ? null : value,
  z.union([
    z.number().finite(),
    z.string().trim().min(1).transform(Number).pipe(z.number().finite()),
  ]).nullable(),
);

const nullableDate = z.preprocess(
  (value) => value === "" || value === undefined ? null : value,
  z.union([
    z.date(),
    z.string().trim().min(1).transform((value) => new Date(value)).pipe(z.date()),
  ]).nullable(),
);

const nullableText = (max: number) => z.preprocess(
  (value) => value === "" || value === undefined ? null : value,
  z.string().trim().max(max).nullable(),
);

const nullableBoolean = z.preprocess(
  (value) => value === "" || value === undefined ? null : value,
  z.union([
    z.boolean(),
    z.literal("true").transform(() => true),
    z.literal("false").transform(() => false),
  ]).nullable(),
);

export const tradeFormSchema = z.object({
  accountId: z.string().trim().min(1, "Choose an account.").max(120),
  symbol: z.string().trim().toUpperCase().min(3, "Enter a symbol.").max(20).regex(/^[A-Z0-9._/-]+$/, "Use letters or numbers for the symbol."),
  direction: z.enum(DIRECTIONS),
  session: z.string().trim().min(1, "Enter a session or time window.").max(40, "Use 40 characters or fewer."),
  entryAt: z.coerce.date().refine((value) => Number.isFinite(value.getTime()), "Enter a valid entry date."),
  exitAt: nullableDate,
  plannedEntry: nullableNumber,
  actualEntry: z.coerce.number().finite().positive("Enter a valid entry price."),
  stopLoss: nullableNumber,
  takeProfit: nullableNumber,
  actualExit: nullableNumber,
  lotSize: z.coerce.number().finite().positive("Lot size must be greater than zero."),
  initialRisk: z.coerce.number().finite().positive("Initial risk must be greater than zero."),
  fees: nullableNumber.transform((value) => value ?? 0).refine((value) => value >= 0, "Fees cannot be negative."),
  grossPnl: nullableNumber,
  exitReason: nullableText(80),
  setupId: nullableText(120),
  setupName: nullableText(80),
  marketCondition: nullableText(80),
  preEmotion: nullableText(40),
  postEmotion: nullableText(40),
  planFollowed: nullableBoolean,
  executionRating: nullableNumber.refine((value) => value === null || (Number.isInteger(value) && value >= 1 && value <= 5), "Choose a rating from 1 to 5."),
  mistakeTagIds: z.array(z.string().trim().min(1).max(120)).max(30),
  preTradeThesis: z.string().trim().max(4000),
  postTradeNotes: z.string().trim().max(6000),
  beforeScreenshotUrl: nullableText(300),
  afterScreenshotUrl: nullableText(300),
}).superRefine((trade, ctx) => {
  if (trade.setupId && trade.setupName) {
    ctx.addIssue({ code: "custom", path: ["setupName"], message: "Choose a Playbook setup or enter a new strategy, not both." });
  }
  if (trade.setupName && trade.setupName.length < 2) {
    ctx.addIssue({ code: "custom", path: ["setupName"], message: "Enter at least 2 characters for the strategy name." });
  }
  if (trade.exitAt && trade.exitAt <= trade.entryAt) {
    ctx.addIssue({ code: "custom", path: ["exitAt"], message: "Exit time must be after entry time." });
  }
  if (trade.actualExit !== null && !trade.exitAt) {
    ctx.addIssue({ code: "custom", path: ["exitAt"], message: "Add an exit time when entering an exit price." });
  }
  if (trade.exitAt && trade.actualExit === null) {
    ctx.addIssue({ code: "custom", path: ["actualExit"], message: "Add an exit price when entering an exit time." });
  }
  if (trade.actualExit !== null && trade.actualExit <= 0) {
    ctx.addIssue({ code: "custom", path: ["actualExit"], message: "Exit price must be greater than zero." });
  }
  if (trade.stopLoss !== null) {
    const invalidStop = trade.direction === "Long" ? trade.stopLoss >= trade.actualEntry : trade.stopLoss <= trade.actualEntry;
    if (invalidStop) ctx.addIssue({ code: "custom", path: ["stopLoss"], message: "Stop loss must be below entry for longs and above entry for shorts." });
  }
  if (trade.takeProfit !== null) {
    const invalidTarget = trade.direction === "Long" ? trade.takeProfit <= trade.actualEntry : trade.takeProfit >= trade.actualEntry;
    if (invalidTarget) ctx.addIssue({ code: "custom", path: ["takeProfit"], message: "Take profit must be above entry for longs and below entry for shorts." });
  }
  if (trade.exitAt === null && trade.grossPnl !== null) {
    ctx.addIssue({ code: "custom", path: ["grossPnl"], message: "Close the trade before recording gross P&L." });
  }
});

export const tradeListFilterSchema = z.object({
  q: z.string().trim().max(100).optional().default(""),
  direction: z.enum(DIRECTIONS).optional(),
  session: z.string().trim().min(1).max(40).optional(),
  setupId: z.string().trim().max(120).optional(),
  exitReason: z.string().trim().max(80).optional(),
  mistakeTagId: z.string().trim().max(120).optional(),
  outcome: z.enum(["win", "loss", "breakeven", "open"]).optional(),
  planFollowed: z.enum(["yes", "no"]).optional(),
  sort: z.enum(["entryAt", "symbol", "direction", "session", "setup", "netPnl", "rMultiple", "exitReason", "planFollowed", "executionRating"]).optional().default("entryAt"),
  order: z.enum(["asc", "desc"]).optional().default("desc"),
  page: z.coerce.number().int().min(1).max(100_000).optional().default(1),
});

export const bulkTradeActionSchema = z.object({
  ids: z.array(z.string().trim().min(1).max(120)).min(1).max(50),
  action: z.enum(["delete", "set-setup"]),
  setupId: nullableText(120),
});

const allowedScreenshotMimeTypes = ["image/png", "image/jpeg", "image/webp"] as const;
export const screenshotUploadSchema = z.object({
  file: z.custom<File>((value) => typeof File !== "undefined" && value instanceof File, "Choose a PNG, JPG, or WebP image.")
    .refine((file) => file.size > 0 && file.size <= MAX_SCREENSHOT_BYTES, `Choose an image ${MAX_SCREENSHOT_SIZE_LABEL} or smaller.`)
    .refine((file) => allowedScreenshotMimeTypes.includes(file.type as (typeof allowedScreenshotMimeTypes)[number]), "Use a PNG, JPG, or WebP image."),
});

export const riskUnitSchema = z.enum(RISK_UNITS);
export const profileNameSchema = z.object({
  name: z.string().trim().min(2, "Enter at least 2 characters.").max(80, "Use 80 characters or fewer."),
});
export const userPreferencesSchema = z.object({
  timezone: onboardingProfileSchema.shape.timezone,
  baseCurrency: onboardingProfileSchema.shape.baseCurrency,
  riskUnit: riskUnitSchema,
  defaultRisk: z.coerce.number().finite().positive("Default risk must be greater than zero."),
});

export type LoginInput = z.input<typeof loginSchema>;
export type RegisterInput = z.input<typeof registerSchema>;
export type TradingAccountInput = z.input<typeof tradingAccountSchema>;
