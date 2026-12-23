"use client";
import { pdfFilename } from "./finance";
import { useEffect, useRef, useState } from "react";

export class PdfFailure extends Error {
  delay: number;
  constructor(status: number, retryAfter: string | null = null) {
    const delay =
      status === 429 || status === 503
        ? Math.max(
            0,
            Math.ceil(
              retryAfter && /^\d+$/.test(retryAfter)
                ? Number(retryAfter)
                : retryAfter
                  ? (Date.parse(retryAfter) - Date.now()) / 1000
                  : status === 429
                    ? 60
                    : 0,
            ),
          ) || 0
        : 0;
    super(
      status === 401
        ? "Session expired. Sign in again in another tab and retry."
        : status === 403
          ? "Permission denied. Check access to this document."
          : status === 429 || status === 503
            ? "The PDF service is busy."
            : status === 0
              ? "Network unavailable. Check your connection and retry."
              : "PDF generation failed. Try again.",
    );
    this.delay = delay;
  }
}
type Action = "preview" | "download" | "share" | "print";
export function ShareDocument({
  file,
  number,
}: {
  file: () => Promise<Blob>;
  number: string;
}) {
  const kind = number.startsWith("RCT-")
    ? "receipt"
    : number.startsWith("EST-")
      ? "estimate"
      : "invoice";
  const [preview, show] = useState(""),
    [busy, set] = useState(false);
  const [notice, tell] = useState<{ message: string; retry?: Action }>(),
    [delay, count] = useState(0);
  const feedback = useRef<HTMLDivElement>(null);
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  useEffect(() => {
    if (!notice) return;
    feedback.current?.focus({ preventScroll: true });
    feedback.current?.scrollIntoView({ block: "center" });
  }, [notice]);
  useEffect(() => {
    if (!delay) return;
    const t = window.setTimeout(() => count((n) => n - 1), 1000);
    return () => window.clearTimeout(t);
  }, [delay]);
  async function open(action: Action) {
    if (busy || delay) return;
    set(true);
    tell(undefined);
    show("");
    const printTab =
      action === "print" ? window.open("about:blank", "_blank") : null;
    if (printTab) printTab.opener = null;
    try {
      const blob = await file();
      if (blob.type !== "application/pdf" || !blob.size)
        throw new PdfFailure(500);
      const pdf = new File([blob], pdfFilename(number), {
        type: "application/pdf",
      });
      if (
        action === "share" &&
        navigator.share &&
        navigator.canShare?.({ files: [pdf] })
      ) {
        try {
          tell({ message: "Opening the system share menu…" });
          await navigator.share({ files: [pdf], title: number });
          tell({
            message:
              "Handed to the system share menu. Delivery is unconfirmed.",
          });
        } catch (error) {
          if (error instanceof Error && error.name === "AbortError")
            tell({ message: "Sharing cancelled." });
          else
            tell({
              message: "Sharing failed. Retry or download the PDF.",
              retry: action,
            });
        }
        return;
      }
      const url = URL.createObjectURL(pdf);
      if (action === "print" || action === "preview") {
        show(url);
        if (printTab && !printTab.closed) {
          printTab.addEventListener("load", () => printTab.print(), {
            once: true,
          });
          printTab.location.replace(url);
          tell({
            message:
              "Use Print in the PDF viewer if the print dialog does not open.",
          });
        } else
          tell({
            message:
              action === "print"
                ? "Pop-up blocked. Open the PDF below and choose Print."
                : "PDF ready for review.",
          });
        return;
      }
      const a = document.createElement("a");
      a.href = url;
      a.download = pdf.name;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
      tell({
        message:
          action === "share"
            ? "Sharing unsupported. Use the downloaded PDF."
            : "PDF download requested.",
      });
    } catch (error) {
      printTab?.close();
      const failure =
        error instanceof PdfFailure
          ? error
          : new PdfFailure(error instanceof TypeError ? 0 : 500);
      count(failure.delay);
      tell({ message: failure.message, retry: action });
    } finally {
      set(false);
    }
  }
  return (
    <div className="pdf-controls">
      <div className="tools">
        {(["preview", "download", "share", "print"] as const).map((a, i) => (
          <button
            key={a}
            type="button"
            disabled={busy || delay > 0}
            onClick={() => void open(a)}
          >
            {
              [
                "Preview PDF",
                "Download " + kind + " PDF",
                "Share PDF",
                "Print",
              ][i]
            }{" "}
            <span className="document-reference">{number}</span>
          </button>
        ))}
      </div>
      {notice ? (
        <div
          className="pdf-feedback"
          tabIndex={-1}
          ref={feedback}
          role={notice.retry ? "alert" : "status"}
        >
          {notice.message}{" "}
          {notice.retry && kind === "receipt" && (
            <>The payment is already recorded. Retry the PDF only. </>
          )}
          {notice.retry && (
            <button
              type="button"
              disabled={busy || delay > 0}
              onClick={() => void open(notice.retry!)}
            >
              Retry{delay ? " in " + delay + "s" : ""}
            </button>
          )}
        </div>
      ) : busy ? (
        <p role="status">Preparing PDF…</p>
      ) : null}
      {preview && (
        <div>
          <a href={preview} target="_blank" rel="noopener noreferrer">
            Print / open PDF
          </a>{" "}
          <button
            type="button"
            onClick={() => {
              show("");
              tell(undefined);
            }}
          >
            Close preview
          </button>
        </div>
      )}
    </div>
  );
}
