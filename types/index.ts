export const ACCOUNT_TYPES = ["Personal", "Prop Challenge", "Prop Funded", "Demo"] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];

export const DIRECTIONS = ["Long", "Short"] as const;
export type TradeDirection = (typeof DIRECTIONS)[number];

export const SESSIONS = ["Asia", "London", "NY AM", "NY PM"] as const;
export type TradingSession = (typeof SESSIONS)[number];

export const RISK_UNITS = ["USD", "PERCENT"] as const;
export type RiskUnit = (typeof RISK_UNITS)[number];

export const DATE_RANGES = ["today", "week", "month", "30d", "year", "all", "custom"] as const;
export type DateRangePreset = (typeof DATE_RANGES)[number];

export type AccountOption = {
  id: string;
  name: string;
  type: string;
  currency: string;
  startingBalance: number;
};

export type AccountStatusOption = AccountOption & {
  currentBalance: number;
  maxDrawdown: number;
  maxDrawdownLimit: number;
  maxDrawdownProgress: number | null;
};

export type AppUser = {
  id: string;
  name: string;
  email: string;
  image: string | null;
  timezone: string;
  baseCurrency: string;
  defaultAccountId: string | null;
};

export type ActionResult = {
  ok: boolean;
  message?: string;
  redirectTo?: string;
  fieldErrors?: Record<string, string[]>;
};
