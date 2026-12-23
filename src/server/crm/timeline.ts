import { expandedDesk } from "../release.ts";
import "server-only";
import { financeEnabled } from "../release.ts";
import { createHash } from "node:crypto";
import { Prisma } from "../../../generated/prisma/client.ts";
import { allowed, type Data } from "../../crm/shared.ts";
import {
  categories,
  noteRoles,
  privateCategories,
  visibilityLevels,
  type Note,
} from "../../crm/notes.ts";
import { openStages, validDay, instant, add } from "../../crm/time.ts";
import type { Tx } from "../staff/runtime.ts";
import { check, fields, id, Conflict } from "./mutations.ts";
import { noteText } from "./note-text.ts";

const { sql } = Prisma;
const targets = "customer property job visit lead";
function permit(ok: unknown): asserts ok {
  if (!ok) throw Error();
}

export async function context(
  tx: Tx,
  actor: string,
  role: string,
  b: Data,
  pins = false,
) {
  const field = role === "TECHNICIAN";
  const keys = targets.split(" ").filter((k) => b[k]);
  check(
    keys.length === 1 ||
      (pins && b.property && b.customer && keys.length === 2),
  );
  const direct = keys[0];
  if (field) permit(direct === "visit");
  const key = id(b[direct]);
  let property = b.property ? id(b.property) : null;
  let job = b.job ? id(b.job) : null;
  const visit = b.visit ? id(b.visit) : null;
  const lead = b.lead ? id(b.lead) : null;
  let customer = b.customer ? id(b.customer) : null;
  let closed = false;
  let addressVersion: number | null = null,
    siteLabel: string | null = null;
  if (visit) {
    const v = await tx.visit.findFirstOrThrow({
      where: {
        id: visit,
        ...(field
          ? {
              stage: { in: openStages },
              assignments: {
                some: {
                  released: null,
                  technician: { active: true, userId: actor },
                },
              },
            }
          : {}),
      },
      select: { jobId: true },
    });
    job = v.jobId;
  }
  if (job) {
    permit(visit || allowed(role, "jobs"));
    property = (
      await tx.job.findUniqueOrThrow({
        where: { id: job },
        select: { propertyId: true },
      })
    ).propertyId;
  }
  if (property) {
    const p = await tx.property.findFirstOrThrow({
      where: { id: property, customerId: customer || undefined },
      select: {
        customerId: true,
        archivedAt: true,
        addressVersion: true,
        street: true,
        unit: true,
        city: true,
        state: true,
        zip: true,
      },
    });
    customer = p.customerId;
    addressVersion = p.addressVersion;
    siteLabel = [p.street, p.unit, p.city, p.state, p.zip]
      .filter(Boolean)
      .join(", ");
    closed = !!p.archivedAt;
  }
  if (lead) {
    customer = (
      await tx.lead.findUniqueOrThrow({
        where: { id: lead },
        select: { customerId: true },
      })
    ).customerId;
  }
  if (customer) {
    const c = await tx.customer.findUniqueOrThrow({
      where: { id: customer },
      select: { archivedAt: true },
    });
    closed ||= !!c.archivedAt;
  }
  return {
    direct,
    key,
    customer,
    property,
    job,
    visit,
    lead,
    closed,
    field,
    addressVersion,
    siteLabel,
  };
}

