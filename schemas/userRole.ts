import { z } from "zod";

import type {
  CompetitionEligibility,
  EducationLevel,
} from "@/schemas/educationLevel";
import type { ScoringAudience } from "@/schemas/scoringAudience";

export const userRoleSchema = z.enum([
  "SUPER_ADMIN",
  "POSTGRAD_ADMIN",
  "UNDERGRAD_ADMIN",
  "POSTGRAD_SECRETARIAT",
  "UNDERGRAD_SECRETARIAT",
  "POSTGRAD_FINANCE",
  "UNDERGRAD_FINANCE",
  "POSTGRAD_JUDGE_LEADER",
  "UNDERGRAD_JUDGE_LEADER",
  "REVIEWER_LEADER",
  "POSTGRAD_JUDGE",
  "UNDERGRAD_JUDGE",
  "POSTGRAD_PAPER_REVIEWER",
  "UNDERGRAD_PAPER_REVIEWER",
]);

export type UserRole = z.infer<typeof userRoleSchema>;

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  SUPER_ADMIN: "Super Admin",
  POSTGRAD_ADMIN: "Postgraduate Admin",
  UNDERGRAD_ADMIN: "Undergraduate Admin",
  POSTGRAD_SECRETARIAT: "Postgraduate Secretariat",
  UNDERGRAD_SECRETARIAT: "Undergraduate Secretariat",
  POSTGRAD_FINANCE: "Postgraduate Finance",
  UNDERGRAD_FINANCE: "Undergraduate Finance",
  POSTGRAD_JUDGE_LEADER: "Postgraduate Judge Committee",
  UNDERGRAD_JUDGE_LEADER: "Undergraduate Judge Committee",
  REVIEWER_LEADER: "Reviewer Committee",
  POSTGRAD_JUDGE: "Postgraduate Judge",
  UNDERGRAD_JUDGE: "Undergraduate Judge",
  POSTGRAD_PAPER_REVIEWER: "Postgraduate Reviewer",
  UNDERGRAD_PAPER_REVIEWER: "Undergraduate Reviewer",
};

/** Staff who manage competitions, users, and the dashboard. */
export const ADMIN_ROLES: UserRole[] = [
  "SUPER_ADMIN",
  "POSTGRAD_ADMIN",
  "UNDERGRAD_ADMIN",
];

/** Letter pack / secretariat email pages. Super admin sees both tracks. */
export const SECRETARIAT_ROLES: UserRole[] = [
  "SUPER_ADMIN",
  "POSTGRAD_SECRETARIAT",
  "UNDERGRAD_SECRETARIAT",
];

/** Payment review. Super admin sees both tracks. */
export const FINANCE_ROLES: UserRole[] = [
  "SUPER_ADMIN",
  "POSTGRAD_FINANCE",
  "UNDERGRAD_FINANCE",
];

/** Staff who can send the postgraduate letter pack. */
export const POSTGRADUATE_EMAIL_ROLES: UserRole[] = [
  "SUPER_ADMIN",
  "POSTGRAD_ADMIN",
  "POSTGRAD_SECRETARIAT",
  "POSTGRAD_JUDGE_LEADER",
  "REVIEWER_LEADER",
];

/** Staff who can send the undergraduate letter pack. */
export const UNDERGRADUATE_EMAIL_ROLES: UserRole[] = [
  "SUPER_ADMIN",
  "UNDERGRAD_ADMIN",
  "UNDERGRAD_SECRETARIAT",
  "UNDERGRAD_JUDGE_LEADER",
  "REVIEWER_LEADER",
];

/** Judge leaders and super admin. */
export const JUDGE_LEADER_ROLES: UserRole[] = [
  "SUPER_ADMIN",
  "POSTGRAD_JUDGE_LEADER",
  "UNDERGRAD_JUDGE_LEADER",
];

/** Criteria, assignments, marks, and distribution. */
export const SCORING_LEADER_ROLES: UserRole[] = [
  "SUPER_ADMIN",
  "POSTGRAD_JUDGE_LEADER",
  "UNDERGRAD_JUDGE_LEADER",
  "REVIEWER_LEADER",
];

/** Leaders who approve or reject judge / reviewer applications. */
export const APPLICATION_LEADER_ROLES: UserRole[] = [
  "POSTGRAD_JUDGE_LEADER",
  "UNDERGRAD_JUDGE_LEADER",
  "REVIEWER_LEADER",
];

/**
 * Applicant roles a leader may approve. Judge leaders cover judges of their
 * own track; the reviewer leader covers reviewers of both tracks.
 */
export function applicantRolesForLeader(role: UserRole): UserRole[] {
  switch (role) {
    case "POSTGRAD_JUDGE_LEADER":
      return ["POSTGRAD_JUDGE"];
    case "UNDERGRAD_JUDGE_LEADER":
      return ["UNDERGRAD_JUDGE"];
    case "REVIEWER_LEADER":
      return ["POSTGRAD_PAPER_REVIEWER", "UNDERGRAD_PAPER_REVIEWER"];
    default:
      return [];
  }
}

/** Scoring judges. Each one scores every judge rubric for their education track. */
export const SCORING_JUDGE_ROLES: UserRole[] = [
  "POSTGRAD_JUDGE",
  "UNDERGRAD_JUDGE",
];

