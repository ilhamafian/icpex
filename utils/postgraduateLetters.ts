import "server-only";

import { ObjectId, type Filter } from "mongodb";

import {
  competitionEmailCopy,
  sendPostgradAppreciationCertificateEmail,
  sendPostgradJudgeHonorariumEmail,
  sendPostgradJudgeWelcomeEmail,
  sendPostgradJudgingArrangementsEmail,
  sendPostgradOrganisingCommitteeCertificateEmail,
  sendPostgradParticipantCertificateEmail,
  sendPostgradPrizePaymentEmail,
  sendPostgradReviewingGuidelinesEmail,
  type CompetitionEmailCopy,
} from "@/lib/email";
import { CategoryModel } from "@/models/Category";
import { JudgeAssignmentModel } from "@/models/JudgeAssignment";
import { RegistrationModel } from "@/models/Registration";
import { SubmissionModel } from "@/models/Submission";
import { UserModel } from "@/models/User";
import { toIdString } from "@/schemas/objectId";
import type { Registration } from "@/schemas/registrationSchema";
import type { Submission } from "@/schemas/submissionSchema";
import { scoringAudienceOf } from "@/schemas/scoringAudience";
import type { PostgraduateLetter, PostgraduateLetterSend } from "@/schemas/postgraduateLetter";
import type { User } from "@/schemas/userSchema";
import { getCurrentCompetition } from "@/utils/currentCompetition";
import { usersWithRolesFilter } from "@/utils/roleGrants";

export type PostgraduateLetterRecipient = {
  id: string;
  name: string;
  email: string;
  title: string;
  supervisors: { name: string; email: string }[];
  assignments: { registrationNumber: string; title: string; levelSlot: string }[];
  paperCount: number;
};

const JUDGE_ROLES = ["POSTGRAD_JUDGE", "POSTGRAD_JUDGE_LEADER"] as const;
const REVIEWER_ROLES = ["POSTGRAD_PAPER_REVIEWER"] as const;

function competitionQuery(competitionId: string) {
  const ids: Array<string | ObjectId> = [competitionId];
  if (ObjectId.isValid(competitionId)) ids.push(new ObjectId(competitionId));
  return { $or: ids.map((id) => ({ competition_id: id })) };
}

async function currentCopy() {
  const competition = await getCurrentCompetition();
  if (!competition) {
    throw new Error("Publish a competition before sending these emails.");
  }
  return {
    competitionId: toIdString(competition._id),
    copy: competitionEmailCopy(competition),
  };
}

async function usersFor(
  competitionId: string,
  roles: readonly ("POSTGRAD_JUDGE" | "POSTGRAD_JUDGE_LEADER" | "POSTGRAD_PAPER_REVIEWER")[],
  statuses: User["status"][]
) {
  return new UserModel().find({
    ...usersWithRolesFilter([...roles], competitionId),
    status: { $in: statuses },
  } as Filter<User>);
}

function person(user: { _id?: unknown; name?: string; email: string }): PostgraduateLetterRecipient {
  const name = user.name?.trim() || user.email;
  return {
    id: toIdString(user._id as string),
    name,
    email: user.email.trim().toLowerCase(),
    title: "",
    supervisors: [],
    assignments: [],
    paperCount: 0,
  };
}

async function postgraduateRegistrations(competitionId: string) {
  const registrations = await new RegistrationModel().find(
    competitionQuery(competitionId) as Filter<Registration>
  );
  return registrations.filter(
    (registration) => registration.participant.education_level === "POSTGRADUATE"
  );
}

async function categoryNames() {
  const categories = await new CategoryModel().find({});
  return new Map(
    categories.map((category) => [toIdString(category._id), category.name.trim()])
  );
}

function levelSlot(categoryName: string, order?: number) {
  const name = categoryName || "Postgraduate";
  return order ? `${name}, slot ${order}` : name;
}

async function assignmentLists(
  competitionId: string,
  audience: "JUDGE" | "PAPER_REVIEWER"
) {
  const [registrations, assignments, names] = await Promise.all([
    postgraduateRegistrations(competitionId),
    new JudgeAssignmentModel().find({}),
    categoryNames(),
  ]);
  const byNumber = new Map(
    registrations.map((registration) => [registration.registration_number, registration])
  );
  const grouped = new Map<string, PostgraduateLetterRecipient["assignments"]>();
  for (const assignment of assignments) {
    if (assignment.status === "REJECTED") continue;
    if (scoringAudienceOf(assignment.audience) !== audience) continue;
    const registration = byNumber.get(assignment.registration_number);
    if (!registration) continue;
    const judgeId = toIdString(assignment.judge_id);
    const list = grouped.get(judgeId) ?? [];
    list.push({
      registrationNumber: registration.registration_number,
      title: registration.project.title,
      levelSlot: levelSlot(
        names.get(toIdString(registration.category_id)) ?? "",
        registration.live_presentation_order
      ),
    });
    grouped.set(judgeId, list);
  }
  return grouped;
}

