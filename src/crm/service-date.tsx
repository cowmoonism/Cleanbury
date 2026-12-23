import { useState } from "react";
import type { Sheet } from "./field.ts";
import { local, today } from "./time.ts";

type DateContext = {
  start: string;
  workTimes: Sheet["workTimes"];
  day?: string;
  technician?: boolean;
};

export function dateEvidence(form: FormData) {
  return {
    early: String(form.get("early") || ""),
    dateCorrection: String(form.get("dateCorrection") || ""),
    correctionReason: String(form.get("correctionReason") || ""),
  };
}

export function DateExceptions({
  start,
  day,
  workTimes,
  technician,
}: DateContext) {
  if (!day) return null;
  const early = day < start.slice(0, 10) || start > local(new Date());
  const arrival = workTimes?.arrivalRecordedAt;
  const firstStart = workTimes?.startRecordedAt;
  const records = [
    { label: "Arrival", at: arrival && local(new Date(arrival)) },
    { label: "Start Work", at: firstStart && local(new Date(firstStart)) },
  ].filter(({ at }) => at && day < at.slice(0, 10));
  return (
    <>
      {early && (
        <label className="check-work crew" key={"early" + day}>
          <input type="checkbox" required name="early" value="yes" />I was
          authorized to perform this work early and did so on {day}.
        </label>
      )}
      {!!records.length && (
        <div key={"correction" + day}>
          <p role="alert">
            The service date is earlier than{" "}
            {records
              .map(({ label, at }) => label + " recorded at " + at + " ET")
              .join(" and ")}
            . Check the Eastern date.
          </p>
          {technician ? (
            <p>
              Contact the office if a time was logged in error. Keep your
              original evidence.
            </p>
          ) : (
            <>
              <label className="check-work crew">
                <input
                  type="checkbox"
                  required
                  name="dateCorrection"
                  value="yes"
                />
                I confirm the later time was recorded in error. The work was
                completed on {day}.
              </label>
              <label>
                Reason for time correction
                <input required name="correctionReason" maxLength={500} />
              </label>
              <p>
                Original times stay in history. The actual start and finish will
                be marked unknown.
              </p>
            </>
          )}
        </div>
      )}
    </>
  );
}

export function ReportDate({ start, day, workTimes }: DateContext) {
  const [value, setValue] = useState(day || "");
  return (
    <>
      <label>
        Actual service date (Eastern time)
        <input
          name="serviceDate"
          type="date"
          required
          max={today()}
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
      </label>
      <DateExceptions day={value} start={start} workTimes={workTimes} />
    </>
  );
}
