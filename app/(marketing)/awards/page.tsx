import type { Metadata } from "next";

import { ContentPage, cardGlassClass, cardGlassStyle } from "@/components/marketing/blocks";
import { AWARD_GROUPS } from "@/components/marketing/content";
import { LiquidGlass } from "@/components/ui/liquid-glass";

export const metadata: Metadata = {
  title: "Awards",
  description:
    "Cash awards for the undergraduate innovation project and postgraduate Five-Minute Thesis competitions.",
};

export default function AwardsPage() {
  return (
    <ContentPage eyebrow="Recognition" title="Awards">
      <p className="max-w-3xl text-base leading-relaxed text-white/85 sm:text-lg">
        Every entry will receive a gold, silver, or bronze recognition award. Cash prizes are awarded in Malaysian Ringgit (MYR), and a Best Award will be presented for each competition track.
      </p>
      <div className="mt-10 flex flex-col gap-8">
        {AWARD_GROUPS.map((group) => (
          <section key={group.title}>
            <h2 className="text-xl font-bold tracking-tight text-[#e8b84a] sm:text-2xl">
              {group.title}
            </h2>
            <LiquidGlass
              tint={0}
              radius={28}
              className={`mt-4 ${cardGlassClass}`}
              style={cardGlassStyle}
              contentClassName="grid md:grid-cols-3"
            >
              {group.awards.map((award, index) => (
                <div
                  key={award.title}
                  className={`flex min-h-36 flex-col items-center justify-center px-6 py-8 text-center ${
                    index > 0 ? "border-t border-white/10 md:border-t-0 md:border-l" : ""
                  }`}
                >
                  <p className="text-3xl font-bold text-[#e8b84a]">{award.amount}</p>
                  <p className="mt-3 leading-relaxed text-white/90">{award.title}</p>
                </div>
              ))}
            </LiquidGlass>
          </section>
        ))}
      </div>
      <p className="mt-8 max-w-3xl text-base leading-relaxed text-white/85 sm:text-lg">
        Every entry will be awarded a Gold, Silver, or Bronze Recognition.
      </p>
    </ContentPage>
  );
}
