import { revalidatePath } from "next/cache";
import { NextRequest } from "next/server";

import { SponsorModel } from "@/models/Sponsor";
import { MAX_SPONSORS, sponsorInputSchema } from "@/schemas/sponsorSchema";
import { createResponse, handleError } from "@/utils/apiHelper";
import { isBlobStoreUrl } from "@/utils/blobUrl";
import { requireSuperAdminSession } from "@/utils/portalAuth";
import { serializeSponsor } from "@/utils/serializeSponsor";

export async function GET() {
  try {
    const session = await requireSuperAdminSession();
    if (!session) {
      return createResponse({ error: "Unauthorized" }, 401);
    }

    const logos = await new SponsorModel().list();
    return createResponse({ logos: logos.map(serializeSponsor) });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireSuperAdminSession();
    if (!session) {
      return createResponse({ error: "Unauthorized" }, 401);
    }

    const model = new SponsorModel();
    const existing = await model.list();
    if (existing.length >= MAX_SPONSORS) {
      return createResponse(
        { error: `You can add up to ${MAX_SPONSORS} sponsor logos.` },
        400
      );
    }

    const parsed = sponsorInputSchema.safeParse(await req.json());
    if (!parsed.success) {
      return createResponse(
        { error: parsed.error.issues[0]?.message ?? "Invalid sponsor." },
        400
      );
    }
    if (!isBlobStoreUrl(parsed.data.image_url)) {
      return createResponse(
        { error: "Logo must be uploaded through the portal." },
        400
      );
    }

    const created = await model.create({
      ...parsed.data,
      order: await model.nextOrder(),
    });
    revalidatePath("/", "layout");
    return createResponse({ logo: serializeSponsor(created) }, 201);
  } catch (error) {
    return handleError(error);
  }
}
