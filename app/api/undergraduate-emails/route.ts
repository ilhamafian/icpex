import { NextRequest } from "next/server";

import {
  lettersForTrackRole,
  postgraduateLetterSchema,
  postgraduateLetterSendSchema,
} from "@/schemas/postgraduateLetter";
import {
  loadUndergraduateLetterPreview,
  sendUndergraduateLetter,
} from "@/utils/undergraduateLetters";
import { UNDERGRADUATE_EMAIL_ROLES } from "@/schemas/userRole";
import { createResponse, handleError } from "@/utils/apiHelper";
import { requireSession } from "@/utils/portalAuth";

const MAX_RUBRIC_BYTES = 10 * 1024 * 1024;

function letterError(error: unknown) {
  if (error instanceof Error) {
    const known =
      error.message.startsWith("Publish a competition") ||
      error.message.startsWith("Choose at least") ||
      error.message.startsWith("One of the selected") ||
      error.message.startsWith("Enter a valid");
    if (known) return createResponse({ error: error.message }, 400);
  }
  return handleError(error);
}

export async function GET(req: NextRequest) {
  try {
    const session = await requireSession(UNDERGRADUATE_EMAIL_ROLES);
    if (!session) return createResponse({ error: "Unauthorized" }, 401);

    const parsed = postgraduateLetterSchema.safeParse(
      req.nextUrl.searchParams.get("letter")
    );
    if (
      !parsed.success ||
      !lettersForTrackRole("undergraduate", session.role).includes(parsed.data)
    ) {
      return createResponse({ error: "Choose a letter." }, 400);
    }

    const preview = await loadUndergraduateLetterPreview(parsed.data);
    return createResponse(preview);
  } catch (error) {
    return letterError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireSession(UNDERGRADUATE_EMAIL_ROLES);
    if (!session) return createResponse({ error: "Unauthorized" }, 401);

    const contentType = req.headers.get("content-type") ?? "";
    let payload: unknown;
    let rubric:
      | { filename: string; content: Buffer; contentType?: string }
      | undefined;

    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      const recipientIds = String(form.get("recipientIds") ?? "");
      payload = {
        letter: "arrangements",
        sessionDate: String(form.get("sessionDate") ?? ""),
        sessionTime: String(form.get("sessionTime") ?? ""),
        meetingUrl: String(form.get("meetingUrl") ?? ""),
        evaluationFormUrl: String(form.get("evaluationFormUrl") ?? ""),
        recipientIds: recipientIds ? JSON.parse(recipientIds) : [],
      };
      const file = form.get("rubric");
      if (file instanceof File && file.size > 0) {
        if (file.size > MAX_RUBRIC_BYTES) {
          return createResponse({ error: "The rubric must be 10 MB or smaller." }, 400);
        }
        rubric = {
          filename: file.name || "marking-rubric",
          content: Buffer.from(await file.arrayBuffer()),
          contentType: file.type || undefined,
        };
      }
    } else {
      payload = await req.json();
    }

    const parsed = postgraduateLetterSendSchema.safeParse(payload);
    if (
      !parsed.success ||
      !lettersForTrackRole("undergraduate", session.role).includes(parsed.data.letter)
    ) {
      return createResponse(
        {
          error: parsed.success
            ? "Choose a letter."
            : (parsed.error.issues[0]?.message ?? "Check the form and try again."),
        },
        400
      );
    }

    const delivery = await sendUndergraduateLetter(parsed.data, rubric);
    if (delivery.sent === 0) {
      return createResponse({ error: "The email could not be sent." }, 502);
    }
    return createResponse({
      sent: delivery.sent,
      failed: delivery.failed,
      total: delivery.total,
      warning:
        delivery.failed > 0
          ? `Sent to ${delivery.sent} of ${delivery.total} recipients.`
          : undefined,
    });
  } catch (error) {
    return letterError(error);
  }
}
