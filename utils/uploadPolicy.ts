import "server-only";

import { hashPaymentToken } from "@/lib/paymentToken";
import { PaymentModel } from "@/models/Payment";
import { SubmissionModel } from "@/models/Submission";
import { UploadLimitModel } from "@/models/UploadLimit";
import { toIdString } from "@/schemas/objectId";
import {
  MAX_BANNER_BYTES,
  MAX_CV_BYTES,
  MAX_DOCUMENT_BYTES,
  MAX_LOGO_BYTES,
  MAX_RECEIPT_BYTES,
} from "@/schemas/uploadLimits";
import { requireSuperAdminSession } from "@/utils/portalAuth";

const PDF = "application/pdf";
const WORD = [
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];
const SLIDES = [
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
];
const WEB_IMAGES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

/** A campus can share one address, so this stays well above normal use. */
const PUBLIC_UPLOADS_PER_HOUR = 100;
const HOUR_MS = 60 * 60 * 1000;
const TOKEN_TTL_MS = 10 * 60 * 1000;

type UploadRule = {
  allowedContentTypes: string[];
  maximumSizeInBytes: number;
  /** Who may upload here. "public" uploads are rate limited. */
  access: "public" | "payment-link" | "super-admin";
};

const logoRule: UploadRule = {
  allowedContentTypes: WEB_IMAGES,
  maximumSizeInBytes: MAX_LOGO_BYTES,
  access: "super-admin",
};

/** Keyed by the folder each form uploads into. Other folders are refused. */
const UPLOAD_RULES: Record<string, UploadRule> = {
  registrations: {
    // Matches FILE_FORMAT_OPTIONS in schemas/documentRequirement.
    allowedContentTypes: [
      PDF,
      ...WORD,
      ...SLIDES,
      "application/zip",
      "image/jpeg",
      "image/png",
    ],
    maximumSizeInBytes: MAX_DOCUMENT_BYTES,
    access: "public",
  },
  "judge-applications": {
    allowedContentTypes: [PDF, ...WORD],
    maximumSizeInBytes: MAX_CV_BYTES,
    access: "public",
  },
  receipts: {
    allowedContentTypes: [PDF, "image/jpeg", "image/png", "image/webp"],
    maximumSizeInBytes: MAX_RECEIPT_BYTES,
    access: "payment-link",
  },
  banners: {
    allowedContentTypes: WEB_IMAGES,
    maximumSizeInBytes: MAX_BANNER_BYTES,
    access: "super-admin",
  },
  sponsors: logoRule,
  "co-organisers": logoRule,
};

/** True while the link's submission can still take a receipt. */
async function paymentLinkIsOpen(token: string) {
  const submission = await new SubmissionModel().findByPaymentTokenHash(
    hashPaymentToken(token)
  );
  if (!submission) return false;
  const payments = await new PaymentModel().find({
    submission_id: toIdString(submission._id),
  });
  return (
    payments.length > 0 &&
    payments.every((payment) =>
      ["AWAITING", "PENDING", "REVIEW"].includes(payment.status)
    )
  );
}

/** Token settings for one upload. Throws when the upload is not allowed. */
export async function authorizeUpload(
  request: Request,
  pathname: string,
  clientPayload: string | null
) {
  const [folder, fileName, ...rest] = pathname.split("/");
  const rule = Object.hasOwn(UPLOAD_RULES, folder)
    ? UPLOAD_RULES[folder]
    : undefined;
  if (!rule || !fileName || rest.length > 0) {
    throw new Error("This upload is not allowed.");
  }

  const { access, ...limits } = rule;
  if (access === "super-admin") {
    if (!(await requireSuperAdminSession())) throw new Error("Unauthorized");
  } else {
    // Vercel sets this header itself, so a visitor cannot choose the value.
    const client =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    const attempts = await new UploadLimitModel().hit(client, HOUR_MS);
    if (attempts > PUBLIC_UPLOADS_PER_HOUR) {
      throw new Error("Too many uploads. Try again later.");
    }
    if (
      access === "payment-link" &&
      !(await paymentLinkIsOpen(clientPayload ?? ""))
    ) {
      throw new Error("This payment link is not accepting a receipt.");
    }
  }

  return {
    ...limits,
    addRandomSuffix: true,
    validUntil: Date.now() + TOKEN_TTL_MS,
  };
}
