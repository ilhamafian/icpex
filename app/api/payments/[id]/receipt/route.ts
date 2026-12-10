import { get } from "@vercel/blob";
import { NextRequest } from "next/server";

import { PaymentModel } from "@/models/Payment";
import { toIdString } from "@/schemas/objectId";
import { ADMIN_ROLES, SECRETARIAT_ROLES } from "@/schemas/userRole";
import { createResponse, handleError } from "@/utils/apiHelper";
import { isBlobStoreUrl } from "@/utils/blobUrl";
import { safeFileName } from "@/utils/documentZip";
import { requireSession } from "@/utils/portalAuth";
import {
  denyUnlessRegistration,
  denyUnlessSubmission,
} from "@/utils/trackAccess";

const RECEIPT_ROLES = [...new Set([...SECRETARIAT_ROLES, ...ADMIN_ROLES])];

/** Streams a private transfer receipt for secretariat and admin roles. */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession(RECEIPT_ROLES);
    if (!session) {
      return createResponse({ error: "Unauthorized" }, 401);
    }

    const { id } = await params;
    const payment = await new PaymentModel().findById(id);
    if (!payment?.receipt_url || !isBlobStoreUrl(payment.receipt_url)) {
      return createResponse({ error: "Not found" }, 404);
    }

    const denied = payment.submission_id
      ? await denyUnlessSubmission(session.role, toIdString(payment.submission_id))
      : await denyUnlessRegistration(
          session.role,
          toIdString(payment.registration_id)
        );
    if (denied) return denied;

    const result = await get(payment.receipt_url, { access: "private" });
    if (!result || result.statusCode !== 200) {
      return createResponse({ error: "Not found" }, 404);
    }

    const rawName = decodeURIComponent(
      payment.receipt_url.split("/").pop()?.split("?")[0] || "receipt"
    );
    return new Response(result.stream, {
      headers: {
        "Content-Type": result.blob.contentType || "application/octet-stream",
        "Content-Disposition": `inline; filename="${safeFileName(rawName)}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return handleError(error);
  }
}
