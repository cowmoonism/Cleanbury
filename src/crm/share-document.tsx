"use client";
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
    try {
      const blob = await file();
      if (blob.type !== "application/pdf" || !blob.size) throw Error();
      const pdf = new File([blob], number + ".pdf", {
        type: "application/pdf",
      });
      if (action === "share" && navigator.canShare?.({ files: [pdf] })) {
        try {
          await navigator.share({ files: [pdf], title: number });
          return;
        } catch (e) {
          if (e instanceof Error && e.name === "AbortError") return;
        }
      }
      const url = URL.createObjectURL(pdf);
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
    } catch {
      status("PDF unavailable. Check your session and try again.");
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
