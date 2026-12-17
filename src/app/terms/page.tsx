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
      <h1>Terms of service</h1>
      <p>
        This website accepts requests for cleaning services. A request is not a
        booking, binding quote or authorization to charge you. Cleanbury will
        review availability, location, access and scope with you. The website
        does not collect payment.
      </p>
      <h2>Pricing and approval</h2>
      <p>
        See <a href="/pricing.html">pricing</a> and each service description for
        scope, exclusions, discounts and starting prices. Ask for a written
        estimate. Additional work and charges require your approval before work
        begins.
      </p>
      <h2>Service concerns</h2>
      <p>
        Contact us about scheduling, changes, or concerns about completed work.
        The published 30-day workmanship warranty applies to eligible services
        subject to its stated conditions. These terms do not limit applicable
        consumer rights.
      </p>
      <p>
        Cleanbury Professional Cleaning Services · 2389 Main St, Suite 100,
        Glastonbury, CT 06033 · <a href="tel:+18608543909">860-854-3909</a> ·{" "}
        <a href="mailto:CleanburyCleaning@gmail.com">
          CleanburyCleaning@gmail.com
        </a>
      </p>
      <a href="/privacy">Privacy policy</a>
    </main>
  );
}
