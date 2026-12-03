import { NextRequest } from "next/server";

import { getAppOrigin } from "@/lib/appOrigin";
import {
  competitionEmailCopy,
  sendJudgeAppointmentEmail,
  sendUserInviteEmail,
} from "@/lib/email";
import { createInviteToken } from "@/lib/inviteToken";
import { CompetitionModel } from "@/models/Competition";
import { UserModel } from "@/models/User";
import { effectiveDocumentRequirements } from "@/schemas/documentRequirement";
import { isScoringRole } from "@/schemas/userRole";
import { requireAdminSession } from "@/utils/portalAuth";
import { createResponse, handleError } from "@/utils/apiHelper";
import { targetUserDenied } from "@/utils/roleAccess";
import { serializeUser } from "@/utils/serializeUser";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAdminSession();
    if (!session) {
      return createResponse({ error: "Unauthorized" }, 401);
    }

    const { id } = await params;
    const model = new UserModel();
    const existing = await model.findById(id);
    if (!existing) {
      return createResponse({ error: "User not found" }, 404);
    }

    if (existing.status !== "INVITED") {
      return createResponse(
        { error: "Only invited users can be resent an invite." },
        400
      );
    }

    const denied = await targetUserDenied(session, existing.roles);
    if (denied) {
      return createResponse({ error: denied }, 403);
    }

    const { token, tokenHash, expiresAt } = createInviteToken();
    await model.setInviteToken(id, {
      invite_token_hash: tokenHash,
      invite_expires_at: expiresAt,
    });

    const grant = existing.roles[existing.roles.length - 1];
    const competition = grant.competition_id
      ? await new CompetitionModel().findById(grant.competition_id)
      : null;
    const origin = await getAppOrigin();
    const inviteUrl = `${origin}/invite/${token}`;

    const appointed =
      existing.judge_application && existing.judge_profile && existing.name;
    if (appointed) {
      const role =
        existing.roles.find((item) => isScoringRole(item.role))?.role ??
        grant.role;
      if (!competition) {
        return createResponse({ error: "Competition not found." }, 400);
      }
      try {
        await sendJudgeAppointmentEmail({
          to: existing.email,
          name: existing.name!,
          role,
          copy: competitionEmailCopy(competition),
          passwordUrl: inviteUrl,
          nationalId: existing.judge_profile?.national_id,
          mobile: existing.judge_application?.phone,
        });
      } catch (emailError) {
        console.error("Appointment email failed:", emailError);
        return createResponse(
          {
            error:
              emailError instanceof Error
                ? emailError.message
                : "Failed to send the appointment email.",
          },
          502
        );
      }

      const updated = await model.findById(id);
      if (!updated) return createResponse({ error: "User not found" }, 404);
      return createResponse({ user: serializeUser(updated) });
    }

    try {
      await sendUserInviteEmail({
        to: existing.email,
        role: grant.role,
        competitionName: competition?.name,
        copy: competition ? competitionEmailCopy(competition) : undefined,
        documentRequirements: competition
          ? effectiveDocumentRequirements(competition)
          : undefined,
        name: existing.name,
        inviteUrl,
      });
    } catch (emailError) {
      console.error("Resend invite email failed:", emailError);
      return createResponse(
        {
          error:
            emailError instanceof Error
              ? emailError.message
              : "Failed to send invite email.",
        },
        502
      );
    }

    const updated = await model.findById(id);
    if (!updated) {
      return createResponse({ error: "User not found" }, 404);
    }

    return createResponse({ user: serializeUser(updated) });
  } catch (error) {
    return handleError(error);
  }
}
