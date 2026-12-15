"use client";

import { CampusInvitationShortcut } from "@/components/CampusInvitationShortcut";
import { ClosingCeremonyShortcut } from "@/components/ClosingCeremonyShortcut";
import type { SerializedCompetition } from "@/utils/serializeCatalog";

export function SecretariatBulkEmailShortcuts({
  competitions,
  currentCompetitionId,
}: {
  competitions: SerializedCompetition[];
  currentCompetitionId: string | null;
}) {
  return (
    <div className="grid items-stretch gap-4 md:grid-cols-2">
      <div className="h-full">
        <CampusInvitationShortcut
          competitions={competitions}
          currentCompetitionId={currentCompetitionId}
        />
      </div>
      <div className="h-full">
        <ClosingCeremonyShortcut
          competitions={competitions}
          currentCompetitionId={currentCompetitionId}
        />
      </div>
    </div>
  );
}
