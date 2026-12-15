import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { del, put } from "@vercel/blob";
import { MAX_SCREENSHOT_BYTES, MAX_SCREENSHOT_SIZE_LABEL } from "@/lib/upload-limits";

export type ScreenshotMime = "image/png" | "image/jpeg" | "image/webp";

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
  return process.env.NODE_ENV === "development" && !process.env.BLOB_READ_WRITE_TOKEN;
}

function isScreenshotFileName(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(?:png|jpg|webp)$/i.test(value);
}

export function isOwnedScreenshotUrl(userId: string, value: string | null | undefined): value is string {
  if (!value) return true;
  const prefix = `/uploads/${encodeURIComponent(userId)}/`;
  if (value.startsWith(prefix)) return isScreenshotFileName(value.slice(prefix.length));

  try {
    const blobUrl = new URL(value);
    if (blobUrl.protocol !== "https:" || !blobUrl.hostname.endsWith(".public.blob.vercel-storage.com")) return false;
    if (!blobUrl.pathname.startsWith(prefix)) return false;
    return isScreenshotFileName(blobUrl.pathname.slice(prefix.length));
  } catch {
    return false;
  }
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

  const blob = await put(`uploads/${userId}/${fileName}`, Buffer.from(bytes), { access: "public" });
  return { url: blob.url, fileName };
}

export async function removeOwnedTradeScreenshot(userId: string, url: string | null | undefined) {
  if (!url || !isOwnedScreenshotUrl(userId, url)) return;

  const localPrefix = `/uploads/${encodeURIComponent(userId)}/`;
  if (url.startsWith(localPrefix)) {
    if (!isLocalStorageFallbackEnabled()) return;
    const fileName = url.slice(localPrefix.length);
    const filePath = path.join(process.cwd(), "public", "uploads", userId, fileName);
    try {
      await unlink(filePath);
    } catch (error) {
      if (!(typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT")) throw error;
    }
    return;
  }

  await del(url);
}
