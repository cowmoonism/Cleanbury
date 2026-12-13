import type { StaffRole } from "../../../generated/prisma/client.ts";
export const roles = [
  "OWNER",
  "ADMINISTRATOR",
  "MANAGER",
  "DISPATCHER",
  "TECHNICIAN",
  "ACCOUNTANT",
] as const satisfies readonly StaffRole[];
export function isRole(value: string): value is StaffRole {
  return roles.some((role) => role === value);
}
export function directory(role: StaffRole) {
  return role === "OWNER" || role === "ADMINISTRATOR";
}
export function manages(role: StaffRole, target: StaffRole) {
  return (
    role === "OWNER" ||
    (role === "ADMINISTRATOR" &&
      ["MANAGER", "DISPATCHER", "ACCOUNTANT", "TECHNICIAN"].includes(target))
  );
}
export function pageAllowed(role: StaffRole, path: string) {
  if (!isRole(role)) return false;
  return (
    ["", "settings/security"].includes(path) ||
    (path === "settings/users" && directory(role))
  );
}
