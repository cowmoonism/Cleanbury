"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { QRCodeSVG } from "qrcode.react";
import "./change-authenticator.css";

type Setup = { ticket: string; uri: string; codes: string[] };
const uncertain =
  "We couldn’t confirm the result. Keep both authenticator entries and both sets of recovery codes. Check sign-in in a private window with the new password and a fresh code before trying again.";

async function send(action: string, data: Record<string, string>) {
  return fetch("/api/staff/factor-" + action, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(data),
    cache: "no-store",
    signal: AbortSignal.timeout(20000),
  });
}

function Code({ label }: { label: string }) {
  return (
    <label>
      {label}
      <input
        name="code"
        autoComplete="one-time-code"
        inputMode="numeric"
        pattern="[0-9]{6}"
        maxLength={6}
        required
      />
    </label>
  );
}

export function ChangeAuthenticator() {
  const [step, setStep] = useState<
    "closed" | "check" | "handoff" | "setup" | "unknown"
  >("closed");
  const [setup, setSetup] = useState<Setup>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const active = useRef(false);

  function close(text: string) {
    setSetup(undefined);
    setStep("closed");
    setMessage(text);
  }
  useEffect(() => {
    if (step !== "closed") heading.current?.focus();
  }, [step]);
  useEffect(() => {
    if (!setup) return;
    function clear() {
      setSetup(undefined);
      setStep(active.current ? "unknown" : "closed");
      setMessage(
        active.current
          ? uncertain
          : "Setup closed. Start again with a fresh code.",
      );
    }
    const timer = window.setTimeout(clear, 300000);
    window.addEventListener("pagehide", clear);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pagehide", clear);
    };
  }, [setup]);

  async function cancel() {
    if (active.current) return;
    if (!setup) return close("");
    active.current = true;
    setBusy(true);
    try {
      const result = await send("cancel", { ticket: setup.ticket });
      if (!result.ok) throw Error();
      close("Setup canceled. Your current sign-in still works.");
    } catch {
      close(
        "Cancellation could not be confirmed. The pending setup expires in five minutes.",
      );
    } finally {
      active.current = false;
      setBusy(false);
    }
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (active.current) return;
    const form = e.currentTarget;
    const values = new FormData(form);
    const code = String(values.get("code"));
    const next = String(values.get("next"));
    if (setup && next !== values.get("repeat")) {
      setMessage("New passwords must match.");
      return;
    }
    setMessage("");
    setBusy(true);
    active.current = true;
    try {
      const response = setup
        ? await send("confirm", {
            ticket: setup.ticket,
            code,
            next,
            saved: String(values.get("saved")),
          })
        : await send("start", {
            password: String(values.get("password")),
            code,
          });
      if (response.status === 429) {
        setMessage("Too many attempts. Wait a minute before trying again.");
        return;
      }
      if (response.status === 403) {
        setMessage(
          setup
            ? "Check the new code and choose a different password. If five minutes have passed, start again."
            : "Check your password and enter a fresh unused code from your current authenticator.",
        );
        return;
      }
      if (!response.ok) throw Error();
      const data = await response.json();
      if (!data.ok) throw Error();
      form.reset();
      if (setup) {
        close("");
        window.location.replace("/admin/login");
      } else {
        setSetup(data);
        setStep("handoff");
      }
    } catch {
      if (setup) {
        setSetup(undefined);
        setStep("unknown");
        setMessage(uncertain);
      } else
        setMessage(
          "Could not start setup. Keep your existing authenticator and try again with a fresh code.",
        );
    } finally {
      active.current = false;
      setBusy(false);
    }
  }

  return (
    <section className="card factor-change" aria-labelledby="factor-heading">
      <h2 id="factor-heading" tabIndex={-1} ref={heading}>
        Change authenticator
      </h2>
      {step === "closed" && (
        <>
          <p>
            Move this account to a new phone. You’ll need the current password
            and authenticator. Keep your old entry until you’ve signed in with
            the new one.
          </p>
          <button
            type="button"
            onClick={() => {
              setMessage("");
              setStep("check");
            }}
          >
            Change authenticator
          </button>
        </>
      )}
      {step === "check" && (
        <form method="post" onSubmit={submit}>
          <p>
            Step 1 of 3 · Verify access. If you just signed in, wait for a new
            code.
          </p>
          <label>
            Current password
            <input
              type="password"
              autoComplete="current-password"
              name="password"
              required
              maxLength={128}
            />
          </label>
          <Code label="Current authenticator code" />
          <button disabled={busy}>Verify current access</button>
        </form>
      )}
      {step === "handoff" && (
        <>
          <p>
            Step 2 of 3 · Let the account owner finish privately on this device
            within five minutes. Stop screen sharing. Only the owner should see
            the new key, recovery codes and password.
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() => setStep("setup")}
          >
            Show new setup
          </button>
        </>
      )}
      {step === "setup" && setup && (
        <form method="post" onSubmit={submit}>
          <p>
            Step 3 of 3 · Scan with your new authenticator. The existing sign-in
            stays active until you confirm.
          </p>
          <QRCodeSVG
            value={setup.uri}
            size={240}
            marginSize={4}
            level="M"
            title="New Cleanbury authenticator setup"
          />
          <details>
            <summary>Enter the setup key manually</summary>
            <code>{new URL(setup.uri).searchParams.get("secret")}</code>
          </details>
          <strong>Save these one-time recovery codes privately</strong>
          <ul>
            {setup.codes.map((code, i) => (
              <li key={i}>
                <code>{code}</code>
              </li>
            ))}
          </ul>
          <label className="factor-saved">
            <input type="checkbox" name="saved" value="yes" required />I saved
            the new recovery codes.
          </label>
          <label>
            New password (15–128 characters)
            <input
              type="password"
              autoComplete="new-password"
              name="next"
              required
              minLength={15}
              maxLength={128}
            />
          </label>
          <label>
            Repeat new password
            <input
              type="password"
              autoComplete="new-password"
              name="repeat"
              required
              minLength={15}
              maxLength={128}
            />
          </label>
          <Code label="New authenticator code" />
          <p>
            Confirming replaces your password, authenticator and recovery codes.
            All sessions for this account will end. Sign in again with a fresh
            code.
          </p>
          <button disabled={busy}>Confirm and sign out</button>
        </form>
      )}
      {message && <p role="alert">{message}</p>}
      {step === "unknown" ? (
        <a href="/admin/login" target="_blank" rel="noopener noreferrer">
          Check sign-in
        </a>
      ) : (
        step !== "closed" && (
          <button
            className="link"
            type="button"
            disabled={busy}
            onClick={cancel}
          >
            Cancel setup
          </button>
        )
      )}
    </section>
  );
}
