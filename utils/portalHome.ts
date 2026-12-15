import type { UserRole } from "@/schemas/userRole";

/** Post-login / role home path for each staff role. */
export function getHomePathForRole(role: UserRole): string {
  if (role.endsWith("_ADMIN")) return "/portal/dashboard";
  if (role.endsWith("_FINANCE")) return "/portal/registrations";
  if (role === "POSTGRAD_SECRETARIAT") return "/portal/postgraduate-emails";
  if (role === "UNDERGRAD_SECRETARIAT") return "/portal/undergraduate-emails";
  if (role.endsWith("_JUDGE_LEADER") || role === "REVIEWER_LEADER") {
    return "/portal/judging-criteria";
  }
  if (role.endsWith("_JUDGE") || role.endsWith("_PAPER_REVIEWER")) {
    return "/portal/my-assignments";
  }
  return "/portal/login";
}
