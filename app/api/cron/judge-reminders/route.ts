import { NextRequest } from "next/server";

import type { EducationLevel } from "@/schemas/educationLevel";
import { toIdString } from "@/schemas/objectId";
import { createResponse, handleError } from "@/utils/apiHelper";
import { getCurrentCompetition } from "@/utils/currentCompetition";
import {
  scheduledReminderKind,
  sendJudgeReminders,
  stampScheduledReminder,
} from "@/utils/judgeReminders";

export const dynamic = "force-dynamic";

const TRACKS: EducationLevel[] = ["UNDERGRADUATE", "POSTGRADUATE"];

function authorized(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  return request.headers.get("authorization") === `Bearer ${secret}`;
}

async function run(request: NextRequest) {
  try {
    if (!authorized(request)) {
      return createResponse({ error: "Unauthorized" }, 401);
    }

    const competition = await getCurrentCompetition();
    if (!competition) {
      return createResponse({ skipped: true, reason: "No published competition." });
    }

    const competitionId = toIdString(competition._id);
    const results: {
      track: EducationLevel;
      kind: "started" | "due-soon" | "both";
      sent: number;
      failed: number;
      total: number;
    }[] = [];

    for (const track of TRACKS) {
      const kind = scheduledReminderKind(competition, track);
      if (!kind) continue;

      const judgeDelivery = await sendJudgeReminders({
        competition,
        kind,
        track,
        audience: "JUDGE",
      });
      const reviewerDelivery = await sendJudgeReminders({
        competition,
        kind,
        track,
        audience: "PAPER_REVIEWER",
      });
      const delivery = {
        sent: judgeDelivery.sent + reviewerDelivery.sent,
        failed: judgeDelivery.failed + reviewerDelivery.failed,
        total: judgeDelivery.total + reviewerDelivery.total,
      };

      if (delivery.total > 0) {
        await stampScheduledReminder(competitionId, kind, track);
      }

      results.push({ track, kind, ...delivery });
    }

    if (results.length === 0) {
      return createResponse({ skipped: true, reason: "No reminder is due." });
    }

    return createResponse({
      competitionId,
      results,
      sent: results.reduce((sum, row) => sum + row.sent, 0),
      failed: results.reduce((sum, row) => sum + row.failed, 0),
      total: results.reduce((sum, row) => sum + row.total, 0),
    });
  } catch (error) {
    return handleError(error);
  }
}

/** Vercel Cron calls GET. POST is available for a manual trigger with the same secret. */
export async function GET(request: NextRequest) {
  return run(request);
}

export async function POST(request: NextRequest) {
  return run(request);
}
