import { z } from "zod";

export const educationLevelSchema = z.enum(["UNDERGRADUATE", "POSTGRADUATE"]);

export type EducationLevel = z.infer<typeof educationLevelSchema>;

/** Which education levels a competition accepts. */
export const competitionEligibilitySchema = z.enum([
  "UNDERGRADUATE",
  "POSTGRADUATE",
  "BOTH",
]);

export type CompetitionEligibility = z.infer<
  typeof competitionEligibilitySchema
>;

/** Competitions created before eligibility existed accept both levels. */
export const DEFAULT_COMPETITION_ELIGIBILITY: CompetitionEligibility = "BOTH";

export const EDUCATION_LEVEL_LABELS: Record<EducationLevel, string> = {
  UNDERGRADUATE: "Undergraduate",
  POSTGRADUATE: "Postgraduate",
};

/** Names visitors see when choosing or reading a competition stream. */
export const COMPETITION_NAMES: Record<EducationLevel, string> = {
  UNDERGRADUATE: "Undergraduate Innovation Project Competition",
  POSTGRADUATE: "Five-Minute Thesis (5MT) Competition",
};

export const COMPETITION_ELIGIBILITY_LABELS: Record<
  CompetitionEligibility,
  string
> = {
  UNDERGRADUATE: "Undergraduate only",
  POSTGRADUATE: "Postgraduate only",
  BOTH: "Undergraduate & postgraduate",
};

const LEGACY_EDUCATION_LEVEL_LABELS: Record<string, string> = {
  DIPLOMA: "Diploma",
  GRADUATE: "Graduate",
  PHD: "PhD",
};

/**
 * Fallback category labels when a competition has not set stream names yet.
 * Prefer competition.undergraduate_stream_name / postgraduate_stream_name.
 */
export function competitionCategoryLabel(level: string): string {
  if (level === "UNDERGRADUATE" || level === "POSTGRADUATE") {
    return COMPETITION_NAMES[level];
  }
  return educationLevelLabel(level);
}

/** Label for a stored education level, including pre-migration values. */
export function educationLevelLabel(level: string): string {
  return (
    EDUCATION_LEVEL_LABELS[level as EducationLevel] ??
    LEGACY_EDUCATION_LEVEL_LABELS[level] ??
    level
  );
}

export function allowedEducationLevels(
  eligibility: CompetitionEligibility | undefined
): EducationLevel[] {
  switch (eligibility ?? DEFAULT_COMPETITION_ELIGIBILITY) {
    case "UNDERGRADUATE":
      return ["UNDERGRADUATE"];
    case "POSTGRADUATE":
      return ["POSTGRADUATE"];
    default:
      return ["UNDERGRADUATE", "POSTGRADUATE"];
  }
}

/** A category is offered only when it belongs to one of the invite's tracks. */
export function categoryMatchesEligibility(
  categoryLevel: EducationLevel | undefined,
  eligibility: CompetitionEligibility | null
): boolean {
  if (!eligibility || !categoryLevel) return false;
  return allowedEducationLevels(eligibility).includes(categoryLevel);
}
