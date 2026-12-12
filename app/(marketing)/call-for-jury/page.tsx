import type { Metadata } from "next";

import { CallApplicationPage } from "@/components/marketing/CallApplicationPage";
import { JURY_CALL_RULES } from "@/components/marketing/content";

export const metadata: Metadata = {
  title: "Call for Judges",
  description:
    "Apply to judge I-CRIVE 2027. Appointments are confirmed by email after approval.",
};

export default function CallForJuryPage({
  searchParams,
}: {
  searchParams: Promise<{ track?: string }>;
}) {
  return (
    <CallApplicationPage
      kind="JUDGE"
      searchParams={searchParams}
      eyebrow="Join the judging panel"
      title="Call for Judges"
      lead="I-CRIVE 2027 invites experienced academics, researchers, and industry professionals to join the panel of judges."
      details={[
        "Please review the judging guidelines before applying. You will receive an email confirmation after submitting your application and a notification if your appointment is approved.",
        "Your expertise will be essential in recognizing and supporting outstanding ideas and innovations. We look forward to your participation.",
      ]}
      rulesTitle="Judging Regulations"
      rules={JURY_CALL_RULES}
    />
  );
}
