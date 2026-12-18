import { TermsText } from "../../cms/terms.tsx";
import { production } from "../../server/origins.ts";
import { notFound } from "next/navigation";
import { launch } from "../../server/launch.ts";
export const dynamic = "force-dynamic";
export const metadata = {
  description:
    "Read the terms for Cleanbury service requests, pricing, approvals and service concerns.",
  alternates: { canonical: production.website + "/terms" },
  title: "Service terms | Cleanbury",
};
export default function Terms() {
  try {
    launch(process.env);
  } catch {
    notFound();
  }
  return (
    <main
      style={{
        maxWidth: 720,
        margin: "1rem auto",
        fontFamily: "Arial, sans-serif",
        overflowWrap: "anywhere",
        lineHeight: 1.6,
        padding: "1rem",
        color: "#104731",
      }}
    >
      <a href="/">
        <img
          src="/assets/cleanbury.webp"
          alt="Cleanbury home"
          width="180"
          height="72"
          style={{ borderRadius: 8 }}
        />
      </a>
      <TermsText />
    </main>
  );
}