async function paidParticipants(competitionId: string) {
  const [registrations, submissions] = await Promise.all([
    postgraduateRegistrations(competitionId),
    new SubmissionModel().find(competitionQuery(competitionId) as Filter<Submission>),
  ]);
  const paid = new Set(
    submissions
      .filter((submission) => submission.paid_at)
      .map((submission) => toIdString(submission._id))
  );
  return registrations.filter((registration) => {
    if (registration.fee === 0) return true;
    const submissionId = registration.submission_id
      ? toIdString(registration.submission_id)
      : "";
    return Boolean(submissionId && paid.has(submissionId));
  });
}

export async function loadPostgraduateLetterPreview(letter: PostgraduateLetter) {
  const { competitionId, copy } = await currentCopy();
  const recipients = await loadRecipients(letter, competitionId);
  return { competitionName: copy.name, recipients };
}

async function loadRecipients(
  letter: PostgraduateLetter,
  competitionId: string
): Promise<PostgraduateLetterRecipient[]> {
  if (letter === "committee") return [];

  if (letter === "welcome" || letter === "honorarium" || letter === "judge-certificate") {
    const users = await usersFor(competitionId, JUDGE_ROLES, ["ACTIVE"]);
    return users.map(person).filter((row) => row.email);
  }

  if (letter === "reviewer-certificate") {
    const users = await usersFor(competitionId, REVIEWER_ROLES, ["ACTIVE"]);
    return users.map(person).filter((row) => row.email);
  }

  if (letter === "arrangements" || letter === "review-guidelines") {
    const audience = letter === "arrangements" ? "JUDGE" : "PAPER_REVIEWER";
    const roles = letter === "arrangements" ? JUDGE_ROLES : REVIEWER_ROLES;
    const [users, grouped] = await Promise.all([
      usersFor(competitionId, roles, ["ACTIVE", "INVITED"]),
      assignmentLists(competitionId, audience),
    ]);
    return users.flatMap((user) => {
      const row = person(user);
      const assignments = grouped.get(row.id) ?? [];
      if (assignments.length === 0 || !row.email) return [];
      return [
        {
          ...row,
          assignments,
          paperCount: assignments.length,
        },
      ];
    });
  }

  const registrations = await paidParticipants(competitionId);
  return registrations.map((registration) => ({
    id: toIdString(registration._id),
    name: registration.participant.name,
    email: registration.participant.email.trim().toLowerCase(),
    title: registration.project.title,
    supervisors: registration.supervisors.map((supervisor) => ({
      name: supervisor.name,
      email: supervisor.email.trim().toLowerCase(),
    })),
    assignments: [],
    paperCount: 0,
  }));
}

function requireKnown(
  ids: string[],
  recipients: PostgraduateLetterRecipient[]
) {
  const byId = new Map(recipients.map((row) => [row.id, row]));
  const chosen: PostgraduateLetterRecipient[] = [];
  for (const id of ids) {
    const row = byId.get(id);
    if (!row) {
      throw new Error("One of the selected recipients is no longer available.");
    }
    chosen.push(row);
  }
  return chosen;
}

async function deliver(jobs: Array<() => Promise<void>>) {
  const results = await Promise.allSettled(jobs.map((job) => job()));
  const failed = results.filter((result) => result.status === "rejected").length;
  return { sent: jobs.length - failed, failed, total: jobs.length };
}

export async function sendPostgraduateLetter(
  input: PostgraduateLetterSend,
  rubric?: { filename: string; content: Buffer; contentType?: string }
) {
  const { competitionId, copy } = await currentCopy();
  const recipients = await loadRecipients(input.letter, competitionId);
  const jobs = jobsFor(input, recipients, copy, rubric);
  if (jobs.length === 0) {
    throw new Error("Choose at least one recipient.");
  }
  return deliver(jobs);
}

