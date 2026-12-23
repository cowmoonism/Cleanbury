"use client";
import { useState, useEffect, useRef, type FormEvent } from "react";
import { QRCodeSVG } from "qrcode.react";
import { roles, manages } from "../../../server/staff/policy.ts";
type Reply = {
  ok: boolean;
  challenge?: boolean;
  uri?: string;
  secret?: string;
  codes?: string[];
};
const labels: Record<string, string> = {
  login: "Sign in",
  invite: "Accept invitation",
  recover: "Send reset link",
  reset: "Reset password",
  enroll: "Set up authenticator",
  totp: "Verify code",
  backup: "Use recovery code",
  accept: "Create account",
};
function Field({
  name,
  label,
  type = "text",
  auto = "off",
}: {
  name: string;
  label: string;
  type?: string;
  auto?: string;
}) {
  return (
    <label>
      {label}
      <input
        name={name}
        required
        type={type}
        autoComplete={auto}
        maxLength={type === "password" ? 128 : 254}
        minLength={auto === "new-password" ? 15 : 1}
      />
    </label>
  );
}
export function Action({
  action,
  id,
  label,
  owner = false,
  onDone,
}: {
  action: string;
  id?: string;
  label?: string;
  owner?: boolean;
  onDone?: (r: Reply) => void;
}) {
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const token = useRef("");
  useEffect(() => {
    if (["reset", "accept"].includes(action) && location.hash) {
      token.current = location.hash.slice(1);
      history.replaceState(null, "", location.pathname);
    }
  }, [action]);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = e.currentTarget;
    if (
      ["reset-factor", "deactivate", "role", "revoke-all"].includes(action) &&
      !confirm(
        "Confirm this security change? Affected sessions will be revoked.",
      )
    )
      return;
    const body: Record<string, FormDataEntryValue> = Object.fromEntries(
      new FormData(form),
    );
    if (id) body.id = id;
    if (token.current) body.token = token.current;
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch("/api/staff/" + action, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        setMessage(
          res.status === 429
            ? "Too many attempts. Wait a minute."
            : "Unable to continue. Check your details and try again.",
        );
        return;
      }
      const data: Reply = await res.json();
      form.reset();
      if (onDone) {
        onDone(data);
        return;
      }
      if (["logout", "revoke-all", "password"].includes(action))
        location.replace("/admin/login");
      else location.reload();
    } catch {
      setMessage("Service unavailable. Please try later.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form method="post" onSubmit={submit}>
      {["login", "recover", "invite", "accept"].includes(action) && (
        <Field name="email" label="Email address" type="email" auto="email" />
      )}
      {action === "accept" && (
        <Field name="name" label="Full name" auto="name" />
      )}
      {["role", "invite"].includes(action) && (
        <label>
          Role
          <select name="role" defaultValue="TECHNICIAN">
            {roles
              .filter((r) => manages(owner ? "OWNER" : "ADMINISTRATOR", r))
              .map((r) => (
                <option key={r}>{r}</option>
              ))}
          </select>
        </label>
      )}
      {!["logout", "totp", "backup", "recover", "revoke"].includes(action) && (
        <Field
          name="password"
          label={
            ["accept", "reset"].includes(action)
              ? "New password (15+ characters)"
              : action === "login"
                ? "Password"
                : "Your current password"
          }
          type="password"
          auto={
            ["accept", "reset"].includes(action)
              ? "new-password"
              : "current-password"
          }
        />
      )}
      {action === "password" && (
        <Field
          name="next"
          label="New password (15+ characters)"
          type="password"
          auto="new-password"
        />
      )}
      {["totp", "backup"].includes(action) && (
        <Field
          name="code"
          label={action === "totp" ? "6-digit code" : "Recovery code"}
          auto="one-time-code"
        />
      )}
      <button disabled={busy}>
        {busy ? "Please wait…" : label || labels[action]}
      </button>
      {message && <p role="alert">{message}</p>}
    </form>
  );
}
export function Access({ path }: { path: string }) {
  const initial: Record<string, string> = {
    login: "login",
    invite: "accept",
    "forgot-password": "recover",
    "reset-password": "reset",
    mfa: "totp",
  };
  const [action, setAction] = useState(initial[path]);
  const [setup, setSetup] = useState<Reply>();
  useEffect(() => {
    if (path === "mfa" && location.search === "?enroll") setAction("enroll");
  }, [path]);
  function done(r: Reply) {
    if (action === "login")
      return location.replace("/admin/mfa" + (r.challenge ? "" : "?enroll"));
    if (action === "enroll") {
      setSetup(r);
      setAction("totp");
      return;
    }
    if (action === "recover") {
      setAction("sent");
      return;
    }
    location.replace(
      ["reset", "accept"].includes(action) ? "/admin/login" : "/admin",
    );
  }
  return (
    <div className="access-form">
      <span className="tag">Cleanbury · Staff only</span>
      <h2>
        {action === "login"
          ? "Sign in"
          : action === "sent"
            ? "Check your inbox"
            : setup
              ? labels.enroll
              : labels[action]}
      </h2>
      {action === "login" && <p>Use your invited staff account to continue.</p>}
      {action === "sent" ? (
        <p>If your account is eligible, a reset link will arrive shortly.</p>
      ) : (
        <>
          {setup && (
            <section className="mfa-setup">
              {setup.uri && (
                <>
                  <p>Scan this QR code with your authenticator app.</p>
                  <QRCodeSVG
                    value={setup.uri}
                    size={240}
                    marginSize={4}
                    level="M"
                    role="img"
                    aria-label="Cleanbury authenticator setup QR code"
                  />
                </>
              )}
              <details open={!setup.uri}>
                <summary>Enter the setup key manually</summary>
                <code data-key="setup">{setup.secret}</code>
              </details>
              <strong>Save these one-time recovery codes privately</strong>
              <pre>{setup.codes?.join("  ")}</pre>
              <p>Enter the current 6-digit code from your app to finish.</p>
            </section>
          )}
          <Action key={action} action={action} onDone={done} />
          {action === "login" && (
            <a href="/admin/forgot-password">Forgot password?</a>
          )}
          {path === "mfa" && !setup && action !== "enroll" && (
            <button
              className="link"
              onClick={() => setAction(action === "totp" ? "backup" : "totp")}
            >
              {action === "totp" ? "Use a recovery code" : "Use authenticator"}
            </button>
          )}
        </>
      )}
      {path === "mfa" ? (
        <Action action="logout" label="Cancel and sign out" />
      ) : (
        action !== "login" && <a href="/admin/login">Back to sign in</a>
      )}
    </div>
  );
}
