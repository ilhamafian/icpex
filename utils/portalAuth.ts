import { getSession, type SessionPayload } from "@/lib/session";
import {
  ADMIN_ROLES,
  APPLICATION_LEADER_ROLES,
  FINANCE_ROLES,
  JUDGE_LEADER_ROLES,
  SCORING_JUDGE_ROLES,
  SCORING_LEADER_ROLES,
  SCORING_ROLES,
  SECRETARIAT_ROLES,
  type UserRole,
} from "@/schemas/userRole";

/** Participant invitation and closing-ceremony bulk emails. */
export const CEREMONY_EMAIL_ROLES: UserRole[] = [
  ...new Set([...ADMIN_ROLES, ...SECRETARIAT_ROLES]),
];

/** Dashboard judge counts. Reviewers are a separate pool. */
export const JUDGE_ROLES: UserRole[] = [...SCORING_JUDGE_ROLES];

export async function requireSession(
  allowedRoles?: UserRole[]
): Promise<SessionPayload | null> {
  const session = await getSession();
  if (!session) return null;
  if (allowedRoles && !allowedRoles.includes(session.role)) {
    return null;
  }
  return session;
}

/** Super admin only — competitions, categories, and banners. */
export async function requireSuperAdminSession(): Promise<SessionPayload | null> {
  return requireSession(["SUPER_ADMIN"]);
}

/** Super admin or a track admin. */
export async function requireAdminSession(): Promise<SessionPayload | null> {
  return requireSession(ADMIN_ROLES);
}

/** Admins and the judge / reviewer leaders — judge and reviewer applications. */
export async function requireApplicationReviewSession(): Promise<SessionPayload | null> {
  return requireSession([...ADMIN_ROLES, ...APPLICATION_LEADER_ROLES]);
}

/** Scoring judge or reviewer for the active education track. */
export async function requireJudgeSession(): Promise<SessionPayload | null> {
  return requireSession(SCORING_ROLES);
}

/** Judge leader or super admin — live presentation. */
export async function requireJudgeLeaderSession(): Promise<SessionPayload | null> {
  return requireSession(JUDGE_LEADER_ROLES);
}

/** Judge leader, reviewer leader, or super admin — criteria and assignments. */
export async function requireScoringLeaderSession(): Promise<SessionPayload | null> {
  return requireSession(SCORING_LEADER_ROLES);
}

/** Finance or super admin — payment and registration review. */
export async function requireSecretarySession(): Promise<SessionPayload | null> {
  return requireSession(FINANCE_ROLES);
}

/** Admin or secretariat — campus invitation and closing ceremony. */
export async function requireCeremonyEmailSession(): Promise<SessionPayload | null> {
  return requireSession(CEREMONY_EMAIL_ROLES);
}
