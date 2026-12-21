import { ApplicationsManager } from "@/components/ApplicationsManager";
import { CategoryModel } from "@/models/Category";
import { UserModel } from "@/models/User";
import { toIdString } from "@/schemas/objectId";
import { applicantRolesForLeader } from "@/schemas/userRole";
import { hasGrant } from "@/utils/roleGrants";
import { requirePortalSection } from "@/utils/requirePortalAccess";
import { serializeUser } from "@/utils/serializeUser";

async function loadApplications(
  role: Parameters<typeof applicantRolesForLeader>[0],
  email: string
) {
  try {
    const applicantRoles = applicantRolesForLeader(role);
    const model = new UserModel();
    const [actor, applicants, categories] = await Promise.all([
      model.findByEmail(email),
      model.find(
        { judge_application: { $exists: true } },
        { sort: { created_at: -1 } }
      ),
      new CategoryModel().find({}),
    ]);

    // Same rule the decision route enforces: only applicants for the role this
    // leader looks after, in competitions where they hold the leader role.
    const users = applicants
      .filter(
        (user) =>
          user.roles.length > 0 &&
          user.roles.every(
            (grant) =>
              applicantRoles.includes(grant.role) &&
              hasGrant(actor?.roles ?? [], role, grant.competition_id)
          )
      )
      .map(serializeUser);

    return {
      users,
      categories: categories.flatMap((category) => {
        const id = toIdString(category._id);
        return id ? [{ id, name: category.name }] : [];
      }),
    };
  } catch {
    return { users: [], categories: [] };
  }
}

export default async function ApplicationsPage() {
  const session = await requirePortalSection("applications");
  const { users, categories } = await loadApplications(
    session.role,
    session.username.toLowerCase()
  );

  return (
    <ApplicationsManager
      initialUsers={users}
      categories={categories}
      audienceLabel={session.role === "REVIEWER_LEADER" ? "reviewer" : "judge"}
    />
  );
}
