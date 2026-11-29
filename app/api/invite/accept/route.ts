import { NextRequest } from "next/server";

import { hashInviteToken } from "@/lib/inviteToken";
import { hashPassword } from "@/lib/password";
import { CategoryModel } from "@/models/Category";
import { UserModel } from "@/models/User";
import { categoryMatchesEligibility } from "@/schemas/educationLevel";
import { judgeProfileSchema } from "@/schemas/judgeProfileSchema";
import { toIdString } from "@/schemas/objectId";
import { acceptInviteSchema } from "@/schemas/userSchema";
import { sortRoles, educationEligibilityForJudgeRoles } from "@/schemas/userRole";
import { createResponse, handleError } from "@/utils/apiHelper";
import { normalizeInstitution } from "@/utils/institutionKey";
import { isScoringRole } from "@/utils/judgeTypes";

function firstIssueMessage(error: { issues: { message: string }[] }) {
  return error.issues[0]?.message ?? "Check the form and try again.";
}

export async function GET(req: NextRequest) {
  try {
    const token = req.nextUrl.searchParams.get("token");
    if (!token) {
      return createResponse({ error: "Missing invite token." }, 400);
    }

    const model = new UserModel();
    const user = await model.findByInviteTokenHash(hashInviteToken(token));
    if (!user || user.status !== "INVITED") {
      return createResponse({ error: "Invalid or expired invitation." }, 404);
    }

    if (
      user.invite_expires_at &&
      new Date(user.invite_expires_at).getTime() < Date.now()
    ) {
      return createResponse({ error: "This invitation has expired." }, 410);
    }

    return createResponse({
      email: user.email,
      roles: sortRoles(user.roles.map((grant) => grant.role)),
    });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = acceptInviteSchema.safeParse(body);
    if (!parsed.success) {
      return createResponse({ error: firstIssueMessage(parsed.error) }, 400);
    }

    const model = new UserModel();
    const user = await model.findByInviteTokenHash(
      hashInviteToken(parsed.data.token)
    );

    if (!user || user.status !== "INVITED") {
      return createResponse({ error: "Invalid or expired invitation." }, 404);
    }

    if (
      user.invite_expires_at &&
      new Date(user.invite_expires_at).getTime() < Date.now()
    ) {
      return createResponse({ error: "This invitation has expired." }, 410);
    }

    const id = toIdString(user._id);
    if (user.judge_application && user.judge_profile && user.name) {
      const password_hash = await hashPassword(parsed.data.password);
      await model.activateFromInvite(id, {
        password_hash,
        name: user.name,
        judge_profile: user.judge_profile,
      });
      return createResponse({ ok: true });
    }

    const scoringJudge = user.roles.some((grant) =>
      isScoringRole(grant.role)
    );

    let judge_profile;
    if (scoringJudge) {
      if (!parsed.data.judge_profile) {
        return createResponse(
          {
            error:
              "Enter a university, national ID, and categories.",
          },
          400
        );
      }

      const institution_key = normalizeInstitution(
        parsed.data.judge_profile.institution.name
      );
      if (!institution_key) {
        return createResponse({ error: "University is required." }, 400);
      }

      const eligibility = educationEligibilityForJudgeRoles(
        user.roles.map((grant) => grant.role)
      );
      if (!eligibility) {
        return createResponse(
          { error: "This invitation is not for a judge." },
          400
        );
      }

      const requestedIds = [
        ...new Set(
          parsed.data.judge_profile.category_ids.map((id) => toIdString(id))
        ),
      ];
      const categories = await new CategoryModel().find({});
      const known = new Map(
        categories.flatMap((category) => {
          const id = toIdString(category._id);
          if (!id || !categoryMatchesEligibility(category.education_level, eligibility)) {
            return [];
          }
          return [[id.toLowerCase(), id] as const];
        })
      );
      const category_ids: string[] = [];
      for (const id of requestedIds) {
        const canonical = known.get(id.toLowerCase());
        if (!canonical) {
          return createResponse(
            { error: "Select a category from your education track." },
            400
          );
        }
        category_ids.push(canonical);
      }

      judge_profile = judgeProfileSchema.parse({
        ...parsed.data.judge_profile,
        category_ids,
        institution_key,
        education_eligibility: eligibility,
      });
    }

    const password_hash = await hashPassword(parsed.data.password);

    await model.activateFromInvite(id, {
      password_hash,
      name: parsed.data.name,
      judge_profile,
    });

    return createResponse({ ok: true });
  } catch (error) {
    return handleError(error);
  }
}
