import { notFound } from "next/navigation";
import { launch } from "../../server/launch.ts";
export const dynamic = "force-dynamic";
export const metadata = { title: "Privacy policy | Cleanbury" };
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
        margin: "3rem auto",
        lineHeight: 1.6,
        padding: "1rem",
        color: "#104731",
      }}
    >
      <a href="/">Cleanbury</a>
      <h1>Privacy policy</h1>
      <p>
        Cleanbury Professional Cleaning Services uses request information to
        contact you, evaluate the work, schedule service and keep a service
        history. A request does not sign you up for marketing.
      </p>
      <h2>Information we receive</h2>
      <p>
        We collect the name, phone or email, service, location, preferred time
        and notes you choose to submit, the page and campaign information, and a
        record of your consent. Please omit payment information, entry codes and
        sensitive details.
      </p>
      <h2>Processing and access</h2>
      <p>
        Render hosts this site and database. Hosting systems may process
        technical request and network information for operation and security.
        The owner uses a protected workspace. A private Telegram notification
        contains a request reference, service, city or area when available,
        status, time and a sign-in link. We exclude contact details, street
        address and notes from the notification.
      </p>
      <h2>Retention and requests</h2>
      <p>
        We keep information needed to respond to inquiries, provide service and
        address recordkeeping or dispute needs. We review closed inquiries for
        deletion. Protected backups can retain copies until they expire.
      </p>
      <p>
        To request access, correction or deletion, email{" "}
        <a href="mailto:CleanburyCleaning@gmail.com">
          CleanburyCleaning@gmail.com
        </a>{" "}
        with your request reference. We verify requests before disclosing or
        deleting information. Records needed for legal obligations or disputes
        may have to be retained.
      </p>
      <p>
        2389 Main St, Suite 100, Glastonbury, CT 06033 ·{" "}
        <a href="tel:+18608543909">860-854-3909</a>
      </p>
      <a href="/terms">Service terms</a>
    </main>
  );
}
