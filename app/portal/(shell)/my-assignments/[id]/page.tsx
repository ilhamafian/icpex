import { notFound, redirect } from "next/navigation";

import {
  AssessmentWorkspace,
  type AssessmentRegistration,
} from "@/components/AssessmentWorkspace";
import { CategoryModel } from "@/models/Category";
import { CompetitionModel } from "@/models/Competition";
import { JudgeAssignmentModel } from "@/models/JudgeAssignment";
import { JudgeRubricModel } from "@/models/JudgeRubric";
import { RegistrationModel } from "@/models/Registration";
import { toIdString } from "@/schemas/objectId";
import {
  scoringAudienceOf,
  withScoringAudience,
} from "@/schemas/scoringAudience";
import { judgingDueDateIsoForLevel } from "@/utils/competitionDates";
import { registrationCompetitionId } from "@/utils/competitionScope";
import { canScoreAssignments } from "@/utils/judgeTypes";
import { readyRubrics, scoringBlockReason } from "@/utils/rubricScore";
import { requirePortalSection } from "@/utils/requirePortalAccess";
import { resolveJudgeUser } from "@/utils/resolveJudgeUser";
import { serializeJudgeAssignment } from "@/utils/serializeJudgeAssignment";
import { serializeJudgeRubric } from "@/utils/serializeJudgeRubric";
import { canAccessEducationLevel } from "@/utils/trackAccess";

export default async function AssessmentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requirePortalSection("my-assignments");
  const judge = await resolveJudgeUser(session);
  if (!judge) {
    redirect("/portal/login");
  }

  const { id } = await params;
  const assignmentModel = new JudgeAssignmentModel();
  await assignmentModel.acceptPending();
  const assignment = await assignmentModel.findById(id);
  if (
    !assignment ||
    toIdString(assignment.judge_id) !== toIdString(judge._id) ||
    !canScoreAssignments(judge.roles)
  ) {
    notFound();
  }

  const registration = await new RegistrationModel().findOne({
    registration_number: assignment.registration_number,
  });
  if (
    !registration ||
    registrationCompetitionId(registration) !== session.competition_id ||
    !canAccessEducationLevel(
      session.role,
      registration.participant.education_level
    )
  ) {
    notFound();
  }

  const [competition, category, rubricDocs] = await Promise.all([
    new CompetitionModel().findById(toIdString(registration.competition_id)),
    new CategoryModel().findById(toIdString(registration.category_id)),
    new JudgeRubricModel().find(
      withScoringAudience(
        {
          competition_id: registrationCompetitionId(registration),
          education_level: registration.participant.education_level,
        },
        scoringAudienceOf(assignment.audience)
      ) as never,
      { sort: { sort_order: 1, created_at: 1 } }
    ),
  ]);
  const rubrics = rubricDocs.map(serializeJudgeRubric);
  const scoringBlocked = scoringBlockReason(rubrics);

  const assessmentRegistration: AssessmentRegistration = {
    registration_number: registration.registration_number,
    competition: competition?.name ?? "—",
    category: category?.name ?? "—",
    created_at: registration.created_at
      ? new Date(registration.created_at).toISOString()
      : undefined,
    participant: {
      name: registration.participant.name,
      email: registration.participant.email,
      education_level: registration.participant.education_level,
      institution: {
        name: registration.participant.institution.name,
        country: registration.participant.institution.country,
      },
    },
    project: {
      title: registration.project.title,
      abstract: registration.project.abstract,
    },
    team: {
      lead: {
        name: registration.team.lead.name,
        email: registration.team.lead.email,
      },
      members: registration.team.members.map((member) => ({
        name: member.name,
        email: member.email,
      })),
    },
    supervisors: registration.supervisors.map((supervisor) => ({
      name: supervisor.name,
      email: supervisor.email,
    })),
    documents: registration.documents.map((doc) => ({
      type: doc.type,
      requirement_id: doc.requirement_id,
      label: doc.label,
      file_name: doc.file_name,
      file_url: doc.file_url,
    })),
  };

  return (
    <AssessmentWorkspace
      key={toIdString(assignment._id)}
      initialAssignment={serializeJudgeAssignment(assignment)}
      registration={assessmentRegistration}
      rubrics={scoringBlocked ? [] : readyRubrics(rubrics)}
      scoringBlocked={scoringBlocked}
      judgingDueDate={judgingDueDateIsoForLevel(
        competition,
        registration.participant.education_level
      )}
    />
  );
}
