"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Maximize2, X, ZoomIn } from "lucide-react";
import { toast } from "sonner";
import { deleteTradeAction } from "@/app/app/trades/actions";

export function ScreenshotViewer({ beforeUrl, afterUrl }: { beforeUrl: string | null; afterUrl: string | null }) {
  const [activeImage, setActiveImage] = useState<{ url: string; title: string } | null>(null);
  const [zoomed, setZoomed] = useState(false);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!activeImage) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.requestAnimationFrame(() => closeButtonRef.current?.focus());
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setActiveImage(null);
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      window.removeEventListener("keydown", closeOnEscape);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, [activeImage]);

  const items = [{ title: "Before entry", url: beforeUrl }, { title: "After exit", url: afterUrl }];
  return <>
    <div className="trade-case-image-grid">
      {items.map((item) => <button type="button" className={`trade-case-image-card${item.url ? " has-screenshot" : ""}`} key={item.title} disabled={!item.url} onClick={() => { if (item.url) { setActiveImage({ url: item.url, title: item.title }); setZoomed(false); } }}>
        <span className="trade-case-image-title">{item.title}<Maximize2 size={13} /></span>
        {item.url ? <Image src={item.url} alt={`${item.title} chart screenshot`} fill unoptimized sizes="(max-width: 720px) 90vw, 45vw" /> : <span className="trade-case-no-image"><span>BT</span><small>No screenshot attached</small></span>}
      </button>)}
    </div>
    {activeImage ? <div className="screenshot-lightbox" role="presentation" onClick={() => setActiveImage(null)}>
      <section className="screenshot-lightbox-panel" role="dialog" aria-modal="true" aria-label={`${activeImage.title} screenshot`} onClick={(event) => event.stopPropagation()}>
        <div className="screenshot-lightbox-toolbar"><b>{activeImage.title}</b><div><button type="button" aria-label={zoomed ? "Zoom out" : "Zoom in"} onClick={() => setZoomed(!zoomed)}><ZoomIn size={16} /></button><button ref={closeButtonRef} type="button" aria-label="Close screenshot" onClick={() => setActiveImage(null)}><X size={17} /></button></div></div>
        <div className={`screenshot-lightbox-image${zoomed ? " zoomed" : ""}`}><Image src={activeImage.url} alt={`${activeImage.title} chart screenshot, enlarged`} fill unoptimized sizes="95vw" /></div>
      </section>
    </div> : null}
  </>;
}

export function TradeDeleteButton({ tradeId, queryString }: { tradeId: string; queryString: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function removeTrade() {
    if (!window.confirm("Delete this trade and its attached screenshots? This cannot be undone.")) return;
    startTransition(async () => {
      const result = await deleteTradeAction(tradeId);
      if (!result.ok) {
        toast.error(result.message ?? "This trade could not be deleted.");
        return;
      }
      toast.success(result.message ?? "Trade deleted.");
      const destination = result.redirectTo ?? "/app/trades";
      router.replace(queryString ? `${destination}?${queryString}` : destination);
      router.refresh();
    });
  }

  return <button className="button button-danger-quiet" type="button" onClick={removeTrade} disabled={pending}>{pending ? "Deleting…" : "Delete trade"}</button>;
}
