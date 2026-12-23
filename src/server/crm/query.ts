import { expandedDesk } from "../release.ts";
import { agreedItems } from "../../crm/operations.ts";
import "server-only";
import { customers } from "./customers.ts";

import { campaignValue } from "../../../assets/website-attribution.js";
import { siteFields, complete, verified } from "./site.ts";
import { today, local } from "../../crm/time.ts";
import { serviceFilter } from "../launch.ts";
import type { Tx } from "../staff/runtime.ts";
import {
  allowed,
  readable,
  displayText,
  labels,
  pageSize,
  priceText,
  type Area,
  type View,
  type Data,
  type Entity,
} from "../../crm/shared.ts";
import { dispatchCounts } from "./board.ts";
import { notifications, indicators } from "./deliveries.ts";
import { check, fields, id } from "./mutations.ts";
import type { LeadStatus, JobStage } from "../../../generated/prisma/client.ts";

const person = { id: true, firstName: true, lastName: true } as const;
const address = siteFields;
const lead = {
  id: true,
  reference: true,
  firstName: true,
  lastName: true,
  status: true,
  requested: { select: { name: true } },
  source: true,
  createdAt: true,
  work: {
    select: {
      assigneeId: true,
      followUp: true,
      version: true,
      working: true,
      assignee: { select: { name: true } },
    },
  },
} as const;
const time = (d: Date | null | undefined) =>
  d?.toISOString().slice(0, 10) || "";
const created = (d: Date) => local(d) + " ET";
const clock = (n: number | null) =>
  n === null
    ? ""
    : String(Math.floor(n / 60)).padStart(2, "0") +
      ":" +
      String(n % 60).padStart(2, "0");
const name = (r: { firstName: string; lastName: string | null }) =>
  [r.firstName, r.lastName].filter(Boolean).join(" ");
const place = (r: {
  street: string;
  unit: string | null;
  city: string;
  state: string;
  zip: string;
}) => [r.street, r.unit, r.city, r.state, r.zip].filter(Boolean).join(", ");
const leadRows = (
  r: {
    id: string;
    reference: string;
    createdAt: Date;
    firstName: string;
    lastName: string | null;
    requested: { name: string };
    status: string;
    work: {
      working: unknown;
      assignee: { name: string } | null;
      followUp: Date | null;
    } | null;
  }[],
) =>
  r.map((l) => ({
    id: l.id,
    cells: [
      !expandedDesk() ? l.reference : created(l.createdAt),
      l.work?.working
        ? name(l.work.working as { firstName: string; lastName: string | null })
        : name(l),
      l.requested.name,
      l.work?.assignee?.name || "Unassigned",
      l.work?.followUp
        ? time(l.work.followUp) +
          " · " +
          (time(l.work.followUp) < today()
            ? "Overdue"
            : time(l.work.followUp) === today()
              ? "Due today"
              : "Upcoming")
        : "—",
    ],
    status: l.status,
  }));
