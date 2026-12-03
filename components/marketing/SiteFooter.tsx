import Image from "next/image";
import { headers } from "next/headers";

import { CoOrganiserModel } from "@/models/CoOrganiser";
import { SponsorModel } from "@/models/Sponsor";
import {
  serializeCoOrganiser,
  type SerializedCoOrganiser,
} from "@/utils/serializeCoOrganiser";
import {
  serializeSponsor,
  type SerializedSponsor,
} from "@/utils/serializeSponsor";

async function loadCoOrganisers(): Promise<SerializedCoOrganiser[]> {
  try {
    const logos = await new CoOrganiserModel().list();
    return logos.map(serializeCoOrganiser);
  } catch {
    return [];
  }
}

async function loadSponsors(): Promise<SerializedSponsor[]> {
  try {
    const logos = await new SponsorModel().list();
    return logos.map(serializeSponsor);
  } catch {
    return [];
  }
}

function LogoRow({
  logos,
}: {
  logos: { _id: string; name: string; image_src: string }[];
}) {
  if (logos.length === 0) {
    return <p className="mt-3 text-sm text-white/60">To be announced</p>;
  }
  return (
    <ul className="mt-3 flex flex-wrap items-center gap-2">
      {logos.map((logo) => (
        <li
          key={logo._id}
          className="flex h-12 items-center justify-center rounded-xl bg-white px-3"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={logo.image_src}
            alt={logo.name}
            className="h-8 w-auto max-w-28 object-contain"
          />
        </li>
      ))}
    </ul>
  );
}

const labelClass = "text-[0.68rem] font-bold tracking-[0.16em] text-[#e8b84a] uppercase";

export async function SiteFooter() {
  await headers();
  const [coOrganisers, sponsors] = await Promise.all([
    loadCoOrganisers(),
    loadSponsors(),
  ]);

  return (
    <section aria-label="Organisers and publication" className="border-t border-white/10">
      <div className="mx-auto grid w-full max-w-6xl gap-8 px-6 py-8 sm:grid-cols-2 lg:gap-10 lg:py-7">
        <div>
          <p className={labelClass}>Organised by</p>
          <div className="mt-3 flex items-center gap-3">
            <Image
              src="/brand/unikl-logo.png"
              alt="Universiti Kuala Lumpur"
              width={473}
              height={295}
              className="h-12 w-auto shrink-0"
            />
            <p className="text-xs leading-snug text-white/70">
              Research & Innovation Section, Universiti Kuala Lumpur Malaysian Institute of
              Information Technology.
            </p>
          </div>
        </div>

        <div>
          <p className={labelClass}>Publication</p>
          <div className="mt-3 border-l-2 border-[#1b7a43] pl-3">
            <p className="text-sm leading-snug font-semibold text-white">
              Journal of Computing Technologies and Creative Content
            </p>
            <p className="mt-1 text-xs text-white/60">e-ISSN 2550-1550</p>
          </div>
        </div>
      </div>
      <div className="mx-auto grid w-full max-w-6xl gap-8 px-6 pb-8 sm:grid-cols-2 lg:gap-10">
        <div>
          <p className={labelClass}>Co-organisers</p>
          <LogoRow logos={coOrganisers} />
        </div>
        <div>
          <p className={labelClass}>Sponsors</p>
          <LogoRow logos={sponsors} />
        </div>
      </div>
    </section>
  );
}
