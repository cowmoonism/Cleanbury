"use client";
import { useEffect, useRef, useCallback, useState } from "react";

// Keep the editable page in memory. Check the server separately without
// replaying a request or replacing the version associated with unsaved input.
export function useConnectionNotice() {
  const [notice, setNotice] = useState("");
  useEffect(() => {
    const offline = () =>
      setNotice(
        "You’re offline. Keep this page open to preserve your entries.",
      );
    const online = () =>
      setNotice(
        "Back online. Check the saved record before retrying any changes.",
      );
    if (!navigator.onLine) offline();
    window.addEventListener("offline", offline);
    window.addEventListener("online", online);
    return () => {
      window.removeEventListener("offline", offline);
      window.removeEventListener("online", online);
    };
  }, []);
  return notice;
}

// Avoid persisting sensitive input in the browser. Native prompts require user interaction.
export function useUnsaved(dirty: boolean) {
  const active = useRef(false);
  useEffect(() => {
    active.current = dirty;
    if (!dirty) return;
    function warn(event: BeforeUnloadEvent) {
      if (!active.current) return;
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  return useCallback(() => {
    active.current = false;
  }, []);
}
