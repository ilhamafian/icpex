import { ZodSchema, z } from "zod";

import { ModelBase } from "@/models/ModelBase";

const uploadLimitSchema = z.object({
  key: z.string(),
  count: z.number(),
  expires_at: z.date(),
});

type UploadLimit = z.infer<typeof uploadLimitSchema>;

/** Fixed-window counters. MongoDB drops each one after its window ends. */
export class UploadLimitModel extends ModelBase<UploadLimit> {
  protected collectionName = "upload_limits";
  protected schema: ZodSchema<UploadLimit> = uploadLimitSchema;
  private static indexesReady: Promise<unknown> | null = null;

  /** Count one attempt and return the total for this client in the window. */
  async hit(client: string, windowMs: number) {
    const collection = await this.getCollection();
    UploadLimitModel.indexesReady ??= Promise.all([
      collection.createIndex({ key: 1 }, { unique: true }),
      collection.createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 }),
    ]).catch((error) => {
      UploadLimitModel.indexesReady = null;
      throw error;
    });
    await UploadLimitModel.indexesReady;

    const window = Math.floor(Date.now() / windowMs);
    const row = await collection.findOneAndUpdate(
      { key: `${client}:${window}` },
      {
        $inc: { count: 1 },
        $setOnInsert: { expires_at: new Date((window + 1) * windowMs) },
      },
      { upsert: true, returnDocument: "after" }
    );
    return row?.count ?? 1;
  }
}
