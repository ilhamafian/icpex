import { PostgraduateEmailsManager } from "@/components/PostgraduateEmailsManager";
import { requirePortalSection } from "@/utils/requirePortalAccess";

export default async function PostgraduateEmailsPage() {
  await requirePortalSection("postgraduate-emails");
  return (
    <div className="px-4 lg:px-6">
      <PostgraduateEmailsManager />
    </div>
  );
}
