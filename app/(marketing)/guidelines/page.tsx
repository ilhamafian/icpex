import type { Metadata } from "next";
import Link from "next/link";

import { cardGlassClass, cardGlassStyle } from "@/components/marketing/blocks";
import { LiquidGlass } from "@/components/ui/liquid-glass";

export const metadata: Metadata = {
  title: "Guidelines",
  description:
    "Judging criteria for the undergraduate innovation project and postgraduate Five-Minute Thesis competitions.",
};

const TRACKS = [
  {
    href: "/guidelines/undergraduate",
    title: "Undergraduate",
    text: "Innovation Project Competition Guidelines (Undergraduate)",
  },
  {
    href: "/guidelines/postgraduate",
    title: "Postgraduate",
    text: "Five-Minute Thesis (5MT) Competition Guidelines (Postgraduate)",
  },
] as const;

export default function GuidelinesPage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-14 sm:py-16">
      <p className="text-center text-xs font-semibold tracking-[0.16em] text-[#e8b84a] uppercase">
        Judging criteria
      </p>
      <h1 className="mt-3 text-center text-3xl font-bold tracking-tight text-balance sm:text-4xl">
        Guidelines
      </h1>
      <div className="mx-auto mt-4 h-px max-w-5xl bg-[#e8b84a]" />
      <div className="mx-auto mt-10 grid max-w-3xl gap-5 sm:grid-cols-2">
        {TRACKS.map((track) => (
          <Link key={track.href} href={track.href} className="block">
            <LiquidGlass
              tint={0}
              radius={28}
              className={`${cardGlassClass} h-full text-white transition-transform duration-200 hover:scale-[1.02] active:scale-[0.98] motion-reduce:transition-none motion-reduce:hover:scale-100`}
              style={cardGlassStyle}
              contentClassName="flex h-full flex-col items-center justify-center px-6 py-10 text-center"
            >
              <p className="text-sm font-bold tracking-[0.14em] text-[#e8b84a] uppercase">
                {track.title}
              </p>
              <p className="mt-3 text-lg font-semibold">{track.text}</p>
            </LiquidGlass>
          </Link>
        ))}
      </div>
    </div>
  );
}
