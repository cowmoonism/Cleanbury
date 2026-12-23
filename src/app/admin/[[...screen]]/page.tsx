import { reviewPolicy } from "../../../server/crm/finance-policy.ts";
import { FinanceScope } from "../../../crm/release.tsx";
import {
  expandedDesk,
  recoveryOnly,
  financeEnabled,
} from "../../../server/release.ts";
import { Shell, Home, Lead } from "../../../crm/desk.tsx";
import { v2 } from "../../../server/crm/operator.ts";
import { access } from "../../../crm/finance.ts";
import { local, portalAllowed, ownerOnly } from "../../../server/launch.ts";
import { BrandImage } from "../../../brand/image.tsx";
import { headers } from "next/headers";
import { redirect, notFound } from "next/navigation";
import { current, staff, audit } from "../../../server/staff/runtime.ts";
import { ownerAddresses, ownerScope } from "../../../server/staff/owners.ts";
import { SessionActivity } from "./session-activity.tsx";
import { ChangeAuthenticator } from "./change-authenticator.tsx";
import {
  pageAllowed,
  manages,
  directory,
} from "../../../server/staff/policy.ts";
import { Action, Access } from "./controls.tsx";
import "./staff.css";
import { Studio } from "../../../cms/studio.tsx";
import { Dispatch } from "../../../crm/dispatch.tsx";
import { Portal } from "../../../crm/portal.tsx";
import { plans, leadsTeam } from "../../../server/crm/schedule.ts";
import { Finance, Workspace } from "../../../crm/workspace.tsx";
import { allowed, isArea } from "../../../crm/shared.ts";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Staff workspace · Cleanbury",
  icons: {
    icon: "/assets/cleanbury-48.png",
    apple: "/assets/cleanbury-180.png",
  },
  robots: { index: false, follow: false },
};
const href = "/admin";
function Brand() {
  return (
    <a className="brand" href={href}>
      <BrandImage />
    </a>
  );
}
export default async function Screen({
  params,
  searchParams,
}: {
  searchParams: Promise<{
    day?: string;
    new?: string;
    customer?: string;
    property?: string;
    repeat?: string;
    visit?: string;
    job?: string;
    filter?: string;
    tech?: string;
    tab?: string;
    item?: string;
  }>;
  params: Promise<{ screen?: string[] }>;
}) {
  const path = (await params).screen?.join("/") ?? "";
  const hosted = !local(process.env);
  const restricted =
    hosted ||
    (process.env.APP_ENV === "test" && process.env.TEST_OWNER_SCOPE === "yes");
  if (restricted && !portalAllowed(path, v2())) notFound();
  if (hosted) {
    let ok = false;
    try {
      ok =
        ownerOnly(process.env) &&
        portalAllowed(path, v2()) &&
        (await headers()).get("host") ===
          new URL(process.env.AUTH_BASE_URL!).host;
    } catch {}
    if (!ok) notFound();
  }
  const publicForm = [
    "invite",
    "forgot-password",
    "reset-password",
    "mfa",
  ].includes(path);
  const me = publicForm
    ? null
    : await current(await headers()).catch(() => undefined);
  if (me === undefined) {
    return (
      <main className="workspace">
        <h1>We couldn’t check your session</h1>
        <p>Refresh this page to try again. You may still be signed in.</p>
      </main>
    );
  }
  if (path === "login" && me)
    redirect(
      me.verified
        ? "/admin"
        : me.user.twoFactorEnabled
          ? "/admin/mfa"
          : "/admin/mfa?enroll",
    );
  if (path === "login" || publicForm) {
    return (
      <main className="access">
        <section className="panel">
          <Brand />
          <div>
            <span className="tag">Staff workspace</span>
            <h1>
              Welcome to
              <br />
              Cleanbury.
            </h1>
            <p>One secure place for your team account and access settings.</p>
          </div>
          <small>Cleanbury Professional Cleaning Services</small>
        </section>
        <section className="gate">
          <Access path={path} />
        </section>
      </main>
    );
  }
  if (!me) redirect("/admin/login");
  if (!me.verified) redirect("/admin/mfa");
  const { user } = me;
  if (restricted && user.role !== "OWNER") notFound();
  const finance = financeEnabled() && access(user.role);
  if (path === "finance" && !finance) notFound();
  const limited = !expandedDesk();
  const modern = v2() && user.role === "OWNER";
  if (modern) {
    const [, section, id, extra] = path.split("/");
    let content;
    if (path === "crm/day" || path === "crm" || path === "crm/dashboard")
      content = <Home restricted={limited} day={section === "day"} />;
    else if (
      path.startsWith("crm/") &&
      !extra &&
      ["leads", "booking"].includes(section) &&
      id &&
      /^[a-f0-9-]{36}$/.test(id)
    )
      content = (
        <Lead restricted={limited} id={id} book={section === "booking"} />
      );
    else content = await modulePage();
    return (
      <FinanceScope
        value={finance}
        reminders={v2() && !limited && allowed(user.role, "customers")}
      >
        <Shell path={path} restricted={restricted}>
          <SessionActivity />
          {recoveryOnly() && (
            <p role="status">Read-only recovery. Changes are paused.</p>
          )}
          {content}
        </Shell>
      </FinanceScope>
    );
  }
  return (
    <FinanceScope
      value={finance}
      reminders={v2() && !limited && allowed(user.role, "customers")}
    >
      {await modulePage()}
    </FinanceScope>
  );
  async function modulePage() {
    if (path === "finance" && access(user.role)) {
      const { item, job, tab, customer, new: compose } = await searchParams;
      const valid = (s: unknown) =>
        typeof s === "string" && /^[0-9a-f-]{36}$/.test(s) ? s : "";
      return (
        <>
          {user.role === "OWNER" && tab === "settings" && (
            <details className="card">
              <summary>Commercial readiness · Live billing disabled</summary>
              <p>
                Configured values are samples. Approval requires an owner
                decision on record. Missing tax policy does not mean zero tax.
              </p>
              <dl>
                {reviewPolicy().map(({ label, state, sample }) => (
                  <div key={label}>
                    <dt>
                      <strong>{label}</strong>
                    </dt>
                    <dd>
                      {state}
                      {sample && " · " + sample}
                    </dd>
                  </div>
                ))}
              </dl>
            </details>
          )}
          <Finance
            embedded={modern}
            role={user.role}
            item={valid(item)}
            customer={valid(customer)}
            newDocument={typeof compose === "string" ? compose : ""}
            job={user.role === "ACCOUNTANT" || item ? "" : valid(job)}
            tab={typeof tab === "string" ? tab : ""}
          />
        </>
      );
    }
    if (
      path === "field" &&
      (user.role === "TECHNICIAN" || leadsTeam(user.role))
    ) {
      const { item } = await searchParams;
      return (
        <Portal
          user={user.name}
          role={user.role}
          focus={
            typeof item === "string" && /^[a-f0-9-]{36}$/.test(item) ? item : ""
          }
        />
      );
    }
    if (path === "crm/website" && user.role === "OWNER") {
      const { tab, item } = await searchParams;
      return (
        <Studio
          section={typeof tab === "string" ? tab : "Overview"}
          selected={typeof item === "string" ? item : ""}
        />
      );
    }
    if (path === "crm" || path.startsWith("crm/")) {
      const [, area = "dashboard", id = "", extra] = path.split("/");
      if (
        !id &&
        !extra &&
        ((plans(user.role) && ["dispatch", "technicians"].includes(area)) ||
          (area === "schedule" && user.role === "TECHNICIAN"))
      ) {
        const {
          filter,
          tech,
          day,
          visit,
          customer,
          property,
          repeat,
          new: fresh,
        } = await searchParams;
        return (
          <Dispatch
            fresh={modern && !limited && fresh === "yes"}
            repeat={
              modern &&
              !limited &&
              typeof repeat === "string" &&
              /^[a-f0-9-]{36}$/.test(repeat)
                ? repeat
                : ""
            }
            customer={
              typeof customer === "string" && /^[a-f0-9-]{36}$/.test(customer)
                ? customer
                : ""
            }
            property={
              typeof property === "string" && /^[a-f0-9-]{36}$/.test(property)
                ? property
                : ""
            }
            modern={modern}
            initialDay={
              (modern || (!restricted && plans(user.role))) &&
              typeof day === "string"
                ? day
                : ""
            }
            selected={
              (modern || (!restricted && plans(user.role))) &&
              typeof visit === "string" &&
              /^[a-f0-9-]{36}$/.test(visit)
                ? visit
                : ""
            }
            restricted={limited}
            techId={
              typeof tech === "string" && /^[0-9a-f-]{36}$/.test(tech)
                ? tech
                : ""
            }
            role={user.role}
            user={user.name}
            section={area}
            focus={
              typeof filter === "string" && /^[0-9a-f-]{36}$/.test(filter)
                ? filter
                : ""
            }
          />
        );
      }
      if (
        !isArea(area) ||
        extra ||
        !allowed(user.role, area) ||
        (id && !/^[a-f0-9-]{36}$/.test(id))
      )
        notFound();
      const { filter } = await searchParams;
      return (
        <Workspace
          modern={modern}
          restricted={limited}
          area={area}
          id={id}
          user={user.name}
          role={user.role}
          filter={typeof filter === "string" ? filter : ""}
        />
      );
    }
    if (!pageAllowed(user.role, path)) notFound();
    const { db } = staff();
    const settings = path === "settings/security";
    const peers =
      settings && user.role === "OWNER" && ownerScope(process.env)
        ? await db.user.findMany({
            where: {
              role: "OWNER",
              email: { in: ownerAddresses(process.env) },
              enabled: true,
            },
            select: { name: true, id: true, twoFactorEnabled: true },
            orderBy: { name: "asc" },
          })
        : [];
    const users = path === "settings/users";
    const security = "/admin/settings/security",
      team = "/admin/settings/users";
    const sessions = settings
      ? await db.session.findMany({
          where: { userId: user.id, expiresAt: { gt: new Date() } },
          select: { id: true, createdAt: true, seenAt: true, verifiedAt: true },
          orderBy: { createdAt: "desc" },
        })
      : [];
    const events = settings
      ? await db.securityEvent.findMany({
          where: user.role === "OWNER" ? {} : { actor: user.id },
          orderBy: { createdAt: "desc" },
          take: 30,
          select: {
            id: true,
            action: true,
            success: true,
            createdAt: true,
            actor: true,
            target: true,
          },
        })
      : [];
    if (settings || users)
      await audit(db, settings ? "events" : "directory", true, user.id);
    const scope =
      user.role === "OWNER"
        ? {}
        : {
            role: {
              notIn: ["OWNER", "ADMINISTRATOR"] as (
                "OWNER" | "ADMINISTRATOR"
              )[],
            },
          };
    const people = users
      ? await db.user.findMany({
          where: scope,
          select: { id: true, name: true, role: true, enabled: true },
          orderBy: { name: "asc" },
        })
      : [];
    const invites = users
      ? await db.staffInvite.findMany({
          where: { ...scope, closedAt: null, expiresAt: { gt: new Date() } },
          select: { id: true, email: true, role: true },
        })
      : [];
    return (
      <>
        <header>
          <Brand />
          <nav>
            <a href={href}>Overview</a>
            {!restricted && finance && <a href="/admin/finance">Finance</a>}
            {user.role === "TECHNICIAN" && (
              <a href="/admin/crm/schedule">My schedule</a>
            )}
            {!restricted &&
              (leadsTeam(user.role) || user.role === "TECHNICIAN") && (
                <a href="/admin/field">
                  {user.role === "TECHNICIAN" ? "My work" : "Manager review"}
                </a>
              )}
            {allowed(user.role, "dashboard") && (
              <a href="/admin/crm/dashboard">CRM</a>
            )}
            <a href={security}>Security</a>
            {!restricted && directory(user.role) && <a href={team}>Team</a>}
          </nav>
          <Action action="logout" label="Sign out" />
        </header>
        <main className="workspace">
          <span className="tag">
            Staff workspace / {user.role.toLowerCase()}
          </span>
          <h1>
            {settings
              ? "Account security"
              : users
                ? "Team access"
                : "Welcome, " + user.name.split(" ")[0] + "."}
          </h1>
          {!path && (
            <>
              <section className="hero">
                <span className="badge">
                  ✓ &nbsp; Two-step verification active
                </span>
                <h2>Your account</h2>
                <p>
                  {user.name} · {user.email}
                </p>
                <a className="button" href={security}>
                  Manage security ↗
                </a>
              </section>
              <div className="grid">
                <a className="card" href={security}>
                  <span className="tag">Personal</span>
                  <h2>Sessions & activity ↗</h2>Review sign-ins, sign out
                  devices or change your password.
                </a>
                {!restricted && directory(user.role) && (
                  <a className="card" href={team}>
                    <span className="tag">Administration</span>
                    <h2>Team access ↗</h2>Invite staff and manage account
                    access.
                  </a>
                )}
              </div>
              <p className="muted">
                {allowed(user.role, "dashboard") ? (
                  <a className="button" href="/admin/crm/dashboard">
                    Open CRM dashboard →
                  </a>
                ) : user.role === "TECHNICIAN" ? (
                  <a className="button" href="/admin/field">
                    Open technician portal
                  </a>
                ) : (
                  "No additional tools available."
                )}
              </p>
            </>
          )}
          {settings && (
            <>
              {peers.length > 1 && (
                <section className="card">
                  <h2>Team · Owners</h2>
                  <p>
                    Both Owners have the same CRM permissions. Each person
                    manages their own password, authenticator and devices.
                  </p>
                  {peers.map((peer) => (
                    <p key={peer.id}>
                      {peer.name}
                      {peer.id === user.id ? " (you)" : ""} ·{" "}
                      {peer.twoFactorEnabled
                        ? "MFA enabled"
                        : "MFA setup required"}
                    </p>
                  ))}
                </section>
              )}
              <p>
                Sessions end after 30 minutes of inactivity or 8 hours from
                sign-in.{" "}
                {modern &&
                  "Typing and interacting with the open CRM count as activity."}
              </p>
              <div className="grid">
                <section className="card">
                  <h2>Change password</h2>
                  <Action action="password" label="Change and sign out" />
                </section>
                <section className="card">
                  <h2>Active sessions</h2>
                  {sessions.map((s) => (
                    <div key={s.id} className="row">
                      <span>
                        {s.id === me!.id
                          ? "This device"
                          : s.verifiedAt
                            ? "Verified"
                            : "Pending verification"}{" "}
                        · {s.seenAt.toISOString().slice(0, 16)} UTC
                      </span>
                      <Action action="revoke" id={s.id} label="Revoke" />
                    </div>
                  ))}
                  <Action action="revoke-all" label="Sign out everywhere" />
                </section>
              </div>
              {user.role === "OWNER" && !recoveryOnly() && (
                <ChangeAuthenticator />
              )}
              <section className="card">
                <h2>Security history</h2>
                {events.map((e) => (
                  <div key={e.id} className="row">
                    <strong>
                      {e.action} · {e.success ? "Success" : "Denied"}
                    </strong>
                    <span>
                      {e.actor === user.id
                        ? "You"
                        : e.actor?.slice(0, 8) || "System"}{" "}
                      {e.target && "→ " + e.target.slice(0, 8)}
                    </span>
                    <time>{e.createdAt.toISOString().slice(0, 16)} UTC</time>
                  </div>
                ))}
              </section>
            </>
          )}
          {users && (
            <>
              <div className="grid">
                <section className="card">
                  <h2>Invite employee</h2>
                  <Action
                    action="invite"
                    label="Send invitation"
                    owner={user.role === "OWNER"}
                  />
                </section>
                <section className="card">
                  <h2>Pending invitations</h2>
                  {!invites.length && <p>No pending invitations.</p>}
                  {invites.map((i) => (
                    <div key={i.id}>
                      <strong>
                        {i.email} · {i.role}
                      </strong>
                      <Action
                        action="cancel"
                        label="Revoke invitation"
                        id={i.id}
                      />
                    </div>
                  ))}
                </section>
              </div>
              <section className="card">
                <h2>Staff accounts</h2>
                {people.map((p) => (
                  <details key={p.id}>
                    <summary>
                      {p.name} · {p.role} · {p.enabled ? "Active" : "Disabled"}
                    </summary>
                    {user.id !== p.id && manages(user.role, p.role) ? (
                      <div className="grid">
                        <Action
                          action="role"
                          label="Assign role"
                          id={p.id}
                          owner={user.role === "OWNER"}
                        />
                        <Action
                          action={p.enabled ? "deactivate" : "activate"}
                          label={p.enabled ? "Deactivate" : "Activate"}
                          id={p.id}
                        />
                        {user.role === "OWNER" && (
                          <Action
                            action="reset-factor"
                            label="Reset MFA and lock"
                            id={p.id}
                          />
                        )}
                      </div>
                    ) : (
                      <p>Your role and access cannot be changed here.</p>
                    )}
                  </details>
                ))}
              </section>
            </>
          )}
        </main>
      </>
    );
  }
}
