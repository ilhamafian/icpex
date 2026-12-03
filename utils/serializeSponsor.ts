import "server-only";

import { WithId } from "mongodb";

import type { Sponsor } from "@/schemas/sponsorSchema";
import { toIdString } from "@/schemas/objectId";

export type SerializedSponsor = {
  _id: string;
  name: string;
  /** Public, cache-busted URL that streams the private blob. */
  image_src: string;
  order: number;
};

export function serializeSponsor(logo: WithId<Sponsor>): SerializedSponsor {
  const version = logo.updated_at ? new Date(logo.updated_at).getTime() : 0;
  return {
    _id: toIdString(logo._id),
    name: logo.name,
    image_src: `/api/sponsors/${toIdString(logo._id)}/image?v=${version}`,
    order: logo.order,
  };
}
