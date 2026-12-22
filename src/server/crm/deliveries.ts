import "server-only";
import type { Tx } from "../staff/runtime.ts";
import type { Prisma } from "../../../generated/prisma/client.ts";
import { check, fields, id } from "./mutations.ts";
import { pageSize, type Data, type View } from "../../crm/shared.ts";

const source = {
  type: "lead.created",
  lead: { source: "website", website: { isNot: null } },
};
const waiting: Prisma.OutboxEventWhereInput = {
  state: { in: ["PENDING", "RETRY_DUE", "LEASED"] },
};
const ambiguous = ["AMBIGUOUS", "TIMEOUT"];
const status = (event: { state: string; failureCode: string | null }) =>
  event.state === "FAILED" && ambiguous.includes(event.failureCode || "")
    ? "AMBIGUOUS"
    : event.state;
const stamp = (d: Date | null) =>
  d ? d.toISOString().slice(0, 19).replace("T", " ") + " UTC" : "—";
export async function indicators(
  tx: Tx,
): Promise<NonNullable<View["metrics"]>> {
  return [
    {
      label: "New website leads",
      count: await tx.lead.count({
        where: { source: "website", status: "NEW" },
      }),
      area: "leads",
      filter: "WEBSITE_NEW",
    },
    {
      label: "Pending notifications",
      count: await tx.outboxEvent.count({ where: { ...source, ...waiting } }),
      area: "notifications",
      filter: "WAITING",
    },
    {
      label: "Needs attention",
      count: await tx.outboxEvent.count({
        where: { ...source, state: "FAILED" },
      }),
      area: "notifications",
      filter: "ATTENTION",
    },
  ];
}
export async function notifications(
  tx: Tx,
  role: string,
  b: Data,
): Promise<View> {
  check(!b.options);
  const select = {
    id: true,
    leadId: true,
    type: true,
    version: true,
    state: true,
    attempts: true,
    createdAt: true,
    availableAt: true,
    leaseUntil: true,
    completedAt: true,
    failureCode: true,
    lead: {
      select: { reference: true, website: { select: { destination: true } } },
    },
  } as const;
  if (b.id) {
    const event = await tx.outboxEvent.findFirstOrThrow({
      where: { ...source, id: id(b.id) },
      select: {
        ...select,
        deliveryAttempts: { orderBy: { number: "desc" }, take: 100 },
        retries: { orderBy: { createdAt: "desc" }, take: 100 },
      },
    });
    const state = status(event);
    const operators = event.retries.length
      ? await tx.user.findMany({
          where: { id: { in: event.retries.map((r) => r.actor) } },
          select: { id: true, name: true },
        })
      : [];
    return {
      title: event.lead!.reference,
      subtitle: "Telegram · " + event.lead!.website?.destination,
      fields: {
        status: state,
        attempts: String(event.attempts),
        retry: role === "OWNER" && event.state === "FAILED" ? "yes" : "no",
      },
      facts: [
        ["Notification", event.id],
        ["Event", event.type + " v" + event.version],
        ["Created", stamp(event.createdAt)],
        ["Attempts", String(event.attempts)],
        [
          "Next eligible",
          ["PENDING", "RETRY_DUE"].includes(state)
            ? stamp(event.availableAt)
            : "—",
        ],
        ["Lease expires", stamp(event.leaseUntil)],
        ["Completed", stamp(event.completedAt)],
        [
          "Delivery latency",
          state === "DELIVERED" && event.completedAt
            ? event.completedAt.getTime() - event.createdAt.getTime() + " ms"
            : "—",
        ],
        ["Failure category", event.failureCode || "None"],
      ],
      related: [{ area: "leads", id: event.leadId!, label: "Open lead" }],
      history: [
        ...event.deliveryAttempts.map((a) => ({
          area: "notifications" as const,
          id: event.id,
          time: a.started.toISOString(),
          actor: "Worker · attempt " + a.number,
          action: a.outcome,
          note: [
            a.reason,
            a.finished && "Finished " + stamp(a.finished),
            a.nextAt && "Retry " + stamp(a.nextAt),
          ]
            .filter(Boolean)
            .join(" · "),
        })),
        ...event.retries.map((a) => ({
          area: "notifications" as const,
          id: event.id,
          time: a.createdAt.toISOString(),
          actor:
            (operators.find((u) => u.id === a.actor && u.name !== u.id)?.name ||
              "Name unavailable") + " · Owner",
          action: "manual retry",
          note: "After attempt " + a.afterAttempt,
        })),
      ].sort((a, b) => b.time.localeCompare(a.time)),
    };
  }
  const filter = b.filter || "",
    page = Number(b.page || 1);
  check(
    (b.q || "").length <= 100 &&
      Number.isInteger(page) &&
      page >= 1 &&
      page <= 100000,
  );
  const conditions: Record<string, Prisma.OutboxEventWhereInput> = {
    "": {},
    WAITING: waiting,
    ATTENTION: { state: "FAILED" },
    PENDING: { state: "PENDING" },
    LEASED: { state: "LEASED" },
    RETRY_DUE: { state: "RETRY_DUE" },
    DELIVERED: { state: "DELIVERED" },
    FAILED: { state: "FAILED", failureCode: { notIn: ambiguous } },
    AMBIGUOUS: { state: "FAILED", failureCode: { in: ambiguous } },
  };
  check(Object.hasOwn(conditions, filter));
  const where: Prisma.OutboxEventWhereInput = {
    AND: [
      source,
      conditions[filter],
      { lead: { reference: { contains: b.q || "", mode: "insensitive" } } },
    ],
  };
  const rows = await tx.outboxEvent.findMany({
    where,
    select,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: pageSize,
    skip: (page - 1) * pageSize,
  });
  const oldest = await tx.outboxEvent.findFirst({
    where: { ...source, ...waiting },
    orderBy: { createdAt: "asc" },
    select: { createdAt: true },
  });
  const health = await tx.workerHealth.findUnique({
    where: {
      destination:
        process.env.APP_ENV === "production"
          ? "LIVE"
          : process.env.INTAKE_DESTINATION === "TEST"
            ? "TEST"
            : "MOCK",
    },
  });
  const pulse =
    health && Date.now() - health.seen.getTime() < 60000
      ? "Worker online"
      : "No recent worker heartbeat";
  const pause =
    health?.resume && health.resume.getTime() > Date.now()
      ? " · Paused until " + stamp(health.resume)
      : "";
  const retries = await tx.outboxEvent.count({
    where: { ...source, state: "RETRY_DUE" },
  });
  return {
    title: "Notifications",
    subtitle:
      pulse +
      pause +
      " · Search by lead reference. Retries due or scheduled · " +
      retries +
      " · Oldest pending · " +
      stamp(oldest?.createdAt ?? null),
    columns: ["Received", "Destination", "Attempts", "Status"],
    total: await tx.outboxEvent.count({ where }),
    rows: rows.map((e) => ({
      id: e.id,
      cells: [
        stamp(e.createdAt),
        "Telegram · " + e.lead!.website?.destination,
        String(e.attempts),
      ],
      status: status(e),
    })),
  };
}
export async function retry(
  tx: Tx,
  actor: string,
  b: Data,
  correlation: string,
) {
  fields(b, "id expected");
  const key = id(b.id);
  check(/^[1-9]\d{0,8}$/.test(b.expected));
  const [row] = await tx.$queryRaw<
    { ok: boolean }[]
  >`SELECT public.retry_delivery(${key}::uuid,${actor},${correlation}::uuid,${Number(b.expected)}::integer) AS ok`;
  check(row.ok, "Refresh the record before attempting recovery.");
  return key;
}
