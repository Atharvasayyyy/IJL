/**
 * Mock signed-in user and workshop for the frontend-only build.
 * TODO: new backend — replace with the real session (old backend: desk.me from GET /desk).
 */
import type { Role } from "@/api";

export const MOCK_USER: { name: string; initials: string; title: string; role: Role; id: string } = {
  name: "Rajesh Mehta",
  initials: "RM",
  /** Job title shown under the name */
  title: "Workshop Admin",
  /** Permission role (drives what the menus show) */
  role: "Admin",
  id: "u1",
};

export const WORKSHOP_LABEL = "Mumbai Workshop • Unit 2";

/** "Now" for the mock data set (IST). Real data will use the server time. */
export let MOCK_NOW = "2026-12-18T15:35";

/** Live mode (src/data): the server time from /desk. */
export function setMockNow(at: string) {
  MOCK_NOW = at;
}
