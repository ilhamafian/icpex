import type { Metadata } from "next";

import { CallApplicationPage } from "@/components/marketing/CallApplicationPage";
import { JURY_CALL_RULES } from "@/components/marketing/content";

export const metadata: Metadata = {
  title: "Call for Jury",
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
      title="Call for Jury"
      lead="I-CRIVE 2027 invites experienced academics, industry professionals and researchers to serve as judges."
      rulesTitle="Jury"
      rules={JURY_CALL_RULES}
      formNote="Appointed jury members receive an e-certificate of appreciation."
    />
  );
}
