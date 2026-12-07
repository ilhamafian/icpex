import { UndergraduateEmailsManager } from "@/components/UndergraduateEmailsManager";
import { requirePortalSection } from "@/utils/requirePortalAccess";

export default async function UndergraduateEmailsPage() {
  const session = await requirePortalSection("undergraduate-emails");
  return (
    <div className="px-4 lg:px-6">
      <UndergraduateEmailsManager role={session.role} />
    </div>
  );
}
