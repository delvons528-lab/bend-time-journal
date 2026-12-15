"use client";

import Image from "next/image";
import { useEffect, useId, useState, type ChangeEvent, type DragEvent } from "react";
import { ImagePlus, LoaderCircle, Trash2, UploadCloud } from "lucide-react";
import { toast } from "sonner";
import { MAX_SCREENSHOT_BYTES, MAX_SCREENSHOT_SIZE_LABEL } from "@/lib/upload-limits";

export function ScreenshotUpload({ label, value, onChange }: { label: string; value: string | null; onChange: (url: string | null) => void }) {
  const inputId = useId();
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => () => {
    if (localPreview) URL.revokeObjectURL(localPreview);
  }, [localPreview]);

  async function uploadFile(file: File) {
    setError("");
    if (!new Set(["image/png", "image/jpeg", "image/webp"]).has(file.type)) {
      setError("Choose a PNG, JPG, or WebP image.");
      return;
    }
    if (file.size > MAX_SCREENSHOT_BYTES) {
      setError(`Choose an image ${MAX_SCREENSHOT_SIZE_LABEL} or smaller.`);
      return;
    }

    setLocalPreview(URL.createObjectURL(file));
    setUploading(true);
    try {
      const body = new FormData();
      body.set("file", file);
      const response = await fetch("/api/uploads/screenshots", { method: "POST", body });
      const result = await response.json() as { url?: string; error?: string };
      if (!response.ok || !result.url) throw new Error(result.error ?? "We couldn't upload that screenshot.");
      onChange(result.url);
      setLocalPreview(null);
      toast.success(`${label} screenshot uploaded`);
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "We couldn't upload that screenshot.");
    } finally {
      setUploading(false);
    }
  }

  function handleInput(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) void uploadFile(file);
    event.target.value = "";
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files[0];
    if (file) void uploadFile(file);
  }

  const preview = localPreview ?? value;

  return <div className="screenshot-upload-field">
    <span className="screenshot-upload-label">{label}</span>
    <label className={`screenshot-dropzone${dragging ? " is-dragging" : ""}${preview ? " has-image" : ""}`} htmlFor={inputId}
      onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}>
      <input id={inputId} type="file" accept="image/png,image/jpeg,image/webp" onChange={handleInput} />
      {preview ? <Image src={preview} alt={`${label} trade screenshot`} fill unoptimized sizes="(max-width: 640px) 90vw, 380px" /> : <span className="screenshot-drop-prompt"><ImagePlus size={20} /><b>Drop screenshot or browse</b><small>PNG, JPG, or WebP · Max {MAX_SCREENSHOT_SIZE_LABEL}</small></span>}
      {uploading ? <span className="screenshot-upload-state"><LoaderCircle size={17} className="spin-icon" /> Uploading</span> : null}
      {!uploading && !preview ? <span className="screenshot-upload-cloud"><UploadCloud size={15} /></span> : null}
    </label>
    {error ? <small className="field-error" role="alert">{error}</small> : null}
    {preview ? <button className="screenshot-remove" type="button" disabled={uploading} onClick={() => { onChange(null); setLocalPreview(null); setError(""); }}><Trash2 size={13} /> Remove image</button> : null}
  </div>;
}
