"use client";
import { pdfFilename } from "./finance";
import { useEffect, useState } from "react";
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
    [error, status] = useState(""),
    [busy, set] = useState(false);
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  async function open(action: string) {
    if (busy) return;
    set(true);
    status("");
    const printTab =
      action === "print" ? window.open("about:blank", "_blank") : null;
    if (printTab) printTab.opener = null;
    try {
      const blob = await file();
      if (blob.type !== "application/pdf" || !blob.size) throw Error();
      const pdf = new File([blob], pdfFilename(number), {
        type: "application/pdf",
      });
      if (action === "share") {
        try {
          if (!navigator.canShare?.({ files: [pdf] })) throw Error();
          await navigator.share({ files: [pdf], title: number });
          return;
        } catch (e) {
          if (e instanceof Error && e.name === "AbortError") return;
        }
      }
      const url = URL.createObjectURL(pdf);
      if (action === "print") {
        show(url);
        if (printTab && !printTab.closed) {
          printTab.addEventListener("load", () => printTab.print(), {
            once: true,
          });
          printTab.location.replace(url);
          status(
            "Use Print in the PDF viewer if the print dialog does not open.",
          );
        } else status("Pop-up blocked. Open the PDF below and choose Print.");
        return;
      }
      if (action === "preview") {
        show(url);
        return;
      }
      const a = document.createElement("a");
      a.href = url;
      a.download = pdf.name;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
      if (action === "share")
        status("File sharing unavailable. Use the downloaded PDF.");
    } catch (error) {
      printTab?.close();
      const message = error instanceof Error ? error.message : "";
      status(
        [
          "PDF limit reached. Retry in one minute.",
          "Another document is printing. Retry in a moment.",
        ].includes(message)
          ? message
          : "PDF unavailable. Check your session and try again.",
      );
    } finally {
      set(false);
    }
  }
  return (
    <div>
      <div className="tools">
        <button
          type="button"
          disabled={busy}
          onClick={() => void open("preview")}
        >
          Preview PDF <span className="document-reference">{number}</span>
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void open("download")}
        >
          Download {kind} PDF{" "}
          <span className="document-reference">{number}</span>
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void open("share")}
        >
          Share PDF <span className="document-reference">{number}</span>
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void open("print")}
        >
          Print <span className="document-reference">{number}</span>
        </button>
      </div>
      {error && <p role="status">{error}</p>}
      {preview && (
        <div>
          <p>Open the PDF to print. Close this preview when finished.</p>
          <a href={preview} target="_blank" rel="noopener noreferrer">
            Print / open PDF
          </a>{" "}
          <button type="button" onClick={() => show("")}>
            Close preview
          </button>
        </div>
      )}
    </div>
  );
}