/** Reviewers. Each one scores every reviewer rubric for their track. */
export const PAPER_REVIEWER_ROLES: UserRole[] = [
  "POSTGRAD_PAPER_REVIEWER",
  "UNDERGRAD_PAPER_REVIEWER",
];

/** Judges and reviewers. Both complete a profile and score assignments. */
export const SCORING_ROLES: UserRole[] = [
  ...SCORING_JUDGE_ROLES,
  ...PAPER_REVIEWER_ROLES,
];

/** Roles in display / default-selection priority order. */
export function sortRoles(roles: readonly UserRole[]): UserRole[] {
  return userRoleSchema.options.filter((role) => roles.includes(role));
}

/** Education track baked into a role. Super admin is unscoped. */
export function educationLevelForRole(role: UserRole): EducationLevel | null {
  if (role.startsWith("POSTGRAD_")) return "POSTGRADUATE";
  if (role.startsWith("UNDERGRAD_")) return "UNDERGRADUATE";
  return null;
}

export function isGlobalRole(role: UserRole): boolean {
  return role === "SUPER_ADMIN";
}

/** Postgraduate judge leader and super admin nominate 5MT live presenters. */
export function canManageLivePresentation(role: UserRole): boolean {
  return role === "SUPER_ADMIN" || role === "POSTGRAD_JUDGE_LEADER";
}

export function isScoringJudgeRole(role: string): role is UserRole {
  return (SCORING_JUDGE_ROLES as readonly string[]).includes(role);
}

export function isPaperReviewerRole(role: string): role is UserRole {
  return (PAPER_REVIEWER_ROLES as readonly string[]).includes(role);
}

export function isScoringRole(role: string): role is UserRole {
  return isScoringJudgeRole(role) || isPaperReviewerRole(role);
}

/** Audiences this leader may manage. Super admin keeps both. */
export function leaderAudiences(role: UserRole): ScoringAudience[] {
  if (role === "SUPER_ADMIN") return ["JUDGE", "PAPER_REVIEWER"];
  if (role === "REVIEWER_LEADER") return ["PAPER_REVIEWER"];
  if (role.endsWith("_JUDGE_LEADER")) return ["JUDGE"];
  return [];
}

export function judgeRoleForEducation(level: EducationLevel): UserRole {
  return level === "POSTGRADUATE" ? "POSTGRAD_JUDGE" : "UNDERGRAD_JUDGE";
}

export function reviewerRoleForEducation(level: EducationLevel): UserRole {
  return level === "POSTGRADUATE"
    ? "POSTGRAD_PAPER_REVIEWER"
    : "UNDERGRAD_PAPER_REVIEWER";
}

/** Scoring roles for one audience. A null level includes both tracks. */
export function scoringRolesForAudience(
  level: EducationLevel | null,
  audience: ScoringAudience
): UserRole[] {
  if (audience === "PAPER_REVIEWER") {
    return level ? [reviewerRoleForEducation(level)] : [...PAPER_REVIEWER_ROLES];
  }
  return level ? [judgeRoleForEducation(level)] : [...SCORING_JUDGE_ROLES];
}

/** Roles the active user is allowed to grant. */
export function rolesGrantableBy(actor: UserRole): UserRole[] {
  switch (actor) {
    case "SUPER_ADMIN":
      return [...userRoleSchema.options];
    case "POSTGRAD_ADMIN":
      return [
        "POSTGRAD_ADMIN",
        "POSTGRAD_SECRETARIAT",
        "POSTGRAD_FINANCE",
        "POSTGRAD_JUDGE_LEADER",
        "REVIEWER_LEADER",
        "POSTGRAD_JUDGE",
        "POSTGRAD_PAPER_REVIEWER",
      ];
    case "UNDERGRAD_ADMIN":
      return [
        "UNDERGRAD_ADMIN",
        "UNDERGRAD_SECRETARIAT",
        "UNDERGRAD_FINANCE",
        "UNDERGRAD_JUDGE_LEADER",
        "REVIEWER_LEADER",
        "UNDERGRAD_JUDGE",
        "UNDERGRAD_PAPER_REVIEWER",
      ];
    default:
      return [];
  }
}

/**
 * Track admins only see users whose every role sits in their education track.
 * Reviewer leader has no track, and both admins can grant it, so a user who
 * holds only that role stays visible to both. Super admin sees everyone.
 */
export function userBelongsToActorTrack(
  actor: UserRole,
  roles: readonly { role: UserRole }[]
): boolean {
  if (educationLevelForRole(actor) === null) return true;
  if (roles.length === 0) return false;
  const allowed = new Set(rolesGrantableBy(actor));
  return roles.every((grant) => allowed.has(grant.role));
}

/**
 * Level stored on a scoring profile. Both tracks only when the invite includes
 * scoring roles from both education tracks. Judges and reviewers count.
 */
export function educationEligibilityForJudgeRoles(
  roles: readonly UserRole[]
): CompetitionEligibility | null {
  const postgrad = roles.some(
    (role) => role === "POSTGRAD_JUDGE" || role === "POSTGRAD_PAPER_REVIEWER"
  );
  const undergrad = roles.some(
    (role) => role === "UNDERGRAD_JUDGE" || role === "UNDERGRAD_PAPER_REVIEWER"
  );
  if (postgrad && undergrad) return "BOTH";
  if (postgrad) return "POSTGRADUATE";
  if (undergrad) return "UNDERGRADUATE";
  return null;
}
