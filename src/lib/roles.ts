import type { Role } from "./types";

export const ROLE_LABEL: Record<Role, string> = {
  student: "Student",
  station_admin: "Station admin",
  super_admin: "Super admin",
};

/** Station staff: run pickups, inventory, listing review. */
export function isStaff(role: Role | null | undefined): boolean {
  return role === "station_admin" || role === "super_admin";
}

/** Platform owners: users, roles, locations, settings, reports. */
export function isSuperAdmin(role: Role | null | undefined): boolean {
  return role === "super_admin";
}
