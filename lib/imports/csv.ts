export const IMPORT_FIELDS = [
  { key: "symbol", label: "Symbol", required: true, aliases: ["symbol", "instrument", "market", "ticker"] },
  { key: "direction", label: "Direction", required: true, aliases: ["direction", "side", "buysell", "type"] },
  { key: "session", label: "Session", required: false, aliases: ["session", "tradingsession"] },
  { key: "entryAt", label: "Entry date/time", required: true, aliases: ["entryat", "entrydate", "entrytime", "opentime", "opendate", "datetime", "date"] },
  { key: "exitAt", label: "Exit date/time", required: false, aliases: ["exitat", "exitdate", "exittime", "closetime", "closedate"] },
  { key: "plannedEntry", label: "Planned entry", required: false, aliases: ["plannedentry", "plannedprice"] },
  { key: "actualEntry", label: "Entry price", required: true, aliases: ["actualentry", "entryprice", "openprice", "priceopen"] },
  { key: "stopLoss", label: "Stop loss", required: false, aliases: ["stoploss", "sl"] },
  { key: "takeProfit", label: "Take profit", required: false, aliases: ["takeprofit", "tp"] },
  { key: "actualExit", label: "Exit price", required: false, aliases: ["actualexit", "exitprice", "closeprice", "priceclose"] },
  { key: "lotSize", label: "Lot size / volume", required: true, aliases: ["lotsize", "lots", "volume", "quantity"] },
  { key: "initialRisk", label: "Initial risk", required: false, aliases: ["initialrisk", "riskamount", "risk"] },
  { key: "fees", label: "Fees", required: false, aliases: ["fees", "commission", "commissions", "swap"] },
  { key: "grossPnl", label: "Gross P&L", required: false, aliases: ["grosspnl", "grosspl", "grossprofit"] },
  { key: "netPnl", label: "Net P&L", required: false, aliases: ["netpnl", "netpl", "netprofit", "profitloss", "netresult"] },
  { key: "exitReason", label: "Exit reason", required: false, aliases: ["exitreason", "closereason"] },
  { key: "setupName", label: "Setup name", required: false, aliases: ["setup", "setupname", "strategy"] },
  { key: "marketCondition", label: "Market condition", required: false, aliases: ["marketcondition", "condition"] },
  { key: "preEmotion", label: "Pre-trade emotion", required: false, aliases: ["preemotion", "emotionbefore"] },
  { key: "postEmotion", label: "Post-trade emotion", required: false, aliases: ["postemotion", "emotionafter"] },
  { key: "planFollowed", label: "Plan followed", required: false, aliases: ["planfollowed", "followedplan"] },
  { key: "executionRating", label: "Execution rating (1–5)", required: false, aliases: ["executionrating", "rating"] },
  { key: "preTradeThesis", label: "Pre-trade thesis", required: false, aliases: ["pretradethesis", "thesis", "entrynotes"] },
  { key: "postTradeNotes", label: "Post-trade notes", required: false, aliases: ["posttradenotes", "notes", "comments"] },
] as const;

export type ImportField = (typeof IMPORT_FIELDS)[number]["key"];
export type ImportMapping = Record<ImportField, number | null>;
export type CsvRow = { lineNumber: number; cells: string[] };
export type ParsedCsv = { headers: string[]; rows: CsvRow[] };
export type ImportSession = string;
export type ImportDirection = "Long" | "Short";

export type ImportedTradeRow = {
  symbol: string;
  direction: ImportDirection;
  session: ImportSession;
  entryAt: Date;
  exitAt: Date | null;
  plannedEntry: number | null;
  actualEntry: number;
  stopLoss: number | null;
  takeProfit: number | null;
  actualExit: number | null;
  lotSize: number;
  initialRisk: number;
  fees: number;
  grossPnl: number | null;
  exitReason: string | null;
  setupName: string | null;
  marketCondition: string | null;
  preEmotion: string | null;
  postEmotion: string | null;
  planFollowed: boolean | null;
  executionRating: number | null;
  preTradeThesis: string;
  postTradeNotes: string;
};

export type ImportRowResult = { lineNumber: number; trade: ImportedTradeRow | null; errors: string[] };

const timezoneFormatters = new Map<string, Intl.DateTimeFormat>();

export function emptyImportMapping(): ImportMapping {
  return Object.fromEntries(IMPORT_FIELDS.map(({ key }) => [key, null])) as ImportMapping;
}

