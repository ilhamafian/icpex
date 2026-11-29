import type { Metadata } from "next";

import { ContentPage, DatesList } from "@/components/marketing/blocks";

export const metadata: Metadata = {
  title: "Important Dates",
  description:
    "Important dates for the I-CRIVE 2027 undergraduate and postgraduate competitions.",
};

export default function DatesPage() {
  return (
    <ContentPage eyebrow="Schedule" title="Important Dates">
      <DatesList />
    </ContentPage>
  );
}