export async function timeline(
  tx: Tx,
  actor: string,
  role: string,
  action: string,
  b: Data,
  correlation: string,
) {
  const field = role === "TECHNICIAN",
    owner = role === "OWNER";
  permit(expandedDesk() && (field || allowed(role, "customers")));
  if (action === "read" || action === "pins") {
    fields(
      b,
      targets +
        (action === "read"
          ? " q author role category day mode at cursor site order preview"
          : " at cursor profile"),
    );
    const c = await context(tx, actor, role, b, action === "pins");
    if (b.profile) check(c.direct === "customer" && !c.property);
    return feed(tx, c, actor, role, b, action === "pins");
  }
  const creating = action === "add",
    editing = action === "edit";
  check(["add", "edit", "archive", "pin", "unpin", "history"].includes(action));
  fields(
    b,
    creating
      ? targets + " requestKey category visibility body pin"
      : action === "history"
        ? "id"
        : "id version requestKey" + (editing ? " body" : ""),
  );
  if (field) permit(creating || editing);
  const previous = creating
    ? null
    : await tx.teamNote.findUniqueOrThrow({
        where: { id: id(b.id) },
        include: {
          revisions: {
            orderBy: { version: "desc" },
            take: 1,
            select: { pinned: true, version: true, action: true },
          },
        },
      });
  const visibility = previous?.visibility || b.visibility;
  const category = previous?.category || b.category;
  check(visibilityLevels.includes(visibility) && categories.includes(category));
  permit(owner || visibility !== "Owner Only");
  permit(category !== "Financial" || (owner && financeEnabled()));
  permit(!privateCategories.includes(category) || visibility === "Owner Only");
  if (field)
    permit(
      category === "Technician" && visibility === "Operational Team" && !b.pin,
    );
  const c = await context(
    tx,
    actor,
    role,
    previous
      ? {
          customer: previous.customerId || "",
          property: previous.propertyId || "",
          visit: previous.visitId || "",
          job: previous.jobId || "",
          lead: previous.leadId || "",
        }
      : b,
  );
  if (previous && previous.addressVersion !== c.addressVersion) {
    permit(!field);
    check(
      action === "history" || action === "archive",
      "Address changed. Keep this note for history and add a new note for the current address.",
    );
  }
  if (previous && action === "history") {
    return {
      changes: await tx.teamNoteRevision.findMany({
        where: { noteId: previous.id },
        orderBy: { version: "desc" },
        select: {
          author: true,
          role: true,
          at: true,
          action: true,
          version: true,
          body: true,
        },
      }),
    };
  }
  const requestKey = id(b.requestKey);
  const digest = createHash("sha256")
    .update(
      JSON.stringify([
        role,
        action,
        Object.entries(b).sort(([a], [z]) => a.localeCompare(z)),
      ]),
    )
    .digest("hex");
  const receipt = await tx.teamNoteRevision.findUnique({
    where: { actor_requestKey: { actor, requestKey } },
    select: { noteId: true, digest: true },
  });
  if (receipt) {
    if (receipt.digest !== digest)
      throw new Conflict(
        "This request was already used. Refresh before trying again.",
      );
    return { id: receipt.noteId };
  }
  check(!c.closed, "Restore the customer before adding or changing notes.");
  const body = creating || editing ? noteText(b.body) : null;
  const current = previous?.revisions[0];
  if (previous) {
    const original = await tx.teamNoteRevision.findUniqueOrThrow({
      where: { noteId_version: { noteId: previous.id, version: 1 } },
      select: { actor: true },
    });
    if (editing || (action === "archive" && !owner))
      permit(original.actor === actor);
    if (
      !current ||
      current.action === "archive" ||
      String(current.version) !== b.version
    )
      throw new Conflict(
        "Note changed. Refresh and review the latest version.",
      );
    if (!editing && action !== "archive")
      check(current.pinned !== (action === "pin"));
  }
  check(!b.pin || b.pin === "yes");
  const { name: author } = await tx.user.findUniqueOrThrow({
    where: { id: actor, enabled: true },
    select: { name: true },
  });
  const noteId =
    previous?.id ||
    (
      await tx.teamNote.create({
        data: {
          visibility,
          category,
          addressVersion: c.addressVersion,
          siteLabel: c.siteLabel,
          customerId: b.customer || null,
          propertyId: b.property || null,
          visitId: b.visit || null,
          jobId: b.job || null,
          leadId: b.lead || null,
        },
        select: { id: true },
      })
    ).id;
  await tx.teamNoteRevision.create({
    data: {
      noteId,
      version: (current?.version || 0) + 1,
      actor,
      author,
      role,
      action,
      body,
      pinned: editing
        ? !!current?.pinned
        : creating
          ? b.pin === "yes"
          : action === "pin",
      requestKey,
      digest,
      correlation,
    },
  });
  return { id: noteId };
}

