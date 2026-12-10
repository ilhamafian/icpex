"use client";

import { useEffect, useRef, useState } from "react";
import { IconReceipt } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function ReceiptPreviewButton({
  paymentId,
  registrationNumber,
}: {
  paymentId: string;
  registrationNumber?: string;
}) {
  const [open, setOpen] = useState(false);
  const [src, setSrc] = useState("");
  const [kind, setKind] = useState<"image" | "pdf" | "other" | "">("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const urlRef = useRef("");
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    };
  }, []);

  function revokePreview() {
    if (!urlRef.current) return;
    URL.revokeObjectURL(urlRef.current);
    urlRef.current = "";
  }

  function closePreview() {
    abortRef.current?.abort();
    revokePreview();
    setOpen(false);
    setSrc("");
    setKind("");
    setError("");
    setLoading(false);
  }

  async function openPreview() {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    revokePreview();
    setOpen(true);
    setLoading(true);
    setError("");
    setSrc("");
    setKind("");

    try {
      const res = await fetch(`/api/payments/${paymentId}/receipt`, {
        signal: controller.signal,
      });
      if (!res.ok) {
        setError("Could not open this receipt.");
        return;
      }
      const blob = await res.blob();
      if (controller.signal.aborted) return;
      const type = blob.type || res.headers.get("Content-Type") || "";
      const objectUrl = URL.createObjectURL(blob);
      urlRef.current = objectUrl;
      setKind(
        type.startsWith("image/") ? "image" : type.includes("pdf") ? "pdf" : "other"
      );
      setSrc(objectUrl);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setError("Could not open this receipt.");
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  return (
    <>
      <Button
        size="sm"
        variant="outline"
        onClick={() => void openPreview()}
        aria-label={
          registrationNumber
            ? `View receipt for ${registrationNumber}`
            : "View receipt"
        }
      >
        <IconReceipt />
        View Receipt
      </Button>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!next) closePreview();
        }}
      >
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Receipt</DialogTitle>
            <DialogDescription>
              {registrationNumber
                ? `Transfer receipt for ${registrationNumber}.`
                : "Transfer receipt."}
            </DialogDescription>
          </DialogHeader>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading receipt…</p>
          ) : null}
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
          {src && kind === "image" ? (
            // Blob previews are created in the browser and cannot go through the image optimizer.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={src}
              alt="Transfer receipt"
              className="max-h-[70vh] w-full rounded-lg object-contain"
            />
          ) : null}
          {src && kind === "pdf" ? (
            <iframe
              title="Transfer receipt"
              src={src}
              className="h-[70vh] w-full rounded-lg border"
            />
          ) : null}
          {src && kind === "other" ? (
            <a href={src} className="text-sm font-medium underline">
              Download receipt
            </a>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
