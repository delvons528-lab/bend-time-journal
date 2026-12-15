import { auth } from "@/auth";
import { detectScreenshotMime, storeTradeScreenshot } from "@/lib/storage";
import { MAX_SCREENSHOT_BYTES, MAX_SCREENSHOT_SIZE_LABEL } from "@/lib/upload-limits";
import { screenshotUploadSchema } from "@/lib/validation/schemas";

const MAX_REQUEST_BYTES = MAX_SCREENSHOT_BYTES + 128 * 1024;

async function readLimitedRequest(request: Request) {
  const headerLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(headerLength) && headerLength > MAX_REQUEST_BYTES) throw new RangeError("Upload is too large.");
  if (!request.body) throw new TypeError("Choose an image to upload.");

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
        throw new RangeError("Upload is too large.");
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
  return new Request(request.url, { method: "POST", headers, body: new Blob([bytes.buffer as ArrayBuffer]) });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return Response.json({ error: "Sign in to upload a screenshot." }, { status: 401 });

  try {
    const boundedRequest = await readLimitedRequest(request);
    const form = await boundedRequest.formData();
    const parsed = screenshotUploadSchema.safeParse({ file: form.get("file") });
    if (!parsed.success) return Response.json({ error: parsed.error.issues[0]?.message ?? "Choose a supported screenshot." }, { status: 400 });

    const file = parsed.data.file;
    const bytes = new Uint8Array(await file.arrayBuffer());
    const detectedMime = detectScreenshotMime(bytes);
    if (!detectedMime || detectedMime !== file.type) {
      return Response.json({ error: "The selected file does not match its image type." }, { status: 400 });
    }

    const stored = await storeTradeScreenshot(session.user.id, bytes, detectedMime);
    return Response.json({ url: stored.url }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof RangeError) return Response.json({ error: `Choose an image ${MAX_SCREENSHOT_SIZE_LABEL} or smaller.` }, { status: 413 });
    if (error instanceof TypeError) return Response.json({ error: error.message }, { status: 400 });
    return Response.json({ error: "We couldn't save that screenshot. Please try again." }, { status: 500 });
  }
}