// Source IDs come from actual FK edges. Access to a property, visit or lead
// never expands into a query across the customer's entire history.
async function feed(
  tx: Tx,
  c: Awaited<ReturnType<typeof context>>,
  actor: string,
  role: string,
  b: Data,
  pins: boolean,
) {
  const owner = role === "OWNER",
    finance = owner && financeEnabled(),
    jobs = allowed(role, "jobs");
  const { field, customer, property, job, visit, lead } = c;
  const all = c.direct === "customer" && (!pins || b.profile === "yes");
  const ancestors = pins || field;
  check(!b.mode || ["all", "archived"].includes(b.mode));
  check(!b.category || categories.includes(b.category));
  check(!b.role || noteRoles.includes(b.role) || b.role === "unknown");
  const preview = b.preview === "yes";
  check(
    !b.preview || (preview && all && !pins && !b.at && !b.cursor && !b.mode),
  );
  check(!b.day || validDay(b.day));
  check((b.q || "").length <= 100 && (b.author || "").length <= 100);
  if (field) permit(!b.site && !b.order && !b.mode);
  if (!jobs) permit(!b.order);
  const at = b.at ? new Date(b.at) : null;
  check(!at || (Number.isFinite(+at) && b.cursor));
  const from = b.day ? instant(b.day, "00:00") : null;
  const until = b.day ? instant(add(b.day, 1), "00:00") : null;
  if (b.day) check(from && until);
  const legacy = !pins && !field;
  const includeOffice = legacy && (all || !!lead);
  const includeField = legacy && jobs && (all || !!visit || !!job);
  const count = all && !pins && !at;
  const limit = preview ? 3 : 25;
  const rows = await tx.$queryRaw<(Note & { total?: number })[]>(sql`
 WITH targets AS (
   SELECT 'Customer' AS source, ${customer}::uuid AS id, NULL::uuid AS property, NULL::uuid AS job, NULL::uuid AS lead, NULL::uuid AS visit
   WHERE ${all || ancestors}
   UNION ALL SELECT 'Property',p.id,p.id,NULL,NULL,NULL FROM "Property" p
     WHERE ${all ? sql`p."customerId"=${customer}::uuid` : sql`p.id=${property}::uuid AND ${ancestors || c.direct === "property"}`}
   UNION ALL SELECT 'Job',j.id,j."propertyId",j.id,j."leadId",NULL FROM "Job" j WHERE ${jobs || field}
     AND ${all ? sql`j."customerId"=${customer}::uuid` : sql`j.id=${job}::uuid AND ${ancestors || c.direct === "job"}`}
   UNION ALL SELECT 'Visit',v.id,j."propertyId",j.id,j."leadId",v.id FROM "Visit" v JOIN "Job" j ON v."jobId"=j.id
     WHERE ${all ? sql`j."customerId"=${customer}::uuid` : sql`v.id=${visit}::uuid`}
   UNION ALL SELECT 'Lead',l.id,l."propertyId",${jobs ? sql`j.id` : sql`NULL::uuid`},l.id,NULL FROM "Lead" l
     LEFT JOIN "Job" j ON j."leadId"=l.id
     WHERE ${all ? sql`l."customerId"=${customer}::uuid` : sql`l.id=${lead}::uuid`}
 ), notes AS (
   SELECT t.*, 'note:'||n.id AS key, n.id AS "noteId", n.visibility,n.category,
     first.at,first.author,first.role,first.actor=${actor} AS own,latest.version,
     latest.pinned AND ((n."propertyId" IS NULL AND n."jobId" IS NULL AND n."visitId" IS NULL) OR n."addressVersion"=linked."addressVersion") AS pinned,latest.action='archive' AS archived,content.version>1 AS edited,content.body
   FROM targets t JOIN "TeamNote" n ON
    (t.source='Customer' AND n."customerId"=t.id) OR (t.source='Property' AND n."propertyId"=t.id)
    OR (t.source='Visit' AND n."visitId"=t.id) OR (t.source='Job' AND n."jobId"=t.id)
    OR (t.source='Lead' AND n."leadId"=t.id)
   LEFT JOIN "Property" linked ON linked.id=t.property
   JOIN "TeamNoteRevision" first ON first."noteId"=n.id AND first.version=1
   CROSS JOIN LATERAL (SELECT r.* FROM "TeamNoteRevision" r WHERE r."noteId"=n.id ORDER BY r.version DESC LIMIT 1) latest
   CROSS JOIN LATERAL (SELECT r.body,r.version FROM "TeamNoteRevision" r WHERE r."noteId"=n.id AND r.body IS NOT NULL ORDER BY r.version DESC LIMIT 1) content
   WHERE ${field ? sql`n.visibility='Operational Team' AND (latest.pinned OR t.source='Visit')` : sql`(${owner} OR n.visibility<>'Owner Only')`}
   AND (${finance} OR n.category<>'Financial')
   AND latest.action ${b.mode === "archived" ? sql`=` : sql`<>`} 'archive'
   AND (${!pins} OR latest.pinned)
   AND (${!pins && !field} OR (n."propertyId" IS NULL AND n."jobId" IS NULL AND n."visitId" IS NULL) OR n."addressVersion"=linked."addressVersion")
   ${
     !legacy || b.mode === "archived"
       ? Prisma.empty
       : sql`
   UNION ALL SELECT e.source,e.id,e.property,e.job,e.lead,e.visit,e.key,NULL,e.visibility,e.category,
     e.at,e.author,e.role,false,0,false,false,false,e.body FROM (
    SELECT t.*,'activity:'||a.id AS key,'Office Only' AS visibility,
      CASE WHEN t.source='Job' THEN 'Job' WHEN t.source='Property' THEN 'Property'
        WHEN r.body ILIKE '%callback%' THEN 'Follow-up' ELSE 'General' END AS category,
      a."createdAt" AS at,a."actorName" AS author,a."actorRole" AS role,coalesce(r.body,a.action) AS body
    FROM targets t JOIN "Activity" a ON a.target=t.id AND a.entity=CASE WHEN t.source='Property' THEN 'properties' ELSE lower(t.source)||'s' END
    LEFT JOIN "RecordNote" r ON r."activityId"=a.id
    WHERE a.success AND (${b.mode === "all"} OR a.action='note')
    AND NOT (t.source='Lead' AND a.action='note' AND EXISTS(
      SELECT FROM "ContactLog" contact WHERE contact."leadId"=t.id
        AND contact.actor=a.actor AND contact."createdAt"=a."createdAt"
        AND (contact.outcome=r.body OR split_part(contact.outcome,' · ',1)=r.body)))
    ${
      !includeOffice
        ? Prisma.empty
        : sql`
    UNION ALL SELECT t.*,'contact:'||l.id,'Office Only','Phone Call',l."createdAt",l."actorName",l."actorRole",
      concat_ws(' · ',l.outcome,nullif(l.note,''),l."nextStep")
      FROM targets t JOIN "ContactLog" l ON l."leadId"=t.lead WHERE t.source='Lead'
    UNION ALL SELECT t.*,'message:'||l.id,'Office Only','General',l."createdAt",NULL,NULL,l.comments
      FROM targets t JOIN "Lead" l ON l.id=t.lead WHERE t.source='Lead' AND coalesce(l.comments,'')<>''
    `
    }
    UNION ALL SELECT t.*,'visit:'||v.id,'Office Only','Dispatcher',v."updatedAt",NULL,NULL,
      concat_ws(' · ',nullif(v.notes,''),nullif(v.instructions,''),nullif(v.reason,''))
      FROM targets t JOIN "Visit" v ON v.id=t.visit WHERE concat(v.notes,v.instructions,v.reason)<>''
    UNION ALL SELECT t.*,'property:'||p.id,'Office Only','Access Instructions',p."updatedAt",NULL,NULL,p.access
      FROM targets t JOIN "Property" p ON p.id=t.property WHERE t.source='Property' AND coalesce(p.access,'')<>''
    ${
      !includeField
        ? Prisma.empty
        : sql`
    UNION ALL SELECT t.*,'report:'||f."visitId"||':'||f.version,'Office Only','Technician',f.at,f."actorName",f."actorRole",
      concat_ws(' · ',f.action,
        CASE WHEN f.payload->>'mode' IN ('owner-direct','technician-report') AND f.action='submit'
        THEN concat('Service date ',f.payload#>>'{report,serviceDate}', ' · ', coalesce(f.payload->>'outcome','Submitted for review'),
        CASE WHEN jsonb_array_length(f.payload->'skipped')>0 THEN ' · Skipped '||(SELECT string_agg(s,', ') FROM jsonb_array_elements_text(f.payload->'skipped') s) END) END,
        nullif(f.payload#>>'{report,notes}',''),nullif(f.payload#>>'{report,problems}',''),
        nullif(f.payload#>>'{report,incomplete}',''),f.payload->>'reason',checks.comments,extras.comments)
      FROM targets t JOIN "FieldEntry" f ON f."visitId"=t.visit
      CROSS JOIN LATERAL (
        SELECT string_agg(nullif(x->>'comment',''),' · ') AS comments FROM jsonb_array_elements(f.payload#>'{report,results}') x
      ) checks
      CROSS JOIN LATERAL (
        SELECT string_agg(nullif(concat_ws(' · ',x->>'service',x->>'issue',x->>'comment'),''),' · ') AS comments FROM jsonb_array_elements(f.payload#>'{report,suggestions}') x
      ) extras
      WHERE ${b.mode === "all"} OR f.payload->>'mode' IN ('owner-direct','technician-report') OR concat(f.payload#>>'{report,notes}',f.payload#>>'{report,problems}',f.payload#>>'{report,incomplete}',f.payload->>'reason',checks.comments,extras.comments)<>''
    `
    }
    ${
      !owner
        ? Prisma.empty
        : sql`
    UNION ALL SELECT t.*,'scope:'||j.id||':'||h.seq,'Owner Only','Job',(h.entry->>'at')::timestamptz,h.entry->>'actorName',h.entry->>'actorRole',
      concat_ws(' · ','Change order',h.entry->>'decision',h.entry->>'reason')
      FROM targets t JOIN "Job" j ON j.id=t.job
      CROSS JOIN LATERAL jsonb_array_elements(j.provisional->'history') WITH ORDINALITY AS h(entry,seq)
      WHERE t.source='Job' AND h.entry->>'reason' IS NOT NULL
    UNION ALL SELECT t.*,'change:'||w.id,'Owner Only','Job',w."createdAt",w."actorName",w."actorRole",
      concat_ws(' · ',w.body,w.decision,w.evidence,w.withdrawal)
      FROM targets t JOIN "WorkAddition" w ON w."jobId"=t.job WHERE t.source='Job'
    ${
      !all || !finance
        ? Prisma.empty
        : sql`
    UNION ALL SELECT 'Finance',d.id,d."propertyId",d."jobId",NULL,NULL,'finance:'||f.id,'Owner Only','Financial',f.at,f."actorName",f."actorRole",
      concat_ws(' · ',d.number,f.operation,f.reason)
      FROM "FinanceDoc" d JOIN "FinanceEvent" f ON f."docId"=d.id WHERE d."customerId"=${customer}::uuid AND (${b.mode === "all"} OR f.reason<>'')
    UNION ALL SELECT 'Payment',d.id,d."propertyId",d."jobId",NULL,NULL,'payment:'||p.id,'Owner Only','Financial',p.at,p."actorName",p."actorRole",
      concat_ws(' · ',p.number,p.note)
      FROM "FinanceDoc" d JOIN "PaymentEntry" p ON p."docId"=d.id WHERE d."customerId"=${customer}::uuid AND p.note<>''
    `
    }
    `
    }
   ) e
   ${
     b.mode === "all"
       ? sql`
   UNION ALL SELECT t.*,'revision:'||n.id||':'||r.version,NULL,n.visibility,n.category,
    r.at,r.author,r.role,false,0,false,false,false,
    CASE r.action WHEN 'archive' THEN 'Note archived' WHEN 'pin' THEN 'Note pinned'
      WHEN 'unpin' THEN 'Note unpinned' ELSE 'Note edited' END
    FROM targets t JOIN "TeamNote" n ON
    (t.source='Customer' AND n."customerId"=t.id) OR (t.source='Property' AND n."propertyId"=t.id)
    OR (t.source='Visit' AND n."visitId"=t.id) OR (t.source='Job' AND n."jobId"=t.id)
    OR (t.source='Lead' AND n."leadId"=t.id)
    JOIN "TeamNoteRevision" r ON r."noteId"=n.id AND r.version>1
    WHERE (${owner} OR n.visibility<>'Owner Only') AND (${finance} OR n.category<>'Financial')
   `
       : Prisma.empty
   }
   `
   }
 )
 SELECT n.key,n.source,n."noteId",n.at,n.author,n.role,n.category,n.visibility,n.version,n.own,n.body,n.pinned,n.archived,n.edited,
 ${count ? sql`count(*) OVER()::int AS total,` : Prisma.empty}
 ${
   field
     ? sql`NULL AS property,NULL AS job,NULL AS lead,NULL AS visit,NULL AS location,NULL AS reference,NULL AS "leadRef",NULL AS start`
     : sql`
 n.property,${jobs ? sql`n.job` : sql`NULL AS job`},n.lead,n.visit,coalesce(original."siteLabel",j."closedSite",concat_ws(', ',p.street,p.unit,p.city,p.state,p.zip)) AS location,
 ${jobs ? sql`CASE WHEN j.id IS NOT NULL THEN 'Job · '||to_char(j."createdAt" AT TIME ZONE 'America/New_York','Mon DD, YYYY HH24:MI')||' ET' END AS reference` : sql`NULL AS reference`},
 CASE WHEN l.id IS NOT NULL THEN 'Lead · '||to_char(l."createdAt" AT TIME ZONE 'America/New_York','Mon DD, YYYY HH24:MI')||' ET' END AS "leadRef",v.start`
 }
 FROM notes n LEFT JOIN "TeamNote" original ON original.id=n."noteId" LEFT JOIN "Property" p ON p.id=n.property LEFT JOIN "Job" j ON j.id=n.job
 LEFT JOIN "Lead" l ON l.id=n.lead LEFT JOIN "Visit" v ON v.id=n.visit
 WHERE strpos(lower(n.body),lower(${b.q || ""}::text))>0 AND strpos(lower(coalesce(n.author,'')),lower(${b.author || ""}::text))>0
 ${b.category ? sql`AND n.category=${b.category}` : Prisma.empty}
 ${b.role ? (b.role === "unknown" ? sql`AND n.role IS NULL` : sql`AND n.role=${b.role}`) : Prisma.empty}
 ${b.site ? sql`AND n.property=${id(b.site)}::uuid` : Prisma.empty}
 ${b.order ? sql`AND n.job=${id(b.order)}::uuid` : Prisma.empty}
 ${from ? sql`AND n.at>=${from} AND n.at<${until}` : Prisma.empty}
 ${at ? sql`AND (n.at,n.key)<(${at},${b.cursor}::text)` : Prisma.empty}
 ORDER BY ${preview ? sql`n.pinned ASC,` : Prisma.empty} n.at DESC,n.key DESC LIMIT ${limit + 1}`);
  const total = count ? (rows[0]?.total ?? 0) : undefined;
  for (const row of rows) delete row.total;
  return {
    rows: rows.slice(0, limit).filter((n) => !preview || !n.pinned),
    more: rows.length > limit,
    total,
    owner,
    field,
    closed: c.closed,
  };
}