function normalizedHeader(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function autoMapHeaders(headers: string[]): ImportMapping {
  const mapping = emptyImportMapping();
  for (const field of IMPORT_FIELDS) {
    const aliases = new Set(field.aliases.map(normalizedHeader));
    const index = headers.findIndex((header) => aliases.has(normalizedHeader(header)));
    if (index >= 0) mapping[field.key] = index;
  }
  return mapping;
}

export function validateImportMapping(value: unknown, headerCount: number): ImportMapping | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const source = value as Record<string, unknown>;
  const mapping = emptyImportMapping();
  for (const { key } of IMPORT_FIELDS) {
    const column = source[key];
    if (column === null || column === undefined || column === "") continue;
    if (typeof column !== "number" || !Number.isInteger(column) || column < 0 || column >= headerCount) return null;
    mapping[key] = column;
  }
  return mapping;
}

export function parseCsv(text: string): ParsedCsv {
  const source = text.replace(/^\uFEFF/, "");
  const records: CsvRow[] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  let lineNumber = 1;
  let recordLine = 1;

  for (let index = 0; index < source.length; index += 1) {
    const char = source[index] ?? "";
    if (quoted) {
      if (char === '"' && source[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        cell += char;
        if (char === "\n") lineNumber += 1;
        else if (char === "\r" && source[index + 1] !== "\n") lineNumber += 1;
      }
      continue;
    }

    if (char === '"' && cell.length === 0) {
      quoted = true;
    } else if (char === ",") {
      row.push(cell);
      cell = "";
    } else if (char === "\n" || char === "\r") {
      row.push(cell);
      records.push({ lineNumber: recordLine, cells: row });
      row = [];
      cell = "";
      if (char === "\r" && source[index + 1] === "\n") index += 1;
      lineNumber += 1;
      recordLine = lineNumber;
    } else {
      cell += char;
    }
  }
  if (quoted) throw new Error("A quoted cell was not closed.");
  if (cell.length || row.length) {
    row.push(cell);
    records.push({ lineNumber: recordLine, cells: row });
  }
  if (!records.length || records[0]?.cells.every((header) => !header.trim())) throw new Error("The CSV needs a header row.");

  const headers = (records.shift()?.cells ?? []).map((header) => header.trim());
  const rows = records.filter(({ cells }) => cells.some((value) => value.trim().length > 0));
  return { headers, rows };
}

function cellFor(row: CsvRow, mapping: ImportMapping, field: ImportField) {
  const index = mapping[field];
  return index == null ? "" : (row.cells[index] ?? "").trim();
}

function parseNumber(value: string): number | null {
  if (!value) return null;
  const wrappedNegative = /^\(.*\)$/.test(value);
  let cleaned = value
    .replace(/^\((.*)\)$/, "$1")
    .replace(/[$€£¥₹\s]/g, "")
    .replace(/^(USD|EUR|GBP|JPY)/i, "")
    .replace(/(USD|EUR|GBP|JPY)$/i, "");
  if (cleaned.includes(",") && cleaned.includes(".") && cleaned.lastIndexOf(",") > cleaned.lastIndexOf(".")) {
    cleaned = cleaned.replaceAll(".", "").replace(",", ".");
  } else if (/^-?\d+,\d{1,2}$/.test(cleaned)) {
    cleaned = cleaned.replace(",", ".");
  } else {
    cleaned = cleaned.replaceAll(",", "");
  }
  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed)) return null;
  return wrappedNegative ? -parsed : parsed;
}

function localWallTimeToInstant(parts: { year: number; month: number; day: number; hour: number; minute: number; second: number; millisecond: number }, timezone: string) {
  const target = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second, parts.millisecond);
  let instant = target;
  let formatter = timezoneFormatters.get(timezone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
    timezoneFormatters.set(timezone, formatter);
  }
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const formatted = formatter.formatToParts(new Date(instant));
    const read = (type: string) => Number(formatted.find((part) => part.type === type)?.value);
    const observed = Date.UTC(read("year"), read("month") - 1, read("day"), read("hour"), read("minute"), read("second"), parts.millisecond);
    const correction = target - observed;
    instant += correction;
    if (!correction) break;
  }
  return new Date(instant);
}

