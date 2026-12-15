import type { Tx } from "../staff/runtime.ts";
import type { Prisma } from "../../../generated/prisma/client.ts";
export async function record(
  tx: Tx,
  v: { id: string; version: number; stage: string },
  actor: string,
  action: string,
  payload: object,
  receipt?: { requestKey: string; digest: string },
) {
  await tx.fieldEntry.create({
    data: {
      visitId: v.id,
      actor,
      version: v.version,
      stage: v.stage,
      action,
      payload: payload as Prisma.InputJsonValue,
      ...receipt,
    },
  });
}
