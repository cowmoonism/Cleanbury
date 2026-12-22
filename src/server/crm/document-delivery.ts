import "server-only";
import { digest, type Tx } from "../staff/runtime.ts";
import { financeEnabled } from "../release.ts";

import { local } from "../../crm/time.ts";

export function sampleNumber(series: string, ordinal: number, at: Date) {
  if (
    !/^(INV|EST|RCT|ADJ)$/.test(series) ||
    !Number.isSafeInteger(ordinal) ||
    ordinal < 1
  )
    throw Error();
  return (
    series +
    "-" +
    local(at).slice(0, 4) +
    "-" +
    String(ordinal).padStart(4, "0")
  );
}
// The staff writer transaction also holds the actor lock. Serialize each series on its own key.
export async function allocate(tx: Tx, series: string) {
  const at = new Date(),
    year = Number(local(at).slice(0, 4));
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('cleanbury.documents'),hashtext(${series + year}))`;
  const last = await tx.documentNumber.findFirst({
    where: { series, year },
    orderBy: { ordinal: "desc" },
  });
  const ordinal = (last?.ordinal ?? 0) + 1;
  await tx.documentNumber.create({ data: { series, year, ordinal } });
  return sampleNumber(series, ordinal, at);
}

type Envelope = {
  intent: string;
  version: number;
  document: string;
  recipient: string;
};
interface Provider {
  submit(message: Envelope): Promise<"SIMULATED" | "RETRY" | "FAILED">;
}
export const disabledTransport: Provider = {
  async submit() {
    throw Error("External delivery is disabled.");
  },
};
export const mockProvider = (unavailable = false): Provider => ({
  async submit() {
    return unavailable ? "RETRY" : "SIMULATED";
  },
});

export function reviewedRecipient(contact: string) {
  return (
    contact
      .split(" · ")
      .map((v) => v.trim())
      .find((v) => /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(v)) || ""
  );
}

export async function recipientReview(tx: Tx, customerId: string) {
  const c = await tx.customer.findUniqueOrThrow({
    where: { id: customerId },
    select: { email: true, updatedAt: true, archivedAt: true },
  });
  const recipient = c.archivedAt ? "" : reviewedRecipient(c.email || "");
  return {
    recipient,
    recipientStamp: digest(
      JSON.stringify([customerId, recipient, c.updatedAt, c.archivedAt]),
    ),
  };
}

// Persistent commands are separate from immutable provider attempts. Only a test provider
// can run here. A network adapter must run outside any CRM database transaction.
export async function runMock(
  tx: Tx,
  actor: string,
  key: string,
  cancel = false,
) {
  if (!financeEnabled()) throw Error();
  const request = await tx.financeDelivery.findUniqueOrThrow({
    where: { requestKey: key },
    include: { attempts: { orderBy: { attempt: "desc" }, take: 1 } },
  });
  const last = request.attempts[0];
  if (request.actor !== actor || !last) throw Error();
  if (!["QUEUED", "RETRY"].includes(last.state)) return { state: last.state };
  const doc = await tx.financeDoc.findUniqueOrThrow({
    where: { id: request.docId },
  });
  const attempt = last.attempt + 1;
  const { recipient, recipientStamp } = await recipientReview(
    tx,
    doc.customerId,
  );
  let state = cancel ? "CANCELLED" : "SUPERSEDED";
  if (
    !cancel &&
    doc.version === request.version &&
    recipient &&
    recipientStamp === request.recipientStamp
  ) {
    const mock = mockProvider(
      process.env.APP_ENV === "test" &&
        !!process.env.MOCK_DOCUMENT_PROVIDER &&
        !["mock", "MOCK"].includes(process.env.MOCK_DOCUMENT_PROVIDER),
    );
    const answer = await mock.submit({
      intent: request.id,
      document: request.document,
      version: request.version,
      recipient,
    });
    state = answer === "RETRY" && attempt === 3 ? "FAILED" : answer;
  }
  await tx.documentAttempt.create({
    data: { deliveryId: request.id, attempt, state },
  });
  return { state };
}
