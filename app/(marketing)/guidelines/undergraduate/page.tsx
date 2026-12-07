import type { Metadata } from "next";

import { JudgingCriteriaPage } from "@/components/marketing/JudgingCriteria";
import {
  FULL_PAPER_CRITERIA,
  UG_ABSTRACT_CRITERIA,
  UG_VIDEO_CRITERIA,
} from "@/components/marketing/content";

export const metadata: Metadata = {
  title: "Innovation Project Competition Guidelines (Undergraduate)",
  description:
    "Judging criteria for the undergraduate innovation project competition.",
};

export default function UndergraduateGuidelinesPage() {
  return (
    <JudgingCriteriaPage
      title="Innovation Project Competition Guidelines (Undergraduate)"
      panels={[
        { title: "Video presentation", items: UG_VIDEO_CRITERIA },
        { title: "Abstract", items: UG_ABSTRACT_CRITERIA },
        { title: "Full paper (optional)", items: FULL_PAPER_CRITERIA },
      ]}
    />
  );
}