function jobsFor(
  input: PostgraduateLetterSend,
  recipients: PostgraduateLetterRecipient[],
  copy: CompetitionEmailCopy,
  rubric?: { filename: string; content: Buffer; contentType?: string }
): Array<() => Promise<void>> {
  if (input.letter === "welcome") {
    return requireKnown(input.recipientIds, recipients).map((row) => () =>
      sendPostgradJudgeWelcomeEmail({
        to: row.email,
        copy,
        whatsAppUrl: input.whatsAppUrl,
        headJudgeName: input.headJudgeName,
      })
    );
  }

  if (input.letter === "arrangements") {
    return requireKnown(input.recipientIds, recipients).map((row) => () =>
      sendPostgradJudgingArrangementsEmail({
        to: row.email,
        judgeName: row.name,
        copy,
        trackName: copy.postgraduateStreamName,
        sessionDate: input.sessionDate,
        sessionTime: input.sessionTime,
        meetingUrl: input.meetingUrl,
        evaluationFormUrl: input.evaluationFormUrl,
        assignments: row.assignments,
        rubric,
      })
    );
  }

  if (input.letter === "honorarium") {
    if (input.formUrl && !/^https?:\/\//i.test(input.formUrl)) {
      throw new Error("Enter a valid payment-details link.");
    }
    return requireKnown(input.recipientIds, recipients).map((row) => () =>
      sendPostgradJudgeHonorariumEmail({
        to: row.email,
        judgeName: row.name,
        copy,
        amount: input.amount,
        status: input.status,
        reference: input.reference,
        formUrl: input.formUrl || undefined,
        formDue: input.formDue || undefined,
      })
    );
  }

  if (input.letter === "judge-certificate" || input.letter === "reviewer-certificate") {
    const chosen = requireKnown(
      input.rows.map((row) => row.id),
      recipients
    );
    const byId = new Map(chosen.map((row) => [row.id, row]));
    return input.rows.map((row) => {
      const personRow = byId.get(row.id)!;
      return () =>
        sendPostgradAppreciationCertificateEmail({
          to: personRow.email,
          name: personRow.name,
          copy,
          certificateUrl: row.certificateUrl,
          correctionBy: input.correctionBy,
          kind: input.letter === "judge-certificate" ? "judge" : "reviewer",
        });
    });
  }

  if (input.letter === "review-guidelines") {
    return requireKnown(input.recipientIds, recipients).map((row) => () =>
      sendPostgradReviewingGuidelinesEmail({
        to: row.email,
        reviewerName: row.name,
        copy,
        paperCount: row.paperCount,
        reviewFormUrl: input.reviewFormUrl,
        deadline: input.deadline,
      })
    );
  }

  if (input.letter === "participant-certificate") {
    const chosen = requireKnown(
      input.rows.map((row) => row.id),
      recipients
    );
    const byId = new Map(chosen.map((row) => [row.id, row]));
    return input.rows.flatMap((row) => {
      const registration = byId.get(row.id)!;
      const jobs: Array<() => Promise<void>> = [
        () =>
          sendPostgradParticipantCertificateEmail({
            to: registration.email,
            name: registration.name,
            copy,
            researchTitle: registration.title,
            certificate: row.medal,
            specialAward: row.specialAward,
            certificateUrl: row.certificateUrl,
            correctionBy: input.correctionBy,
          }),
      ];
      for (const supervisor of registration.supervisors) {
        if (!supervisor.email) continue;
        jobs.push(() =>
          sendPostgradParticipantCertificateEmail({
            to: supervisor.email,
            name: supervisor.name,
            copy,
            researchTitle: registration.title,
            certificate: "Supervisor",
            specialAward: row.specialAward || "None",
            certificateUrl: row.certificateUrl,
            correctionBy: input.correctionBy,
          })
        );
      }
      return jobs;
    });
  }

  if (input.letter === "prize") {
    const chosen = requireKnown(
      input.rows.map((row) => row.id),
      recipients
    );
    const byId = new Map(chosen.map((row) => [row.id, row]));
    return input.rows.map((row) => {
      const registration = byId.get(row.id)!;
      return () =>
        sendPostgradPrizePaymentEmail({
          to: registration.email,
          winnerName: registration.name,
          copy,
          researchTitle: registration.title,
          awardName: row.awardName,
          prize: row.prize,
          formUrl: input.formUrl,
          formDue: input.formDue,
        });
    });
  }

  return input.rows.map((row) => () =>
    sendPostgradOrganisingCommitteeCertificateEmail({
      to: row.email.trim().toLowerCase(),
      name: row.name,
      copy,
      role: row.role,
      certificateUrl: row.certificateUrl,
      correctionBy: input.correctionBy,
    })
  );
}