function parseDate(value: string, timezone: string): Date | null {
  if (!value) return null;
  const toLocalInstant = (parts: { year: number; month: number; day: number; hour: number; minute: number; second: number; millisecond: number }) => {
    const check = new Date(Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second, parts.millisecond));
    if (check.getUTCFullYear() !== parts.year || check.getUTCMonth() + 1 !== parts.month || check.getUTCDate() !== parts.day || parts.hour > 23 || parts.minute > 59 || parts.second > 59) return null;
    try {
      return localWallTimeToInstant(parts, timezone);
    } catch {
      return null;
    }
  };
  const partsFrom = (year: string, month: string, day: string, hour = "0", minute = "0", second = "0", fraction = "0") => ({
    year: Number(year), month: Number(month), day: Number(day), hour: Number(hour), minute: Number(minute), second: Number(second), millisecond: Number(fraction.padEnd(3, "0")),
  });

  if (/^\d{5}(\.\d+)?$/.test(value)) {
    const serial = Number(value);
    if (serial >= 20_000 && serial <= 90_000) {
      const excelDate = new Date(Date.UTC(1899, 11, 30) + serial * 86_400_000);
      return toLocalInstant({
        year: excelDate.getUTCFullYear(), month: excelDate.getUTCMonth() + 1, day: excelDate.getUTCDate(),
        hour: excelDate.getUTCHours(), minute: excelDate.getUTCMinutes(), second: excelDate.getUTCSeconds(), millisecond: excelDate.getUTCMilliseconds(),
      });
    }
  }
  if (/(?:Z|GMT|UTC|[+-]\d{2}:?\d{2})$/i.test(value)) {
    const explicit = new Date(value);
    return Number.isFinite(explicit.getTime()) ? explicit : null;
  }
  const zoned = value.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?)?$/);
  if (zoned) {
    const [, year, month, day, hour = "0", minute = "0", second = "0", fraction = "0"] = zoned;
    return toLocalInstant(partsFrom(year!, month!, day!, hour, minute, second, fraction));
  }

  const yearFirst = value.match(/^(\d{4})[/.](\d{1,2})[/.](\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?)?$/);
  if (yearFirst) {
    const [, year, month, day, hour = "0", minute = "0", second = "0", fraction = "0"] = yearFirst;
    return toLocalInstant(partsFrom(year!, month!, day!, hour, minute, second, fraction));
  }

  const dayFirst = value.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?)?$/);
  if (dayFirst) {
    const [, day, month, year, hour = "0", minute = "0", second = "0", fraction = "0"] = dayFirst;
    return toLocalInstant(partsFrom(year!, month!, day!, hour, minute, second, fraction));
  }

  const slashDate = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?)?$/);
  if (slashDate) {
    const [, first, secondPart, year, hour = "0", minute = "0", second = "0", fraction = "0"] = slashDate;
    const firstNumber = Number(first);
    const secondNumber = Number(secondPart);
    if (firstNumber <= 12 && secondNumber <= 12) return null;
    const month = firstNumber > 12 ? secondPart! : first!;
    const day = firstNumber > 12 ? first! : secondPart!;
    return toLocalInstant(partsFrom(year!, month, day, hour, minute, second, fraction));
  }
  return null;
}

function parseDirection(value: string): ImportDirection | null {
  const normalized = value.trim().toLowerCase();
  if (["long", "buy", "b", "bull", "bullish"].includes(normalized)) return "Long";
  if (["short", "sell", "s", "bear", "bearish"].includes(normalized)) return "Short";
  return null;
}

function parseSession(value: string): ImportSession | null {
  const cleaned = value.trim().replace(/\s+/g, " ");
  if (!cleaned || cleaned.length > 40) return null;
  const normalized = cleaned.toLowerCase().replace(/[^a-z]/g, "");
  if (normalized === "asia" || normalized === "asian") return "Asia";
  if (normalized === "london" || normalized === "ldn") return "London";
  if (["nyam", "newyorkam", "newyorkmorning", "newyork"].includes(normalized)) return "NY AM";
  if (["nypm", "newyorkpm", "newyorkafternoon"].includes(normalized)) return "NY PM";
  return cleaned;
}

function parseBoolean(value: string): boolean | null | undefined {
  if (!value) return null;
  const normalized = value.toLowerCase();
  if (["yes", "y", "true", "1", "followed"].includes(normalized)) return true;
  if (["no", "n", "false", "0", "not followed"].includes(normalized)) return false;
  return undefined;
}

