import { randomUUID } from "node:crypto";
import { writeSchedule } from "../src/server/crm/schedule.ts";
import { mutate } from "../src/server/crm/mutations.ts";
import { add, today, weekday } from "../src/crm/time.ts";
import type { Data } from "../src/crm/shared.ts";
import type { Tx } from "../src/server/staff/runtime.ts";
export async function seed(tx: Tx) {
  const actor = "dispatch-demo";
  if (await tx.activity.count({ where: { actor } })) return false;
  const day = today();
  const dispatch = (action: string, data: Data) =>
    writeSchedule(tx, actor, "MANAGER", action, data, randomUUID());
  const crew: string[] = [];
  for (const [i, name] of ["River", "Taylor", "Casey"].entries()) {
    const id = await dispatch("profile", {
      name: name + " · Demo",
      active: "yes",
      regions: ["CT / MA", "MA / RI", "CT / RI"][i],
      skills: ["Air ducts", "Dryer vents", "Chimneys"][i],
      notes: "Synthetic technician. Example availability only.",
    });
    crew.push(id);
    let version = 1;
    const hours = (data: Data) =>
      dispatch("hours", { id, version: String(version++), ...data });
    const shift = {
      start: ["09:00", "10:00", "09:30"][i],
      end: ["17:00", "18:00", "16:00"][i],
    };
    for (let n = 1; n <= 6; n++)
      await hours({
        ...shift,
        kind: "WEEKLY",
        weekday: String(n),
        day: add(day, -7),
      });
    for (const d of [day, add(day, 1)])
      if (!weekday(d)) await hours({ ...shift, kind: "EXTRA", day: d });
    if (!i) await hours({ day, kind: "BLOCK", start: "12:00", end: "13:00" });
  }
  const jobs: string[] = [];
  for (let i = 0; i < 9; i++) {
    const contact = {
      firstName: "Demo",
      lastName: "Site " + (i + 1),
      email: "dispatch-" + i + "@example.invalid",
    };
    const address = {
      street: 100 + i + " Sample Lane",
      city: ["Glastonbury", "Springfield", "Providence", "Boston"][i % 4],
      state: ["CT", "MA", "RI", "MA"][i % 4],
      zip: ["06033", "01103", "02903", "02108"][i % 4],
    };
    const lead = (action: string, b: Data) =>
      mutate(tx, actor, "MANAGER", "leads", action, b, randomUUID());
    const id = await lead("create", {
      ...contact,
      ...address,
      requestedCode: ["duct", "dryer", "chimney", "fresh-home"][i % 4],
      requestKey: randomUUID(),
    });
    for (const status of ["CONTACTED", "QUALIFIED"])
      await lead("status", { id, status });
    await lead("convert", {
      id,
      ...contact,
      ...address,
      confirmed: "yes",
      makeJob: "yes",
    });
    jobs.push(
      (
        await tx.job.findUniqueOrThrow({
          where: { leadId: id },
          select: { id: true },
        })
      ).id,
    );
  }
  for (const [i, time] of [
    "09:30",
    "10:30",
    "11:00",
    "14:00",
    "13:30",
    "14:30",
    "11:00",
  ].entries()) {
    const plan = {
      day: i === 6 ? add(day, 1) : day,
      time,
      before: "10",
      after: "15",
      duration: "60",
      team: i === 3 ? "" : crew[i % 3],
      notes: "Synthetic demo visit. Example duration.",
      instructions: "Demo only. Use the side entrance.",
    };
    const id = await dispatch("book", {
      requestKey: randomUUID(),
      jobId: jobs[i],
      ...plan,
    });
    let version = 1;
    const status = (s: string) =>
      dispatch("transition", {
        id,
        status: s,
        version: String(version++),
        reason: "Synthetic example",
      });
    if (i === 4)
      await dispatch("move", {
        ...plan,
        id,
        version: String(version++),
        time: "14:00",
        reason: "Demo time change",
      });
    if ([0, 1, 4].includes(i)) await status("CONFIRMED");
    if (i === 1)
      for (const s of ["ARRIVED", "IN_PROGRESS", "COMPLETED"]) await status(s);
    if (i === 5) await status("CANCELLED");
  }
  return true;
}
