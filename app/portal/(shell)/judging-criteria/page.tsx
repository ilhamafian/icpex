import { JudgingCriteriaManager } from "@/components/JudgingCriteriaManager";
import { JudgeRubricModel } from "@/models/JudgeRubric";
import { scoringAudienceOf } from "@/schemas/scoringAudience";
import { educationLevelForRole, leaderAudiences } from "@/schemas/userRole";
import { requirePortalSection } from "@/utils/requirePortalAccess";
import { serializeJudgeRubric } from "@/utils/serializeJudgeRubric";

export default async function JudgingCriteriaPage() {
  const session = await requirePortalSection("judging-criteria");
  const track = educationLevelForRole(session.role);
  const audiences = leaderAudiences(session.role);

  if (!session.competition_id) {
    const reviewOnly =
      audiences.length === 1 && audiences[0] === "PAPER_REVIEWER";
    return (
      <div className="px-4 lg:px-6">
        <h2 className="text-lg font-semibold">
          {reviewOnly ? "Review Criteria" : "Judging Criteria"}
        </h2>
        <p className="text-sm text-muted-foreground">
          Choose a competition before defining rubrics.
        </p>
      </div>
    );
  }

  let rubrics: ReturnType<typeof serializeJudgeRubric>[] = [];
  try {
    const found = await new JudgeRubricModel().find(
      track
        ? {
            competition_id: session.competition_id,
            education_level: track,
          }
        : { competition_id: session.competition_id },
      { sort: { sort_order: 1, created_at: 1 } }
    );
    rubrics = found
      .map(serializeJudgeRubric)
      .filter((rubric) => audiences.includes(scoringAudienceOf(rubric.audience)));
  } catch {
    rubrics = [];
  }

  return (
    <JudgingCriteriaManager
      initialRubrics={rubrics}
      lockedTrack={track}
      audiences={audiences}
    />
  );
}
