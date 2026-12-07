import type { Metadata } from "next";

import { CallApplicationPage } from "@/components/marketing/CallApplicationPage";
import {
  REVIEWER_CALL_CLOSING,
  REVIEWER_CALL_RULES,
} from "@/components/marketing/content";

export const metadata: Metadata = {
  title: "Call for Reviewers",
  description:
    "Apply to review papers for JTeC at I-CRIVE 2027. Appointments are confirmed by email after approval.",
};

export default function CallForReviewersPage({
  searchParams,
}: {
  searchParams: Promise<{ track?: string }>;
}) {
  return (
    <CallApplicationPage
      kind="REVIEWER"
      searchParams={searchParams}
      eyebrow="Join the review panel"
      title="Call for Reviewers"
      lead="I-CRIVE 2027 invites experienced academics, researchers, and industry professionals to join our panel of reviewers for the Journal of Computing Technologies and Creative Content (JTeC)."
      details={[
        "Prospective reviewers are advised to read the reviewer requirements and guidelines before applying. Reviewer appointments will be reviewed and confirmed by the organizing committee. Applicants will receive an acknowledgement email upon submission of their application and a subsequent notification regarding their appointment status.",
      ]}
      rulesTitle="Reviewers"
      rules={REVIEWER_CALL_RULES}
      closing={REVIEWER_CALL_CLOSING}
    />
  );
}
