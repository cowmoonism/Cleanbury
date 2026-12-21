"use client";
import { useEffect, useRef } from "react";

// Use a content-free invalidation signal. Each tab reauthorizes its own read.
const channel = "cleanbury-calendar";
let sender = "";
function tab() {
  return (sender ||= crypto.randomUUID());
}
function connect() {
  try {
    return new BroadcastChannel(channel);
  } catch {
    return null;
  }
}
export function bookingChanged() {
  const bus = connect();
  bus?.postMessage({ action: "refresh", sender: tab() });
  bus?.close();
}
export function useBookingRefresh(ready: boolean, refresh: () => void) {
  const pending = useRef(false);
  useEffect(() => {
    const bus = connect();
    function flush() {
      if (
        ready &&
        pending.current &&
        document.visibilityState === "visible" &&
        !document.querySelector("dialog[open]")
      ) {
        pending.current = false;
        refresh();
      }
    }
    if (bus)
      bus.onmessage = (e) => {
        if (
          e.data === "refresh" ||
          (e.data?.action === "refresh" && e.data.sender !== tab())
        ) {
          pending.current = true;
          flush();
        }
      };
    flush();
    function reconnect() {
      pending.current = true;
      flush();
    }
    window.addEventListener("online", reconnect);
    document.addEventListener("visibilitychange", flush);
    return () => {
      bus?.close();
      window.removeEventListener("online", reconnect);
      document.removeEventListener("visibilitychange", flush);
    };
  }, [ready, refresh]);
}
