import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { MAX_SCREENSHOT_BYTES, MAX_SCREENSHOT_SIZE_LABEL } from "@/lib/upload-limits";

export type ScreenshotMime = "image/png" | "image/jpeg" | "image/webp";

type OwnedScreenshotLocation =
  | { kind: "local"; fileName: string }
  | { kind: "supabase"; path: string };

let supabaseClient: SupabaseClient | undefined;

export function detectScreenshotMime(bytes: Uint8Array): ScreenshotMime | null {
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a) return "image/png";
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length >= 12 && String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP") return "image/webp";
  return null;
}

function extensionFor(mime: ScreenshotMime) {
  return mime === "image/jpeg" ? "jpg" : mime === "image/png" ? "png" : "webp";
}

function isLocalStorageFallbackEnabled() {
  return process.env.NODE_ENV === "development" && !process.env.SUPABASE_URL;
}

function getSupabaseBucket() {
  const bucket = process.env.SUPABASE_STORAGE_BUCKET;
  if (!bucket) throw new Error("SUPABASE_STORAGE_BUCKET must be set.");
  return bucket;
}

function getSupabaseClient() {
  if (supabaseClient) return supabaseClient;

  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl) throw new Error("SUPABASE_URL must be set.");
  if (!serviceRoleKey) throw new Error("SUPABASE_SERVICE_ROLE_KEY must be set.");

  supabaseClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  return supabaseClient;
}

function isScreenshotFileName(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(?:png|jpg|webp)$/i.test(value);
}

function getOwnedScreenshotLocation(userId: string, value: string | null | undefined): OwnedScreenshotLocation | null {
  if (!value || !/^[A-Za-z0-9_-]{1,120}$/.test(userId)) return null;

  const localPrefix = `/uploads/${encodeURIComponent(userId)}/`;
  if (value.startsWith(localPrefix)) {
    const fileName = value.slice(localPrefix.length);
    return isScreenshotFileName(fileName) ? { kind: "local", fileName } : null;
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const bucket = process.env.SUPABASE_STORAGE_BUCKET;
  if (!supabaseUrl || !bucket) return null;

  try {
    const storedUrl = new URL(value);
    const configuredUrl = new URL(supabaseUrl);
    if (storedUrl.origin !== configuredUrl.origin) return null;

    const publicObjectPrefix = `/storage/v1/object/public/${encodeURIComponent(bucket)}/`;
    if (!storedUrl.pathname.startsWith(publicObjectPrefix)) return null;

    const encodedPath = storedUrl.pathname.slice(publicObjectPrefix.length);
    const objectPath = encodedPath.split("/").map((segment) => decodeURIComponent(segment)).join("/");
    const ownedPathPrefix = `${userId}/`;
    if (!objectPath.startsWith(ownedPathPrefix)) return null;

    const fileName = objectPath.slice(ownedPathPrefix.length);
    if (!isScreenshotFileName(fileName)) return null;
    return { kind: "supabase", path: objectPath };
  } catch {
    return null;
  }
}

export function isOwnedScreenshotUrl(userId: string, value: string | null | undefined): value is string {
  if (!value) return true;
  return getOwnedScreenshotLocation(userId, value) !== null;
}

export async function storeTradeScreenshot(userId: string, bytes: Uint8Array, mime: ScreenshotMime) {
  if (!/^[A-Za-z0-9_-]{1,120}$/.test(userId)) throw new Error("Invalid user identifier.");
  if (bytes.length > MAX_SCREENSHOT_BYTES) throw new RangeError(`Choose an image ${MAX_SCREENSHOT_SIZE_LABEL} or smaller.`);
  const fileName = `${randomUUID()}.${extensionFor(mime)}`;

  if (isLocalStorageFallbackEnabled()) {
    const uploadDirectory = path.join(process.cwd(), "public", "uploads", userId);
    const filePath = path.join(uploadDirectory, fileName);
    await mkdir(uploadDirectory, { recursive: true });
    await writeFile(filePath, Buffer.from(bytes), { flag: "wx" });
    return { url: `/uploads/${encodeURIComponent(userId)}/${fileName}`, fileName };
  }

  const bucket = getSupabaseBucket();
  const objectPath = `${userId}/${fileName}`;
  const storage = getSupabaseClient().storage.from(bucket);
  const { error } = await storage.upload(objectPath, Buffer.from(bytes), { contentType: mime, upsert: false });
  if (error) throw error;

  const { data } = storage.getPublicUrl(objectPath);
  return { url: data.publicUrl, fileName };
}

export async function removeOwnedTradeScreenshot(userId: string, url: string | null | undefined) {
  if (!url) return;

  const location = getOwnedScreenshotLocation(userId, url);
  if (!location) return;

  if (location.kind === "local") {
    if (!isLocalStorageFallbackEnabled()) return;
    const filePath = path.join(process.cwd(), "public", "uploads", userId, location.fileName);
    try {
      await unlink(filePath);
    } catch (error) {
      if (!(typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT")) throw error;
    }
    return;
  }

  const { error } = await getSupabaseClient().storage.from(getSupabaseBucket()).remove([location.path]);
  if (error) throw error;
}
