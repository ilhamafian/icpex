import { PostgraduateEmailsManager } from "@/components/PostgraduateEmailsManager";
import { SecretariatBulkEmailShortcuts } from "@/components/SecretariatBulkEmailShortcuts";
import { CompetitionModel } from "@/models/Competition";
import { SECRETARIAT_ROLES } from "@/schemas/userRole";
import { getCurrentCompetitionId } from "@/utils/currentCompetition";
import { requirePortalSection } from "@/utils/requirePortalAccess";
import { serializeCompetition } from "@/utils/serializeCatalog";

async function loadCompetitionOptions() {
  try {
    const [competitions, currentCompetitionId] = await Promise.all([
      new CompetitionModel().find({}, { sort: { start_date: -1 } }),
      getCurrentCompetitionId(),
    ]);
    return {
      competitions: competitions.map(serializeCompetition),
      currentCompetitionId,
    };
  } catch {
    return { competitions: [], currentCompetitionId: null };
  }
}

export default async function PostgraduateEmailsPage() {
  const session = await requirePortalSection("postgraduate-emails");
  const showBulk =
    (SECRETARIAT_ROLES as readonly string[]).includes(session.role);
  const competitions = showBulk ? await loadCompetitionOptions() : null;

  return (
    <div className="flex flex-col gap-4 px-4 lg:px-6">
      {competitions ? (
        <SecretariatBulkEmailShortcuts
          competitions={competitions.competitions}
          currentCompetitionId={competitions.currentCompetitionId}
        />
      ) : null}
      <PostgraduateEmailsManager role={session.role} />
    </div>
  );
}
