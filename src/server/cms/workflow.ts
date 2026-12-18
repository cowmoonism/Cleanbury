import { localOrigins } from "../origins.ts";
import type { Tx } from "../staff/runtime.ts";
import {
  references,
  special,
  type Site,
  type Fields,
} from "../../cms/model.ts";
import { ensure, plain, validate, uuid } from "./validation.ts";
import { website2Slots } from "../../cms/website2.ts";

export type Operation = {
  revision?: string;
  action: string;
  item: string;
  version: number;
  base: number;
  fields: Fields;
  summary: string;
  source: string;
  confirmation: string;
};
export async function log(
  tx: Tx,
  actor: string,
  action: string,
  item: string,
  revision?: string,
  success = true,
) {
  await tx.siteAudit.create({
    data: { actor, action, item, revision, success },
  });
}
export async function mediaReady(tx: Tx, row: Fields) {
  for (const id of [row.image, row.ogImage])
    if (id) {
      ensure(
        await tx.siteMedia.count({
          where: { id, approved: true, archived: false },
        }),
        "Select a rights-approved image first.",
        409,
      );
    }
}
export async function apply(tx: Tx, actor: string, b: Operation) {
  const { action, item } = b;
  const site = await tx.publishedSite.findUniqueOrThrow({ where: { id: 1 } });
  const content = site.content as Site;
  if (action === "read") {
    const revisions = await tx.siteRevision.findMany({
      orderBy: [{ item: "asc" }, { version: "desc" }],
      distinct: ["item"],
    });
    const media = await tx.siteMedia.findMany({
      omit: { bytes: true },
      orderBy: { createdAt: "desc" },
    });
    return {
      content,
      website2: website2Slots(),
      website2Enabled: process.env.WEBSITE_V2 === "enabled",
      base: site.version,
      revisions: revisions.filter((r) => !r.item.startsWith("Service Areas/")),
      media: media.map((m) => ({ ...m, usage: references(content, m.id) })),
      website: localOrigins(process.env).website,
      sandbox: process.env.APP_ENV === "test",
    };
  }
  if (action === "history") {
    ensure(!item || Object.hasOwn(content, item));
    const skip = Number(b.version || 0);
    ensure(Number.isSafeInteger(skip) && skip >= 0 && skip <= 100000);
    const where = item ? { item } : undefined;
    const revisions = await tx.siteRevision.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 21,
      skip,
    });
    const audit = await tx.siteAudit.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 21,
      skip,
    });
    return { revisions, audit };
  }
  if (action === "rights" || action === "archive") {
    ensure(uuid(item));
    ensure(
      action === "archive"
        ? !references(content, item).length
        : b.confirmation === "rights",
      "Confirm usage rights or remove published references first.",
      409,
    );
    const updated = await tx.siteMedia.updateMany({
      where: { id: item, archived: false },
      data: { approved: action === "rights", archived: action === "archive" },
    });
    ensure(updated.count === 1, "Media unavailable.", 409);
    await log(tx, actor, action, item);
    return { id: item };
  }
  ensure(typeof item === "string" && Object.hasOwn(content, item));
  const previous = await tx.siteRevision.findFirstOrThrow({
    where: { item },
    orderBy: { version: "desc" },
  });
  ensure(
    previous.version === b.version && b.base === site.version,
    "The website or draft changed. Refresh before continuing.",
    409,
  );
  const kind = special(item);
  let fields = previous.fields as Fields,
    summary = previous.summary,
    state = "",
    restoredFrom = previous.restoredFrom;
  if (action === "save" || action === "restore") {
    plain(b.summary, 180);
    ensure(b.summary.trim(), "Enter a change summary.");
    summary = b.summary.trim();
    fields = b.fields;
    if (action === "save") {
      // A client with an older field list cannot silently drop saved overrides.
      for (const key of Object.keys(previous.fields as Fields)) {
        if (key.startsWith("V2 "))
          ensure(
            fields && Object.hasOwn(fields, key),
            "Refresh the editor to retain website fields.",
            409,
          );
      }
    }
    restoredFrom = null;
    if (action === "restore") {
      ensure(
        uuid(b.source) &&
          ["Published", "Restored", "Rejected"].includes(previous.state),
        "Resolve the current draft first.",
        409,
      );
      const target = await tx.siteRevision.findFirst({
        where: { item, id: b.source, state: { in: ["Published", "Restored"] } },
      });
      ensure(target, "Select a published revision of this item.");
      fields = target.fields as Fields;
      restoredFrom = target.id;
      if (kind === "price")
        fields = { ...fields, effectiveFrom: content[item].effectiveFrom };
    }
    state = "Draft";
  } else {
    ensure(
      previous.base === site.version,
      "Another publication changed the site. Review and save again.",
      409,
    );
    const from = previous.state;
    if (action === "preview") {
      ensure(["Draft", "Review", "Approved"].includes(from));
      validate(content, item, fields);
      await mediaReady(tx, fields);
      return { content: { ...content, [item]: fields } };
    }
    if (action === "submit" && from === "Draft") state = "Review";
    if (action === "reject" && ["Review", "Approved"].includes(from))
      state = "Rejected";
    if (action === "approve" && from === "Review" && b.confirmation === kind)
      state = "Approved";
    if (action === "publish" && from === "Approved" && b.confirmation === kind)
      state = restoredFrom ? "Restored" : "Published";
    ensure(state, "Check the workflow stage and explicit approval.", 409);
  }
  validate(content, item, fields);
  if (action !== "reject") await mediaReady(tx, fields);
  if (action === "publish") {
    const code = item.split("/")[1];
    if (kind === "price") {
      ensure(
        process.env.APP_ENV === "test",
        "Price publication is restricted to the isolated test database.",
        403,
      );
      const last = await tx.servicePrice.findFirstOrThrow({
        where: { serviceCode: code },
        orderBy: { effectiveFrom: "desc" },
      });
      const effectiveFrom = new Date();
      ensure(
        last.effectiveFrom.toISOString() === fields.effectiveFrom &&
          effectiveFrom > last.effectiveFrom &&
          !!fields.cents &&
          String(last.cents) !== fields.cents,
        "Review the current effective amount.",
        409,
      );
      await tx.servicePrice.create({
        data: {
          serviceCode: code,
          kind: last.kind,
          currency: "USD",
          cents: Number(fields.cents),
          effectiveFrom,
        },
      });
      fields = { ...fields, effectiveFrom: effectiveFrom.toISOString() };
    }
    if (item.startsWith("Services/")) {
      const old = content[item];
      if (
        ["active", "category", "name"].some((key) => fields[key] !== old[key])
      )
        await tx.service.update({
          where: { code },
          data: {
            active: fields.active === "yes",
            categoryCode: fields.category,
            ...(fields.name !== old.name ? { name: fields.name } : {}),
          },
        });
    }
    const old = content[item];
    content[item] = fields;
    for (const id of [fields.image, fields.ogImage])
      if (id && !(await tx.publishedImage.count({ where: { id } }))) {
        const image = await tx.siteMedia.findUniqueOrThrow({
          where: { id },
          select: { bytes: true },
        });
        await tx.publishedImage.create({ data: { id, bytes: image.bytes } });
      }
    for (const id of [old.image, old.ogImage])
      if (id && !references(content, id).length)
        await tx.publishedImage.deleteMany({ where: { id } });
    await tx.publishedSite.update({
      where: { id: 1, version: site.version },
      data: { version: { increment: 1 }, content },
    });
  }
  const revision = await tx.siteRevision.create({
    data: {
      item,
      version: b.version + 1,
      base: site.version + (action === "publish" ? 1 : 0),
      summary,
      fields,
      actor,
      state,
      restoredFrom,
    },
  });
  await log(
    tx,
    actor,
    action === "publish" && restoredFrom ? "rollback" : action,
    item,
    revision.id,
  );
  return revision;
}
