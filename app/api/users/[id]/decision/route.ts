import { NextRequest } from "next/server";

import { getAppOrigin } from "@/lib/appOrigin";
import { competitionEmailCopy, sendJudgeAppointmentEmail } from "@/lib/email";
import { createInviteToken } from "@/lib/inviteToken";
import { CompetitionModel } from "@/models/Competition";
import { UserModel } from "@/models/User";
import { isScoringRole, type UserRole } from "@/schemas/userRole";
import { createResponse, handleError } from "@/utils/apiHelper";
import { requireApplicationReviewSession } from "@/utils/portalAuth";
import { applicationReviewDenied } from "@/utils/roleAccess";
import { serializeUser } from "@/utils/serializeUser";
import { z } from "zod";

const decisionSchema = z.object({
  action: z.enum(["approve", "reject"]),
});

function scoringRole(roles: { role: UserRole }[]): UserRole | undefined {
  return roles.find((grant) => isScoringRole(grant.role))?.role;
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireApplicationReviewSession();
    if (!session) {
      return createResponse({ error: "Unauthorized" }, 401);
    }

    const body = await req.json();
    const parsed = decisionSchema.safeParse(body);
    if (!parsed.success) {
      return createResponse({ error: "Choose approve or reject." }, 400);
    }

    const { id } = await params;
    const model = new UserModel();
    const existing = await model.findById(id);
    if (!existing) {
      return createResponse({ error: "User not found" }, 404);
    }
    if (existing.status !== "PENDING_APPROVAL") {
      return createResponse(
        { error: "This application is no longer waiting for approval." },
        400
      );
    }

    const denied = await applicationReviewDenied(session, existing);
    if (denied) {
      return createResponse({ error: denied }, 403);
    }

    if (parsed.data.action === "reject") {
      await model.setStatus(id, "DISABLED");
      const updated = await model.findById(id);
      if (!updated) return createResponse({ error: "User not found" }, 404);
      return createResponse({ user: serializeUser(updated) });
    }

    if (!existing.name) {
      return createResponse(
        { error: "This application is missing a name." },
        400
      );
    }

    const role = scoringRole(existing.roles);
    const competitionId = existing.roles.find(
      (grant) => grant.competition_id
    )?.competition_id;
    if (!role || !competitionId) {
      return createResponse(
        { error: "This application is not tied to a competition role." },
        400
      );
    }

    const competition = await new CompetitionModel().findById(competitionId);
    if (!competition) {
      return createResponse({ error: "Competition not found." }, 400);
    }

    const origin = await getAppOrigin();
    const { token, tokenHash, expiresAt } = createInviteToken();
    await model.setInviteToken(id, {
      invite_token_hash: tokenHash,
      invite_expires_at: expiresAt,
    });
    try {
      await sendJudgeAppointmentEmail({
        to: existing.email,
        name: existing.name,
        role,
        copy: competitionEmailCopy(competition),
        passwordUrl: `${origin}/invite/${token}`,
        nationalId: existing.judge_profile?.national_id,
        mobile: existing.judge_application?.phone,
      });
    } catch (error) {
      console.error("Appointment email failed:", error);
      return createResponse(
        {
          error:
            "Could not send the appointment email. The application is still pending.",
        },
        502
      );
    }

    await model.setStatus(id, "INVITED");
    const updated = await model.findById(id);
    if (!updated) return createResponse({ error: "User not found" }, 404);
    return createResponse({ user: serializeUser(updated) });
  } catch (error) {
    return handleError(error);
  }
}
