/**
 * Mock signed-in user and workshop for the frontend-only build.
 * TODO: new backend — replace with the real session (old backend: desk.me from GET /desk).
 */
import type { Role } from "@/api";

export const MOCK_USER = {
  name: "Rajesh Mehta",
  initials: "RM",
  /** Job title shown under the name */
  title: "Workshop Admin",
  /** Permission role (drives what the menus show) */
  role: "Admin" as Role,
};

export const WORKSHOP_LABEL = "Mumbai Workshop • Unit 2";

/** "Now" for the mock data set (IST). Real data will use the server time. */
export const MOCK_NOW = "2026-12-18T15:35";
