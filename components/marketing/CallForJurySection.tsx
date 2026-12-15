import { IconArrowRight, IconClipboardText } from "@tabler/icons-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { LiquidGlass } from "@/components/ui/liquid-glass";

const GLASS_CLASS =
  "shadow-[0_10px_40px_rgb(0_0_0/0.18),inset_0_1px_0_rgb(255_255_255/0.45)]";

function CallRegistrationSection({
  eyebrow,
  title,
  children,
  cardTitle,
  href,
  footnote,
}: {
  eyebrow: string;
  title: string;
  children: ReactNode;
  cardTitle: string;
  href: string;
  footnote?: string;
}) {
  return (
    <section className="mx-auto w-full max-w-6xl px-6 py-20">
      <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1.2fr)_minmax(18rem,0.8fr)]">
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] text-[#e8b84a] uppercase">
            {eyebrow}
          </p>
          <h2 className="mt-3 text-4xl font-bold tracking-tight text-balance sm:text-5xl">
            {title}
          </h2>
          <div className="mt-6 space-y-4 text-base leading-relaxed text-white/85 sm:text-lg">
            {children}
          </div>
        </div>

        <LiquidGlass
          tint={0}
          radius={28}
          className={GLASS_CLASS}
          style={{ backgroundColor: "rgb(14 32 56 / 0.82)" }}
          contentClassName="flex flex-col items-center px-6 py-8 text-center sm:px-8"
        >
          <IconClipboardText className="size-8 text-[#e8b84a]" aria-hidden />
          <h3 className="mt-3 text-lg font-bold text-[#e8b84a]">{cardTitle}</h3>
          <Link
            href={href}
            className="mt-6 inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#d6a11e] px-7 text-sm font-bold tracking-wide text-[#1a1408] transition-colors hover:bg-[#e2b43a]"
          >
            Registration form
            <IconArrowRight className="size-4" aria-hidden />
          </Link>
          {footnote ? (
            <p className="mt-5 text-sm leading-relaxed text-white/75">{footnote}</p>
          ) : null}
        </LiquidGlass>
      </div>
    </section>
  );
}

export function CallForJurySection() {
  return (
    <CallRegistrationSection
      eyebrow="Join the judging panel"
      title="Call for Judges"
      cardTitle="Judge registration"
      href="/call-for-jury"
    >
      <p>
        <strong className="font-semibold text-white">I-CRIVE 2027</strong> invites
        experienced academics, industry professionals, and researchers to join our
        panel of judges.
      </p>
      <p>
        Your contribution will help ensure the fair evaluation of innovative
        projects and research while supporting participants through constructive
        feedback.
      </p>
      <p>
        Please review the judging guidelines and submit your registration using
        the form provided.
      </p>
    </CallRegistrationSection>
  );
}

export function CallForReviewersSection() {
  return (
    <CallRegistrationSection
      eyebrow="Join the review panel"
      title="Call for Reviewers"
      cardTitle="Reviewer registration"
      href="/call-for-reviewers"
    >
      <p>
        We invite subject experts to serve as reviewers for the Journal of
        Computing Technologies and Creative Content (JTeC) as part of{" "}
        <strong className="font-semibold text-white">I-CRIVE 2027</strong>.
      </p>
      <p>
        Your review and constructive feedback will support the quality and
        publication of submitted papers.
      </p>
      <p>Review the guidelines and register today.</p>
    </CallRegistrationSection>
  );
}