export function mapCsvRows(
  rows: CsvRow[],
  mapping: ImportMapping,
  defaults: { session: ImportSession; risk: number; timezone?: string },
): ImportRowResult[] {
  return rows.map((row) => {
    const errors: string[] = [];
    const text = (field: ImportField, max: number) => {
      const value = cellFor(row, mapping, field);
      if (value.length > max) errors.push(`${IMPORT_FIELDS.find((item) => item.key === field)?.label} is longer than ${max} characters.`);
      return value.slice(0, max);
    };
    const numeric = (field: ImportField, label: string, optional = true) => {
      const value = cellFor(row, mapping, field);
      if (!value && optional) return null;
      const parsed = parseNumber(value);
      if (parsed === null) errors.push(`${label} must be a number.`);
      return parsed;
    };

    const symbol = text("symbol", 20).toUpperCase();
    if (!symbol) errors.push("Symbol is required.");
    else if (!/^[A-Z0-9._/-]+$/.test(symbol)) errors.push("Symbol contains unsupported characters.");

    const direction = parseDirection(cellFor(row, mapping, "direction"));
    if (!direction) errors.push("Direction must be Long/Buy or Short/Sell.");
    const sessionText = cellFor(row, mapping, "session");
    const session = sessionText ? parseSession(sessionText) : defaults.session;
    if (!session) errors.push("Session or time window must be 40 characters or fewer.");
    const setupName = text("setupName", 80).trim() || null;
    if (setupName && setupName.length < 2) errors.push("Setup name must contain at least 2 characters.");

    const timezone = defaults.timezone ?? "UTC";
    const entryAt = parseDate(cellFor(row, mapping, "entryAt"), timezone);
    if (!entryAt) errors.push("Entry date/time is invalid.");
    const exitText = cellFor(row, mapping, "exitAt");
    const exitAt = exitText ? parseDate(exitText, timezone) : null;
    if (exitText && !exitAt) errors.push("Exit date/time is invalid.");

    const actualEntry = numeric("actualEntry", "Entry price", false);
    const actualExit = numeric("actualExit", "Exit price");
    const plannedEntry = numeric("plannedEntry", "Planned entry");
    const stopLoss = numeric("stopLoss", "Stop loss");
    const takeProfit = numeric("takeProfit", "Take profit");
    const lotSize = numeric("lotSize", "Lot size", false);
    const mappedRisk = numeric("initialRisk", "Initial risk");
    const risk = mappedRisk ?? defaults.risk;
    const feesValue = numeric("fees", "Fees");
    const fees = Math.abs(feesValue ?? 0);
    const grossValue = numeric("grossPnl", "Gross P&L");
    const netValue = numeric("netPnl", "Net P&L");
    let grossPnl = grossValue;
    if (grossValue !== null && netValue !== null && Math.abs((grossValue - fees) - netValue) > 0.01) {
      errors.push("Gross P&L, fees, and net P&L do not match.");
    } else if (grossValue === null && netValue !== null) {
      grossPnl = netValue + fees;
    }

    if (actualEntry !== null && actualEntry <= 0) errors.push("Entry price must be greater than zero.");
    if (actualExit !== null && actualExit <= 0) errors.push("Exit price must be greater than zero.");
    if (lotSize !== null && lotSize <= 0) errors.push("Lot size must be greater than zero.");
    if (risk <= 0 || !Number.isFinite(risk)) errors.push("Initial risk must be greater than zero.");
    if (exitAt && !actualExit) errors.push("An exit price is required when an exit time is provided.");
    if (actualExit !== null && !exitAt) errors.push("An exit time is required when an exit price is provided.");
    if (!exitAt && grossPnl !== null) errors.push("P&L can only be imported for a closed trade.");
    if (entryAt && exitAt && exitAt <= entryAt) errors.push("Exit time must be after entry time.");
    if (direction && actualEntry !== null && stopLoss !== null) {
      if ((direction === "Long" && stopLoss >= actualEntry) || (direction === "Short" && stopLoss <= actualEntry)) errors.push("Stop loss is on the wrong side of the entry price.");
    }
    if (direction && actualEntry !== null && takeProfit !== null) {
      if ((direction === "Long" && takeProfit <= actualEntry) || (direction === "Short" && takeProfit >= actualEntry)) errors.push("Take profit is on the wrong side of the entry price.");
    }

    const planText = cellFor(row, mapping, "planFollowed");
    const planFollowed = parseBoolean(planText);
    if (planFollowed === undefined) errors.push("Plan followed must be Yes or No.");
    const ratingValue = numeric("executionRating", "Execution rating");
    const executionRating = ratingValue === null ? null : Math.round(ratingValue);
    if (ratingValue !== null && (!Number.isInteger(ratingValue) || ratingValue < 1 || ratingValue > 5)) errors.push("Execution rating must be an integer from 1 to 5.");

    const trade: ImportedTradeRow = {
      symbol,
      direction: direction ?? "Long",
      session: session ?? defaults.session,
      entryAt: entryAt ?? new Date(0),
      exitAt,
      plannedEntry,
      actualEntry: actualEntry ?? 0,
      stopLoss,
      takeProfit,
      actualExit,
      lotSize: lotSize ?? 0,
      initialRisk: risk,
      fees,
      grossPnl,
      exitReason: text("exitReason", 80) || null,
      setupName,
      marketCondition: text("marketCondition", 80) || null,
      preEmotion: text("preEmotion", 40) || null,
      postEmotion: text("postEmotion", 40) || null,
      planFollowed: planFollowed ?? null,
      executionRating,
      preTradeThesis: text("preTradeThesis", 4000),
      postTradeNotes: text("postTradeNotes", 6000),
    };
    return { lineNumber: row.lineNumber, trade: errors.length ? null : trade, errors };
  });
}
