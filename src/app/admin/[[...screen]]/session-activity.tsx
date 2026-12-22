"use client";
import { useEffect, useState } from "react";

// Long edits may make no CRM requests. Never poll or renew from a timer.
export function SessionActivity() {
  const [expired, setExpired] = useState(false);
  useEffect(() => {
    let next = performance.now() + 120000;
    let pending = false;
    async function interact(event: Event) {
      if (
        !event.isTrusted ||
        document.visibilityState !== "visible" ||
        !document.hasFocus() ||
        pending ||
        performance.now() < next
      )
        return;
      pending = true;
      next = performance.now() + 120000;
      try {
        const response = await fetch("/api/staff/activity", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: "{}",
        });
        if (response.status === 401) setExpired(true);
        if (response.ok) setExpired(false);
      } catch {
        // A transport failure does not establish that the session ended.
      } finally {
        pending = false;
      }
    }
    const events = ["keydown", "pointerdown", "input", "wheel"];
    for (const name of events)
      document.addEventListener(name, interact, {
        capture: true,
        passive: true,
      });
    return () => {
      for (const name of events)
        document.removeEventListener(name, interact, true);
    };
  }, []);
  return expired ? (
    <p role="alert">
      Your session has ended.{" "}
      <a href="/admin/login" target="_blank" rel="noopener noreferrer">
        Sign in again in a new tab
      </a>{" "}
      before saving. Check the record before retrying.
    </p>
  ) : null;
}
