import { db } from "../db/index.js";
import { document } from "../db/schema.js";
import { eq, sql } from "drizzle-orm";

export const statsService = {
    async getDashboardStats(unitKerjaId?: string | null) {
        const query = db
            .select({
                totalDocuments: sql<number>`count(*)`,
                totalDownloads: sql<number>`coalesce(sum(${document.downloadCount}), 0)`,
                totalViews: sql<number>`coalesce(sum(${document.viewCount}), 0)`,
            })
            .from(document);

        const [result] = unitKerjaId
            ? await query.where(eq(document.unitKerjaId, unitKerjaId))
            : await query;

        return {
            totalDocuments: Number(result.totalDocuments),
            totalDownloads: Number(result.totalDownloads),
            totalViews: Number(result.totalViews),
        };
    },
};
