"use client";
import { useEffect, useState } from "react";
import type { Openings } from "../server/crm/availability.ts";
import type { Data } from "./shared.ts";
import { api } from "./order-api.ts";
import { clock, minute, today, validDay } from "./time.ts";

// Lead qualification can still finish unscheduled. Suggestions never commit a date.
export function LeadAvailability({
  b,
  own,
  change,
}: {
  b: Data;
  own: boolean;
  change: (k: string, v: string) => void;
}) {
  const [options, set] = useState<Openings>(),
    [error, fail] = useState("");
  const { day, time, team, duration, before, after } = b;
  useEffect(() => {
    let live = true;
    set(undefined);
    fail("");
    if (!team || !duration || (day && (!validDay(day) || day < today())))
      return;
    const timer = setTimeout(
      () =>
        void api<Openings>(
          "suggest",
          {
            team,
            duration,
            before,
            after,
            day: day || today(),
            time: time || "",
          },
          "dispatch",
        )
          .then((r) => {
            if (live) set(r);
          })
          .catch((e) => {
            if (live) fail(e.message);
          }),
      300,
    );
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [team, duration, before, after, day, time]);
  const end = minute(time) + Number(duration);
  return (
    <div aria-live="polite">
      {error && <p>{error}</p>}
      {time && duration && end < 1440 && <p>Ends {clock(end)} ET</p>}
      {options && (
        <>
          {day && options.off && (
            <p className="caution">
              {own
                ? "Owner-Operator is off duty on this date."
                : "Technician is off duty on this date."}
            </p>
          )}
          {day && time && (options.overlap || options.blocked) && (
            <p className="caution">
              This time overlaps another visit, travel buffer or break.
            </p>
          )}
          {day &&
            time &&
            options.outside &&
            !options.overlap &&
            !options.blocked && (
              <>
                {!options.off && (
                  <p className="caution">
                    Outside working hours, including buffers.
                  </p>
                )}
                {own && (
                  <>
                    <label className="tick">
                      <input
                        type="checkbox"
                        checked={b.outside === "yes"}
                        onChange={(e) =>
                          change("outside", e.target.checked ? "yes" : "")
                        }
                      />
                      I confirm one visit outside my own working hours.
                    </label>
                    {b.outside === "yes" && (
                      <label>
                        Reason for working outside your shift
                        <input
                          name="outsideReason"
                          required
                          maxLength={240}
                          value={b.outsideReason || ""}
                          onChange={(e) =>
                            change("outsideReason", e.target.value)
                          }
                        />
                      </label>
                    )}
                  </>
                )}
              </>
            )}
          <p>
            {options.suggestions.length
              ? "Next openings · Eastern time"
              : "No opening in the next 31 days."}
          </p>
          {options.suggestions.map((s) => (
            <button
              type="button"
              key={s.day + s.time}
              onClick={() => {
                change("day", s.day);
                change("time", s.time);
              }}
            >
              {s.day} · {s.time} – {s.end}
            </button>
          ))}
        </>
      )}
    </div>
  );
}
