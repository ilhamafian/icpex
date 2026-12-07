import { z } from "zod";

import type { UserRole } from "@/schemas/userRole";

export const postgraduateLetterSchema = z.enum([
  "welcome",
  "arrangements",
  "honorarium",
  "judge-certificate",
  "review-guidelines",
  "reviewer-certificate",
  "participant-certificate",
  "prize",
  "committee",
]);

export type PostgraduateLetter = z.infer<typeof postgraduateLetterSchema>;

export const POSTGRADUATE_LETTER_LABELS: Record<PostgraduateLetter, string> = {
  welcome: "Welcome to judges",
  arrangements: "Judging arrangements",
  honorarium: "Judge honorarium",
  "judge-certificate": "Judge certificate of appreciation",
  "review-guidelines": "Reviewing guidelines",
  "reviewer-certificate": "Reviewer certificate of appreciation",
  "participant-certificate": "Certificate distribution",
  prize: "Prize payment",
  committee: "Organising committee certificate",
};

const objectId = z.string().regex(/^[a-fA-F0-9]{24}$/);
const httpUrl = z.string().trim().url("Enter a valid link.");

export const postgraduateLetterSendSchema = z.discriminatedUnion("letter", [
  z.object({
    letter: z.literal("welcome"),
    whatsAppUrl: httpUrl,
    headJudgeName: z.string().trim().min(1).max(120),
    recipientIds: z.array(objectId).min(1),
  }),
  z.object({
    letter: z.literal("arrangements"),
    sessionDate: z.string().trim().min(1).max(120),
    sessionTime: z.string().trim().max(80),
    meetingUrl: httpUrl,
    evaluationFormUrl: httpUrl,
    recipientIds: z.array(objectId).min(1),
  }),
  z.object({
    letter: z.literal("honorarium"),
    amount: z.string().trim().min(1).max(40),
    status: z.string().trim().min(1).max(80),
    reference: z.string().trim().min(1).max(80),
    formUrl: z.string().trim().optional(),
    formDue: z.string().trim().max(80).optional(),
    recipientIds: z.array(objectId).min(1),
  }),
  z.object({
    letter: z.literal("judge-certificate"),
    correctionBy: z.string().trim().min(1).max(80),
    rows: z
      .array(
        z.object({
          id: objectId,
          certificateUrl: httpUrl,
        })
      )
      .min(1),
  }),
  z.object({
    letter: z.literal("reviewer-certificate"),
    correctionBy: z.string().trim().min(1).max(80),
    rows: z
      .array(
        z.object({
          id: objectId,
          certificateUrl: httpUrl,
        })
      )
      .min(1),
  }),
  z.object({
    letter: z.literal("review-guidelines"),
    reviewFormUrl: httpUrl,
    deadline: z.string().trim().min(1).max(120),
    recipientIds: z.array(objectId).min(1),
  }),
  z.object({
    letter: z.literal("participant-certificate"),
    correctionBy: z.string().trim().min(1).max(80),
    rows: z
      .array(
        z.object({
          id: objectId,
          certificateUrl: httpUrl,
          medal: z.enum(["Gold", "Silver", "Bronze"]),
          specialAward: z.string().trim().max(120),
        })
      )
      .min(1),
  }),
  z.object({
    letter: z.literal("prize"),
    formUrl: httpUrl,
    formDue: z.string().trim().min(1).max(80),
    rows: z
      .array(
        z.object({
          id: objectId,
          awardName: z.string().trim().min(1).max(120),
          prize: z.string().trim().min(1).max(40),
        })
      )
      .min(1),
  }),
  z.object({
    letter: z.literal("committee"),
    correctionBy: z.string().trim().min(1).max(80),
    rows: z
      .array(
        z.object({
          name: z.string().trim().min(1).max(120),
          email: z.email(),
          role: z.string().trim().min(1).max(120),
          certificateUrl: httpUrl,
        })
      )
      .min(1)
      .max(100),
  }),
]);

export type PostgraduateLetterSend = z.infer<typeof postgraduateLetterSendSchema>;

const JUDGE_LEADER_LETTERS: PostgraduateLetter[] = [
  "welcome",
  "arrangements",
  "judge-certificate",
];

/** Letters a role may compose on one competition's email page. */
export function lettersForTrackRole(
  track: "undergraduate" | "postgraduate",
  role: UserRole
): PostgraduateLetter[] {
  const judgeLeader =
    (track === "undergraduate" && role === "UNDERGRAD_JUDGE_LEADER") ||
    (track === "postgraduate" && role === "POSTGRAD_JUDGE_LEADER");
  if (judgeLeader) return JUDGE_LEADER_LETTERS;

  if (role === "REVIEWER_LEADER") {
    return ["review-guidelines", "reviewer-certificate"];
  }

  if (track === "undergraduate" && role === "UNDERGRAD_SECRETARIAT") {
    return ["honorarium"];
  }

  if (track === "postgraduate") {
    return postgraduateLetterSchema.options.filter(
      (value) => !JUDGE_LEADER_LETTERS.includes(value)
    );
  }

  return [...postgraduateLetterSchema.options];
}
