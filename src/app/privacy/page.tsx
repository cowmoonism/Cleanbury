import { PrivacyText } from "../../cms/privacy.tsx";
import { production } from "../../server/origins.ts";
import { notFound } from "next/navigation";
import { launch } from "../../server/launch.ts";
export const dynamic = "force-dynamic";
export const metadata = {
  description:
    "How Cleanbury uses, protects and retains information from service requests.",
  alternates: { canonical: production.website + "/privacy" },
  title: "Privacy policy | Cleanbury",
};
export default function Policy() {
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
      <PrivacyText />
    </main>
  );
}
