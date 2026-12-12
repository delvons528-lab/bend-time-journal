import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { calculateNetPnl } from "@/lib/calculations";
import { IMPORT_FIELDS, mapCsvRows, parseCsv, validateImportMapping, type ImportedTradeRow, type ImportSession, type ParsedCsv } from "@/lib/imports/csv";
import { prisma } from "@/lib/prisma";

const MAX_CSV_BYTES = 2 * 1024 * 1024;
const MAX_REQUEST_BYTES = MAX_CSV_BYTES + 256 * 1024;
const MAX_ROWS = 5_000;

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

async function limitedFormData(request: Request) {
  const headerLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(headerLength) && headerLength > MAX_REQUEST_BYTES) throw new RangeError("The CSV file is too large. Choose a file under 2 MB.");
  if (!request.body) throw new TypeError("Choose a CSV file to import.");

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_REQUEST_BYTES) {
        await reader.cancel();
        throw new RangeError("The CSV file is too large. Choose a file under 2 MB.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  const headers = new Headers(request.headers);
  headers.delete("content-length");
  const copy = new Request(request.url, { method: "POST", headers, body: new Blob([bytes.buffer as ArrayBuffer]) });
  return copy.formData();
}

function tradeKey(trade: { symbol: string; direction: string; entryAt: Date; actualEntry: number; lotSize: number }) {
  return [trade.symbol, trade.direction, trade.entryAt.toISOString(), trade.actualEntry, trade.lotSize].join("|");
}

function safeFileName(value: string) {
  return value.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").trim().slice(0, 120) || "trades.csv";
}

export async function POST(request: Request) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return json({ message: "Sign in before importing trades." }, 401);

  const origin = request.headers.get("origin");
  if (origin) {
    try {
      if (new URL(origin).origin !== new URL(request.url).origin) return json({ message: "This import request is not allowed." }, 403);
    } catch {
      return json({ message: "This import request is not allowed." }, 403);
    }
  }

  let formData: FormData;
  try {
    formData = await limitedFormData(request);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Choose a CSV file to import.";
    return json({ message }, error instanceof RangeError ? 413 : 400);
  }

  const fileValue = formData.get("file");
  if (typeof File === "undefined" || !(fileValue instanceof File)) return json({ message: "Choose a CSV file to import." }, 400);
  if (!fileValue.name.toLowerCase().endsWith(".csv")) return json({ message: "Choose a .csv file." }, 400);
  if (fileValue.size <= 0 || fileValue.size > MAX_CSV_BYTES) return json({ message: "Choose a CSV file under 2 MB." }, 413);

  let csv: ParsedCsv;
  try {
    csv = parseCsv(await fileValue.text());
  } catch (error) {
    return json({ message: error instanceof Error ? error.message : "This CSV could not be read." }, 400);
  }
  if (csv.headers.length > 100) return json({ message: "This CSV has too many columns. Keep it to 100 columns or fewer." }, 400);
  if (!csv.rows.length) return json({ message: "This CSV does not contain any trade rows." }, 400);
  if (csv.rows.length > MAX_ROWS) return json({ message: `Import up to ${MAX_ROWS.toLocaleString()} rows at a time.` }, 413);

  let mappingInput: unknown;
  try {
    mappingInput = JSON.parse(String(formData.get("mapping") ?? ""));
  } catch {
    return json({ message: "Choose which CSV columns match the trade fields." }, 400);
  }
  const mapping = validateImportMapping(mappingInput, csv.headers.length);
  if (!mapping) return json({ message: "One or more column mappings are invalid. Review the mapping and try again." }, 400);
  const missingRequired = IMPORT_FIELDS.filter((field) => field.required && mapping[field.key] === null).map((field) => field.label);
  if (missingRequired.length) return json({ message: `Map these required columns: ${missingRequired.join(", ")}.` }, 400);

  const accountId = String(formData.get("accountId") ?? "").trim();
  const defaultSession = String(formData.get("defaultSession") ?? "").trim().replace(/\s+/g, " ");
  const defaultRisk = Number(formData.get("defaultRisk"));
  const broker = String(formData.get("broker") ?? "").trim().slice(0, 80);
  const saveTemplate = String(formData.get("saveTemplate") ?? "") === "true";
  if (!accountId || accountId.length > 120) return json({ message: "Choose a trading account." }, 400);
  if (!defaultSession || defaultSession.length > 40) return json({ message: "Enter a default session or time window of up to 40 characters." }, 400);
  if (!Number.isFinite(defaultRisk) || defaultRisk <= 0) return json({ message: "Default risk must be greater than zero." }, 400);
  if (saveTemplate && broker.length < 2) return json({ message: "Enter a broker or template name before saving this mapping." }, 400);

  const account = await prisma.tradingAccount.findFirst({ where: { id: accountId, userId, isArchived: false }, select: { id: true, startingBalance: true } });
  if (!account) return json({ message: "That trading account is unavailable." }, 400);
  const owner = await prisma.user.findUnique({ where: { id: userId }, select: { timezone: true, riskUnit: true } });
  if (!owner) return json({ message: "Sign in before importing trades." }, 401);
  const closedTrades = await prisma.trade.findMany({ where: { accountId: account.id, exitAt: { not: null } }, select: { netPnl: true } });
  const currentBalance = account.startingBalance + closedTrades.reduce((sum, trade) => sum + (trade.netPnl ?? 0), 0);
  const riskAmount = owner.riskUnit === "PERCENT"
    ? defaultRisk * (currentBalance > 0 ? currentBalance : account.startingBalance) / 100
    : defaultRisk;

  const rowResults = mapCsvRows(csv.rows, mapping, { session: defaultSession as ImportSession, risk: riskAmount, timezone: owner.timezone });
  const [setupRows, emotionRows] = await Promise.all([
    prisma.playbookSetup.findMany({ where: { userId }, select: { id: true, name: true } }),
    prisma.tag.findMany({ where: { userId, type: "Emotion" }, select: { name: true } }),
  ]);
  const setupByName = new Map<string, string>(setupRows.map((setup) => [setup.name.toLowerCase(), setup.id] as const));
  const emotionByName = new Map<string, string>(emotionRows.map((tag) => [tag.name.toLowerCase(), tag.name] as const));
  const rowErrors: { lineNumber: number; errors: string[] }[] = [];
  const validRows: { trade: ImportedTradeRow; setupId: string | null }[] = [];
  for (const result of rowResults) {
    const errors = [...result.errors];
    if (result.trade?.preEmotion && !emotionByName.has(result.trade.preEmotion.toLowerCase())) errors.push(`Pre-trade emotion "${result.trade.preEmotion}" is not in your tags.`);
    if (result.trade?.postEmotion && !emotionByName.has(result.trade.postEmotion.toLowerCase())) errors.push(`Post-trade emotion "${result.trade.postEmotion}" is not in your tags.`);
    if (errors.length || !result.trade) rowErrors.push({ lineNumber: result.lineNumber, errors });
    else validRows.push({
      trade: {
        ...result.trade,
        preEmotion: result.trade.preEmotion ? emotionByName.get(result.trade.preEmotion.toLowerCase()) ?? null : null,
        postEmotion: result.trade.postEmotion ? emotionByName.get(result.trade.postEmotion.toLowerCase()) ?? null : null,
      },
      setupId: result.trade.setupName ? setupByName.get(result.trade.setupName.toLowerCase()) ?? null : null,
    });
  }

  const filename = safeFileName(fileValue.name);
  const templateJson = JSON.stringify({ headers: csv.headers, mapping });
  const result = await prisma.$transaction(async (tx) => {
    const uniqueRows: typeof validRows = [];
    const seen = new Set<string>();
    const existingKeys = new Set<string>();
    let skippedCount = 0;
    for (const row of validRows) {
      const key = tradeKey(row.trade);
      if (seen.has(key)) skippedCount += 1;
      else {
        seen.add(key);
        uniqueRows.push(row);
      }
    }

    for (let offset = 0; offset < uniqueRows.length; offset += 100) {
      const chunk = uniqueRows.slice(offset, offset + 100);
      const existing = await tx.trade.findMany({
        where: {
          accountId: account.id,
          OR: chunk.map(({ trade }) => ({
            symbol: trade.symbol,
            direction: trade.direction,
            entryAt: trade.entryAt,
            actualEntry: trade.actualEntry,
            lotSize: trade.lotSize,
          })),
        },
        select: { symbol: true, direction: true, entryAt: true, actualEntry: true, lotSize: true },
      });
      existing.forEach((trade) => existingKeys.add(tradeKey(trade)));
    }

    const newRows = uniqueRows.filter(({ trade }) => {
      if (existingKeys.has(tradeKey(trade))) {
        skippedCount += 1;
        return false;
      }
      return true;
    });

    if (!newRows.length) return { batchId: null, importedCount: 0, skippedCount };
    for (const row of newRows) {
      const name = row.trade.setupName?.trim();
      if (!name) continue;
      const key = name.toLowerCase();
      let setupId = setupByName.get(key);
      if (!setupId) {
        const setup = await tx.playbookSetup.upsert({
          where: { userId_name: { userId, name } },
          create: { userId, name },
          update: { isActive: true },
          select: { id: true },
        });
        setupId = setup.id;
        setupByName.set(key, setupId);
      } else {
        await tx.playbookSetup.updateMany({ where: { id: setupId, userId }, data: { isActive: true } });
      }
      row.setupId = setupId;
    }

    const batch = await tx.importBatch.create({
      data: {
        userId,
        accountId: account.id,
        fileName: filename,
        rowCount: newRows.length,
        skippedCount,
        errorCount: rowErrors.length,
      },
      select: { id: true },
    });
    const tradeData = newRows.map(({ trade, setupId }) => ({
        accountId: account.id,
        importBatchId: batch.id,
        symbol: trade.symbol,
        direction: trade.direction,
        session: trade.session,
        entryAt: trade.entryAt,
        exitAt: trade.exitAt,
        plannedEntry: trade.plannedEntry,
        actualEntry: trade.actualEntry,
        stopLoss: trade.stopLoss,
        takeProfit: trade.takeProfit,
        actualExit: trade.actualExit,
        lotSize: trade.lotSize,
        initialRisk: trade.initialRisk,
        fees: trade.fees,
        grossPnl: trade.grossPnl,
        netPnl: calculateNetPnl(trade.grossPnl, trade.fees),
        exitReason: trade.exitReason,
        setupId,
        marketCondition: trade.marketCondition,
        preEmotion: trade.preEmotion,
        postEmotion: trade.postEmotion,
        planFollowed: trade.planFollowed,
        executionRating: trade.executionRating,
        preTradeThesis: trade.preTradeThesis,
        postTradeNotes: trade.postTradeNotes,
      }));
    for (let offset = 0; offset < tradeData.length; offset += 30) {
      await tx.trade.createMany({ data: tradeData.slice(offset, offset + 30) });
    }
    if (saveTemplate) {
      await tx.importMappingTemplate.upsert({
        where: { userId_broker: { userId, broker } },
        create: { userId, broker, mappingJson: templateJson },
        update: { mappingJson: templateJson },
      });
    }
    return { batchId: batch.id, importedCount: newRows.length, skippedCount };
  });

  if (!result.importedCount) {
    return json({
      message: rowErrors.length
        ? "No trades were imported. Fix the row errors and try again."
        : "Every row already exists in this account, so no duplicates were imported.",
      importedCount: 0,
      skippedCount: result.skippedCount,
      errorCount: rowErrors.length,
      errors: rowErrors.slice(0, 30),
    }, 422);
  }

  revalidatePath("/app/import");
  revalidatePath("/app/trades");
  revalidatePath("/app/playbook");
  revalidatePath("/app/dashboard");
  revalidatePath("/app/calendar");
  revalidatePath("/app/analytics");
  const summary = [`Imported ${result.importedCount} trade${result.importedCount === 1 ? "" : "s"}.`];
  if (result.skippedCount) summary.push(`${result.skippedCount} duplicate${result.skippedCount === 1 ? "" : "s"} skipped.`);
  if (rowErrors.length) summary.push(`${rowErrors.length} invalid row${rowErrors.length === 1 ? "" : "s"} skipped.`);
  return json({
    message: summary.join(" "),
    batchId: result.batchId,
    importedCount: result.importedCount,
    skippedCount: result.skippedCount,
    errorCount: rowErrors.length,
    errors: rowErrors.slice(0, 30),
  });
}
