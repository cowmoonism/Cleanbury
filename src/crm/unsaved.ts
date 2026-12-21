"use client";
import { useEffect, useRef, useCallback } from "react";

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
