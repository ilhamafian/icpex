import type { Metadata } from "next";

import { JudgingCriteriaPage } from "@/components/marketing/JudgingCriteria";
import {
  FULL_PAPER_CRITERIA,
  PG_LIVE_CRITERIA,
  PG_POSTER_CRITERIA,
} from "@/components/marketing/content";

export const metadata: Metadata = {
  title: "Postgraduate Guidelines",
  description:
    "Judging criteria for the postgraduate Five-Minute Thesis competition.",
};

export default function PostgraduateGuidelinesPage() {
  return (
    <JudgingCriteriaPage
      title="Postgraduate Five-Minute Thesis (5MT)"
      panels={[
        { title: "Research poster", items: PG_POSTER_CRITERIA },
        { title: "Live presentation (5MT)", items: PG_LIVE_CRITERIA },
        { title: "Full paper (optional)", items: FULL_PAPER_CRITERIA },
      ]}
    />
  );
}
