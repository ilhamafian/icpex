"use client";

import { useState } from "react";
import { upload } from "@vercel/blob/client";

import {
  fileTooLargeError,
  MAX_RECEIPT_BYTES,
} from "@/schemas/uploadLimits";
import { FilePicker } from "@/components/FilePicker";
import {
  FieldError,
  mutedTextClassName,
} from "@/components/marketing/registrationFormUi";

const RECEIPT_ACCEPT = "image/jpeg,image/png,image/webp,application/pdf";

export function PaymentReceiptForm({
  token,
  replacing,
}: {
  token: string;
  replacing: boolean;
}) {
  const [fileName, setFileName] = useState("");
  const [receiptUrl, setReceiptUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setError("");
    setFileName(file.name);
    setReceiptUrl("");
    const tooLarge = fileTooLargeError(file, MAX_RECEIPT_BYTES);
    if (tooLarge) {
      setFileName("");
      setError(tooLarge);
      return;
    }
    setUploading(true);
    try {
      const blob = await upload(`receipts/${file.name}`, file, {
        access: "private",
        handleUploadUrl: "/api/blob/upload",
        clientPayload: token,
      });
      setReceiptUrl(blob.url);
    } catch (uploadError) {
      setFileName("");
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : "Upload failed. Try again."
      );
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!receiptUrl) {
      setError("Upload your transfer receipt first.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const res = await fetch(`/api/pay/${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ receipt_url: receiptUrl }),
      });
      const data = (await res.json().catch(() => null)) as {
        error?: unknown;
      } | null;
      if (!res.ok) {
        setError(
          typeof data?.error === "string"
            ? data.error
            : "Could not submit the receipt."
        );
        return;
      }
      setDone(true);
    } catch {
      setError("Could not submit the receipt.");
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <p className={mutedTextClassName}>
        Receipt received. Thank you for your payment.
      </p>
    );
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="receipt" className="sr-only">
          {replacing ? "Replace receipt" : "Transfer receipt"}
        </label>
        <FilePicker
          id="receipt"
          accept={RECEIPT_ACCEPT}
          disabled={submitting}
          uploading={uploading}
          variant="paper"
          fileName={receiptUrl || uploading ? fileName : ""}
          onFile={(file) => void handleFile(file)}
        />
      </div>
      <FieldError message={error} />
      <button
        type="submit"
        disabled={uploading || submitting || !receiptUrl}
        className="h-11 rounded-full bg-[#d6a11e] px-6 text-sm font-bold text-[#1a1408] transition-colors hover:bg-[#e2b43a] disabled:opacity-60"
      >
        {submitting ? "Submitting…" : replacing ? "Replace receipt" : "Submit receipt"}
      </button>
      <p className={mutedTextClassName}>
        {replacing
          ? "Submitting a new file replaces the receipt the secretariat has not checked yet."
          : "PDF or image, up to 10 MB."}
      </p>
    </form>
  );
}