const headers = () => [
  !expandedDesk() ? "Reference" : "Received",
  "Contact",
  "Requested service",
  "Assigned to",
  "Follow-up",
];
async function catalog(tx: Tx) {
  const rows = await tx.service.findMany({
    where: serviceFilter(process.env),
    orderBy: [{ categoryCode: "asc" }, { name: "asc" }],
    select: {
      code: true,
      name: true,
      kind: true,
      category: { select: { name: true } },
      prices: {
        where: { effectiveFrom: { lte: new Date() } },
        orderBy: { effectiveFrom: "desc" },
        take: 1,
        select: { effectiveFrom: true, kind: true, cents: true },
      },
      contents: { select: { component: { select: { name: true } } } },
    },
  });
  return rows.map((s) => ({
    id: s.code,
    label: s.name,
    category: s.category.name,
    scope:
      s.contents.map((c) => c.component.name).join(" + ") ||
      "Individual service",
    price: s.prices[0]
      ? priceText(s.prices[0].kind, s.prices[0].cents)
      : "Price unavailable",
    date: time(s.prices[0]?.effectiveFrom),
  }));
}
async function history(tx: Tx, role: string, area?: Entity, key?: string) {
  const events = await tx.activity.findMany({
    where: {
      success: true,
      ...(area
        ? { entity: area, target: key }
        : {
            entity: {
              in: [
                "customers",
                "properties",
                "leads",
                ...(allowed(role, "jobs") ? ["jobs"] : []),
              ],
            },
          }),
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: key ? 100 : 7,
    select: {
      actor: true,
      actorName: true,
      createdAt: true,
      action: true,
      target: true,
      entity: true,
      ...(key ? { note: { select: { body: true } } } : {}),
    },
  });
  return events.map((e) => ({
    actor:
      e.actor === "demo-seed"
        ? "Demo import"
        : e.actorName
          ? displayText(e.actorName)
          : "Author not recorded",
    action: e.action,
    time: e.createdAt.toISOString(),
    area: e.entity as Area,
    id: e.target,
    note: e.note ? displayText(e.note.body) : undefined,
  }));
}
export async function read(
  tx: Tx,
  role: string,
  area: Area,
  b: Data,
  actor?: string,
): Promise<View> {
  fields(b, "q filter page id options");
  const title = labels[area];
  const jobs = allowed(role, "jobs");
  if (area === "notifications") return notifications(tx, role, b);
  if (area === "dashboard") {
    const metrics: NonNullable<View["metrics"]> = [
      {
        label: "Total customers",
        area: "customers",
        count: await tx.customer.count(),
      },
      {
        label: "New leads",
        area: "leads",
        count: await tx.lead.count({ where: { status: "NEW" } }),
        filter: "NEW",
      },
      {
        label: "Awaiting follow-up",
        area: "leads",
        count: await tx.lead.count({
          where: {
            status: { in: ["NEW", "CONTACTED", "QUALIFIED"] },
            work: { followUp: { not: null } },
          },
        }),
        filter: "FOLLOW_UP",
      },
    ];
    if (jobs)
      metrics.push(
        {
          label: "Open jobs",
          area: "jobs",
          count: await tx.job.count({
            where: { stage: { in: ["OPEN", "IN_PROGRESS"] } },
          }),
          filter: "ACTIVE",
        },
        {
          label: "Completed jobs",
          area: "jobs",
          count: await tx.job.count({ where: { stage: "COMPLETED" } }),
          filter: "COMPLETED",
        },
      );
    if (allowed(role, "notifications")) metrics.push(...(await indicators(tx)));
    return {
      title,
      metrics,
      schedule: await dispatchCounts(tx),
      columns: headers(),
      rows: leadRows(
        await tx.lead.findMany({
          orderBy: { createdAt: "desc" },
          take: 6,
          select: lead,
        }),
      ),
      history: await history(tx, role),
    };
  }
  if (area === "catalog") {
    const data = await catalog(tx);
    return {
      title,
      subtitle:
        "Current catalog references in USD. No accepted charges or payments.",
      columns: [
        "Service",
        "Category",
        "Includes",
        "Catalog price",
        "Effective",
      ],
      rows: data.map((s) => ({
        id: s.id,
        cells: [s.label, s.category, s.scope, s.price, s.date],
      })),
    };
  }
  if (b.options) {
    check((b.q || "").length <= 100);
    const v: View = { title };
    if (area === "jobs" || area === "leads")
      v.services = (await catalog(tx))
        .filter((s) => area !== "jobs" || s.date)
        .map((s) => ({
          id: s.id,
          label: s.label + " · " + s.price,
        }));
    if (
      area === "properties" ||
      area === "jobs" ||
      (area === "leads" && b.id)
    ) {
      const people = await tx.customer.findMany({
        where: {
          archivedAt: null,
          ...(b.q
            ? {
                OR: [
                  { firstName: { contains: b.q, mode: "insensitive" } },
                  { lastName: { contains: b.q, mode: "insensitive" } },
                  { email: { contains: b.q, mode: "insensitive" } },
                  { phone: { contains: b.q } },
                ],
              }
            : {}),
        },
        orderBy: [{ firstName: "asc" }, { id: "asc" }],
        take: 100,
        select: {
          ...person,
          email: true,
          phone: true,
          properties: { where: { archivedAt: null }, select: address },
        },
      });
      v.people = people.map((c) => ({
        id: c.id,
        label: [name(c), c.phone || c.email, c.properties[0]?.street]
          .filter(Boolean)
          .join(" · "),
      }));
      v.places = people.flatMap((c) =>
        c.properties.map((p) => ({ owner: c.id, id: p.id, label: place(p) })),
      );
    }
    return v;
  }
  if (b.id) return detail(tx, role, area, id(b.id), actor);
  const page = Number(b.page || 1);
  check(
    Number.isSafeInteger(page) &&
      page >= 1 &&
      page <= 100000 &&
      (b.q || "").length <= 100,
  );
  const search = { contains: b.q || "", mode: "insensitive" as const };
  const filter = b.filter || "";
  const by = {
    skip: (page - 1) * pageSize,
    take: pageSize,
    orderBy: [{ createdAt: "desc" as const }, { id: "desc" as const }],
  };
  const contact = [
    ...((b.q || "").trim().includes(" ")
      ? [
          {
            AND: (b.q || "")
              .trim()
              .split(/\s+/)
              .map((contains) => ({
                OR: [
                  { firstName: { ...search, contains } },
                  { lastName: { ...search, contains } },
                ],
              })),
          },
        ]
      : []),
    { firstName: search },
    { lastName: search },
    { phone: search },
    { email: search },
  ];
  if (area === "leads") {
    check(
      [
        "",
        "NEW",
        "CONTACTED",
        "QUALIFIED",
        "CONVERTED",
        "LOST",
        "FOLLOW_UP",
        "WEBSITE_NEW",
      ].includes(filter),
    );
    const where = {
      OR: [
        ...contact,
        { reference: search },
        { source: search },
        { requested: { name: search } },
        { work: { assignee: { name: search } } },
        ...(b.q
          ? ["firstName", "lastName", "phone", "email"].map((k) => ({
              work: {
                working: {
                  path: [k],
                  string_contains: b.q,
                  mode: "insensitive" as const,
                },
              },
            }))
          : []),
      ],
      ...(filter === "FOLLOW_UP" ? { work: { followUp: { not: null } } } : {}),
      ...(filter === "WEBSITE_NEW"
        ? { status: "NEW" as const, source: "website" }
        : filter
          ? {
              status: {
                in: (filter === "FOLLOW_UP"
                  ? ["NEW", "CONTACTED", "QUALIFIED"]
                  : [filter]) as LeadStatus[],
              },
            }
          : {}),
    };
    return {
      title,
      columns: headers(),
      total: await tx.lead.count({ where }),
      rows: leadRows(await tx.lead.findMany({ ...by, where, select: lead })),
    };
  }
  if (area === "customers") {
    if (expandedDesk()) return customers(tx, role, b.q || "", filter, page);
    check(["", "ACTIVE", "ARCHIVED"].includes(filter));
    const where = {
      OR: contact,
      ...(filter
        ? { archivedAt: filter === "ACTIVE" ? null : { not: null } }
        : {}),
    };
    const data = await tx.customer.findMany({
      ...by,
      where,
      select: {
        ...person,
        email: true,
        phone: true,
        archivedAt: true,
        _count: { select: { properties: true } },
      },
    });
    return {
      title,
      columns: ["Customer", "Phone", "Email", "Properties"],
      total: await tx.customer.count({ where }),
      rows: data.map((c) => ({
        id: c.id,
        cells: [
          name(c),
          c.phone || "—",
          c.email || "—",
          String(c._count.properties),
        ],
        status: c.archivedAt ? "ARCHIVED" : "ACTIVE",
      })),
    };
  }
  if (area === "properties") {
    check(!filter || /^[A-Z]{2}$/.test(filter));
    const where = {
      OR: [
        { street: search },
        { city: search },
        { zip: search },
        { customer: { OR: contact } },
      ],
      ...(filter ? { state: filter } : {}),
    };
    const data = await tx.property.findMany({
      ...by,
      where,
      select: { ...address, customer: { select: person } },
    });
    return {
      title,
      columns: ["Service address", "Customer", "State"],
      total: await tx.property.count({ where }),
      rows: data.map((p) => ({
        id: p.id,
        cells: [place(p), name(p.customer), p.state],
      })),
    };
  }
  check(
    ["", "OPEN", "ACTIVE", "IN_PROGRESS", "COMPLETED", "CANCELLED"].includes(
      filter,
    ),
  );
  const where = {
    OR: [
      { reference: search },
      { property: { customer: { OR: contact } } },
      { property: { street: search } },
      { items: { some: { name: search } } },
    ],
    ...(filter
      ? {
          stage: {
            in: (filter === "ACTIVE"
              ? ["OPEN", "IN_PROGRESS"]
              : [filter]) as JobStage[],
          },
        }
      : {}),
  };
  const data = await tx.job.findMany({
    ...by,
    where,
    select: {
      id: true,
      reference: true,
      stage: true,
      createdAt: true,
      closedSite: true,
      property: { select: { ...address, customer: { select: person } } },
      provisional: true,
      items: { select: { name: true, serviceCode: true } },
    },
  });
  return {
    title,
    columns: [
      !expandedDesk() ? "Job" : "Job created",
      "Customer",
      "Address",
      "Requested services",
    ],
    total: await tx.job.count({ where }),
    rows: data.map((j) => ({
      id: j.id,
      cells: [
        !expandedDesk() ? j.reference : created(j.createdAt),
        name(j.property.customer),
        j.closedSite || place(j.property),
        agreedItems(j)
          .map((i) => i.name)
          .join(", "),
      ],
      status: j.stage,
    })),
  };
}
async function detail(
  tx: Tx,
  role: string,
  area: Entity,
  key: string,
  actor?: string,
): Promise<View> {
  const related: NonNullable<View["related"]> = [];
  const v: View = { title: "", related };
  const where = { id: key };
  const contact = { ...person, email: true, phone: true };
  const canJobs = allowed(role, "jobs");
  if (area === "leads") {
    const l = await tx.lead.findUniqueOrThrow({
      where,
      select: {
        ...lead,
        ...contact,
        street: true,
        unit: true,
        city: true,
        state: true,
        zip: true,
        comments: true,
        consentAt: true,
        consentVersion: true,
        utmSource: true,
        utmMedium: true,
        utmCampaign: true,
        utmTerm: true,
        utmContent: true,
        preferredDate: true,
        preferredStart: true,
        preferredEnd: true,
        customerId: true,
        propertyId: true,
        requestedCode: true,
        ...(canJobs ? { job: { select: { id: true, reference: true } } } : {}),
      },
    });
    v.title = !expandedDesk() ? l.reference : "Lead · " + created(l.createdAt);
    v.subtitle = name(l);
    v.fields = {
      status: l.status,
      canCreateJob:
        canJobs &&
        (await tx.servicePrice.count({
          where: {
            serviceCode: l.requestedCode,
            effectiveFrom: { lte: new Date() },
          },
        }))
          ? "yes"
          : "no",
      firstName: l.firstName,
      lastName: l.lastName || "",
      email: l.email || "",
      phone: l.phone || "",
      street: l.street || "",
      unit: l.unit || "",
      city: l.city || "",
      state: l.state || "",
      zip: l.zip || "",
      assigneeId: l.work?.assigneeId || "",
      followUp: time(l.work?.followUp),
      customerId: l.customerId || "",
      propertyId: l.propertyId || "",
      requestedCode: l.requestedCode,
      version: String(l.work?.version || 0),
      ...Object.fromEntries(
        Object.entries((l.work?.working || {}) as Data).map(([k, x]) => [
          k,
          x || "",
        ]),
      ),
    };
    v.facts = [
      ["Service", l.requested.name],
      ["Source", l.source],
      [
        "Received (UTC)",
        l.createdAt.toISOString().slice(0, 16).replace("T", " "),
      ],
      ["Contact", [l.phone, l.email].filter(Boolean).join(" · ")],
      [
        "Address",
        [l.street, l.unit, l.city, l.state, l.zip].filter(Boolean).join(", "),
      ],
      [
        "Preference (Eastern)",
        [time(l.preferredDate), clock(l.preferredStart), clock(l.preferredEnd)]
          .filter(Boolean)
          .join(" · "),
      ],
      ["Original message", l.comments || ""],
    ];
    const w = v.fields;
    v.subtitle = [w.firstName, w.lastName].filter(Boolean).join(" ");
    w.addressState =
      !w.street && !w.unit && !w.city
        ? "Address missing"
        : complete({
              street: w.street,
              city: w.city,
              state: w.state,
              zip: w.zip,
              unit: w.unit,
            })
          ? "Address provided"
          : "Address incomplete";
    if (l.source === "website") {
      const meta = await tx.websiteSubmission.findUnique({
        where: { leadId: key },
        select: {
          page: true,
          landingPage: true,
          ctaPage: true,
          property: true,
        },
      });
      if (meta) {
        if (meta.landingPage && meta.ctaPage)
          v.facts.push(
            ["Landing page", meta.landingPage],
            ["CTA page", meta.ctaPage],
          );
        v.facts.push(
          [meta.landingPage ? "Form page" : "Source page", meta.page],
          ["Property information", meta.property || ""],
        );
      }
      // Older campaign columns could contain arbitrary text. Never expose
      // that text through the detail view or its authenticated API.
      for (const key of [
        "utmSource",
        "utmMedium",
        "utmCampaign",
        "utmTerm",
        "utmContent",
      ] as const) {
        const value = campaignValue(key, l[key]);
        if (value) v.facts.push(["UTM " + key.slice(3).toLowerCase(), value]);
      }
      if (l.consentVersion && l.consentAt)
        v.facts.push([
          "Service consent",
          l.consentVersion + " · " + l.consentAt.toISOString(),
        ]);
      if (allowed(role, "notifications")) {
        const event = await tx.outboxEvent.findFirst({
          where: { leadId: key, type: "lead.created" },
          select: { id: true, state: true, failureCode: true },
        });
        if (event) {
          v.facts.push([
            "Notification",
            event.failureCode === "AMBIGUOUS" || event.failureCode === "TIMEOUT"
              ? "AMBIGUOUS"
              : event.state,
          ]);
          related.push({
            area: "notifications",
            id: event.id,
            label: "Delivery history",
          });
        }
      }
    }
    if (l.customerId)
      related.push({
        area: "customers",
        id: l.customerId,
        label: "Linked customer",
      });
    if (l.propertyId)
      related.push({
        area: "properties",
        id: l.propertyId,
        label: "Service property",
      });
    if (canJobs && l.job)
      related.push({
        area: "jobs",
        id: l.job.id,
        label: !expandedDesk() ? l.job.reference : "Linked job",
      });
    v.team = (
      await tx.user.findMany({
        where: {
          enabled: true,
          role: { in: ["OWNER", "ADMINISTRATOR", "MANAGER", "DISPATCHER"] },
        },
        select: { id: true, name: true },
        orderBy: { name: "asc" },
      })
    ).map((u) => ({ id: u.id, label: u.name }));
  } else if (area === "jobs") {
    const j = await tx.job.findUniqueOrThrow({
      where,
      select: {
        reference: true,
        stage: true,
        closedSite: true,
        createdAt: true,
        updatedAt: true,
        property: { select: { ...address, customer: { select: person } } },
        lead: { select: { reference: true, id: true } },
        items: {
          select: { name: true, kind: true, cents: true, effectiveFrom: true },
        },
      },
    });
    v.title = !expandedDesk() ? j.reference : "Job · " + created(j.createdAt);
    v.fields = { status: j.stage };
    v.subtitle = name(j.property.customer);
    v.facts = [
      ["Service address", j.closedSite || place(j.property)],
      ["Created", time(j.createdAt)],
      ["Last status update", time(j.updatedAt)],
    ];
    v.prices = j.items.map((i) => ({
      name: i.name,
      price: priceText(i.kind, i.cents),
      version: time(i.effectiveFrom),
    }));
    related.push(
      {
        area: "customers",
        id: j.property.customer.id,
        label: name(j.property.customer),
      },
      {
        area: "properties",
        id: j.property.id,
        label: j.closedSite || place(j.property),
      },
    );
    if (j.lead)
      related.push({
        area: "leads",
        id: j.lead.id,
        label: !expandedDesk() ? j.lead.reference : "Original inquiry",
      });
  } else {
    if (area === "customers") {
      const c = await tx.customer.findUniqueOrThrow({
        where,
        select: {
          ...contact,
          archivedAt: true,
          updatedAt: true,
          properties: {
            select: { ...address, archivedAt: true },
            orderBy: [{ createdAt: "asc" }, { id: "asc" }],
          },
        },
      });
      v.title = name(c);
      v.fields = {
        status: c.archivedAt ? "ARCHIVED" : "ACTIVE",
        version: c.updatedAt.toISOString(),
        firstName: c.firstName,
        lastName: c.lastName || "",
        email: c.email || "",
        phone: c.phone || "",
      };
      v.facts = [
        ["Phone", c.phone || ""],
        ["Email", c.email || ""],
      ];
      for (const p of c.properties)
        related.push({
          area: "properties",
          id: p.id,
          label: place(p),
          archived: !!p.archivedAt,
        });
      if (expandedDesk()) {
        v.summaries = (await customers(tx, role, "", "", 1, key)).summaries;
        v.visits = (
          await tx.visit.findMany({
            where: { job: { customerId: key } },
            orderBy: [{ start: "desc" }, { id: "desc" }],
            select: {
              id: true,
              start: true,
              stage: true,
              closedSite: true,
              assignments: {
                where: { released: null },
                select: {
                  technician: { select: { userId: true, active: true } },
                },
              },
              version: true,
              entries: {
                where: { action: "submit" },
                orderBy: { version: "desc" },
                take: 1,
                select: { version: true, payload: true },
              },
              ...(canJobs ? { jobId: true } : {}),
              job: { select: { property: { select: address } } },
            },
          })
        ).map((a) => ({
          id: a.id,
          own:
            role === "OWNER" &&
            !!actor &&
            a.assignments.length === 1 &&
            a.assignments[0].technician.active &&
            a.assignments[0].technician.userId === actor,
          start: a.start.toISOString(),
          stage: a.stage,
          serviceDate:
            a.stage === "COMPLETED" && a.entries[0]?.version === a.version - 1
              ? (a.entries[0].payload as { report?: { serviceDate?: string } })
                  .report?.serviceDate
              : undefined,
          address: a.closedSite || place(a.job.property),
          ...(canJobs ? { jobId: a.jobId } : {}),
        }));
      }
    } else {
      const p = await tx.property.findUniqueOrThrow({
        where,
        select: {
          ...address,
          customer: { select: { ...person, archivedAt: true } },
          archivedAt: true,
          sizeSqFt: true,
          hvac: true,
          dryer: true,
          chimney: true,
          access: true,
        },
      });
      v.title = p.street;
      v.subtitle = name(p.customer);
      v.fields = {
        version: String(p.version),
        addressState: verified(p)
          ? "Address confirmed"
          : complete(p)
            ? "Address provided"
            : "Address incomplete",
        status: p.customer.archivedAt || p.archivedAt ? "ARCHIVED" : "ACTIVE",
        customerId: p.customer.id,
        street: p.street,
        unit: p.unit || "",
        city: p.city,
        state: p.state,
        zip: p.zip,
        sizeSqFt: String(p.sizeSqFt || ""),
        hvac: p.hvac || "",
        dryer: p.dryer || "",
        chimney: p.chimney || "",
        access: p.access || "",
      };
      v.facts = [
        ["Address", place(p)],
        [
          "Verification",
          v.fields.addressState +
            " · v" +
            p.addressVersion +
            (p.confirmedAt
              ? " · " + p.confirmedAt.toISOString().slice(0, 16) + " UTC"
              : ""),
        ],
        ["Size (sq ft)", v.fields.sizeSqFt],
        ["HVAC", p.hvac || ""],
        ["Dryer vent", p.dryer || ""],
        ["Fireplace & chimney", p.chimney || ""],
        ["Access notes", p.access || ""],
      ];
      related.push({
        area: "customers",
        id: p.customer.id,
        label: name(p.customer),
      });
    }
    const linked =
      area === "customers" ? { customerId: key } : { propertyId: key };
    for (const l of await tx.lead.findMany({
      where: linked,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: {
        id: true,
        reference: true,
        status: true,
        createdAt: true,
        requested: { select: { name: true } },
      },
    }))
      related.push({
        area: "leads",
        id: l.id,
        label: !expandedDesk()
          ? l.reference
          : [l.requested.name, readable(l.status), created(l.createdAt)].join(
              " · ",
            ),
      });
    if (canJobs)
      for (const j of await tx.job.findMany({
        where: linked,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        select: {
          id: true,
          reference: true,
          stage: true,
          createdAt: true,
          closedSite: true,
          property: { select: { ...address, archivedAt: true } },
          provisional: true,
          items: { select: { name: true, serviceCode: true } },
        },
      }))
        related.push({
          area: "jobs",
          id: j.id,
          stage: j.stage,
          propertyId: j.property.id,
          archived: !!j.property.archivedAt,
          service: agreedItems(j)
            .map((i) => i.name)
            .join(", "),
          label: !expandedDesk()
            ? j.reference
            : [
                agreedItems(j)
                  .map((i) => i.name)
                  .join(", "),
                j.closedSite || place(j.property),
                readable(j.stage),
                created(j.createdAt),
              ].join(" · "),
        });
  }
  if (area !== "customers" || !expandedDesk())
    v.history = await history(tx, role, area, key);
  return v;
}
