import type { Metadata } from "next";

import { JudgingCriteriaPage } from "@/components/marketing/JudgingCriteria";
import {
  FULL_PAPER_CRITERIA,
  PG_LIVE_CRITERIA,
  PG_POSTER_CRITERIA,
} from "@/components/marketing/content";

export const metadata: Metadata = {
  title: "Five-Minute Thesis (5MT) Competition Guidelines (Postgraduate)",
  description:
    "Judging criteria for the postgraduate Five-Minute Thesis competition.",
};

export default function PostgraduateGuidelinesPage() {
  return (
    <JudgingCriteriaPage
      title="Five-Minute Thesis (5MT) Competition Guidelines (Postgraduate)"
      panels={[
        { title: "Research poster", items: PG_POSTER_CRITERIA },
        { title: "Video Presentation and Live Q&A Assessment Criteria (5MT)", items: PG_LIVE_CRITERIA },
        { title: "Full paper (optional)", items: FULL_PAPER_CRITERIA },
      ]}
    />
  );
}
