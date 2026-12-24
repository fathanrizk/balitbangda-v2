import { db } from "../db/index.js";
import { document, documentTag, documentAuthor, unitKerja } from "../db/schema.js";
import { eq, ilike, sql, and, desc, asc, inArray } from "drizzle-orm";

export interface CreateDocumentInput {
    title: string;
    summary?: string;
    year: number;
    coverUrl?: string | null;
    coverDriveFileId?: string | null;
    pdfUrl?: string | null;
    pdfDriveFileId?: string | null;
    unitKerjaId?: string | null;
    uploadedBy?: string;
    tags?: string[];
    authors?: { name: string; avatarUrl?: string }[];
}

export interface ListDocumentsQuery {
    page?: number;
    limit?: number;
    search?: string;
    unitKerjaId?: string;
    year?: number;
    tag?: string;
    sort?: "newest" | "oldest";
}

function buildWhereClause(query: ListDocumentsQuery) {
    const conditions = [];

    if (query.search) {
        conditions.push(ilike(document.title, `%${query.search}%`));
    }
    if (query.unitKerjaId) {
        conditions.push(eq(document.unitKerjaId, query.unitKerjaId));
    }
    if (query.year) {
        conditions.push(eq(document.year, query.year));
    }
    if (query.tag) {
        const docIdsWithTagQuery = db
            .select({ id: documentTag.documentId })
            .from(documentTag)
            .where(ilike(documentTag.name, query.tag));
        conditions.push(inArray(document.id, docIdsWithTagQuery));
    }

    return conditions.length > 0 ? and(...conditions) : undefined;
}

export const documentService = {
    async list(query: ListDocumentsQuery) {
        const page = query.page || 1;
        const limit = Math.min(query.limit || 10, 500);
        const offset = (page - 1) * limit;

        const whereClause = buildWhereClause(query);

        const orderByYear = query.sort === "oldest" ? asc(document.year) : desc(document.year);
        const orderByCreatedAt =
            query.sort === "oldest" ? asc(document.createdAt) : desc(document.createdAt);

        const docs = await db
            .select({
                id: document.id,
                title: document.title,
                summary: document.summary,
                year: document.year,
                coverUrl: document.coverUrl,
                coverDriveFileId: document.coverDriveFileId,
                pdfUrl: document.pdfUrl,
                pdfDriveFileId: document.pdfDriveFileId,
                unitKerjaId: document.unitKerjaId,
                unitKerjaName: unitKerja.name,
                viewCount: document.viewCount,
                downloadCount: document.downloadCount,
                createdAt: document.createdAt,
            })
            .from(document)
            .leftJoin(unitKerja, eq(document.unitKerjaId, unitKerja.id))
            .where(whereClause)
            .orderBy(orderByYear, orderByCreatedAt)
            .limit(limit)
            .offset(offset);

        const docIds = docs.map((d) => d.id);
        const [tags, authors, countResult] = await Promise.all([
            docIds.length > 0
                ? db.select().from(documentTag).where(inArray(documentTag.documentId, docIds))
                : Promise.resolve([]),
            docIds.length > 0
                ? db
                      .select()
                      .from(documentAuthor)
                      .where(inArray(documentAuthor.documentId, docIds))
                      .orderBy(asc(documentAuthor.order))
                : Promise.resolve([]),
            db.select({ count: sql<number>`count(*)` }).from(document).where(whereClause),
        ]);

        const total = Number(countResult[0].count);

        const docsWithMeta = docs.map((doc) => ({
            ...doc,
            tags: tags.filter((t) => t.documentId === doc.id).map((t) => t.name),
            authors: authors
                .filter((a) => a.documentId === doc.id)
                .map((a) => ({ id: a.id, name: a.name, avatarUrl: a.avatarUrl })),
        }));

        return {
            data: docsWithMeta,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        };
    },

    async listAllForExport(query: ListDocumentsQuery) {
        const whereClause = buildWhereClause(query);
        const orderByYear = query.sort === "oldest" ? asc(document.year) : desc(document.year);
        const orderByCreatedAt =
            query.sort === "oldest" ? asc(document.createdAt) : desc(document.createdAt);

        const docs = await db
            .select({
                id: document.id,
                title: document.title,
                year: document.year,
                pdfUrl: document.pdfUrl,
                unitKerjaName: unitKerja.name,
                viewCount: document.viewCount,
                downloadCount: document.downloadCount,
                createdAt: document.createdAt,
            })
            .from(document)
            .leftJoin(unitKerja, eq(document.unitKerjaId, unitKerja.id))
            .where(whereClause)
            .orderBy(orderByYear, orderByCreatedAt);

        const docIds = docs.map((d) => d.id);
        const [tags, authors] = await Promise.all([
            docIds.length > 0
                ? db.select().from(documentTag).where(inArray(documentTag.documentId, docIds))
                : Promise.resolve([]),
            docIds.length > 0
                ? db
                      .select()
                      .from(documentAuthor)
                      .where(inArray(documentAuthor.documentId, docIds))
                      .orderBy(asc(documentAuthor.order))
                : Promise.resolve([]),
        ]);

        return docs.map((doc) => ({
            ...doc,
            tags: tags.filter((t) => t.documentId === doc.id).map((t) => t.name),
            authors: authors.filter((a) => a.documentId === doc.id).map((a) => a.name),
        }));
    },

    async getYearSummary() {
        const rows = await db
            .select({
                year: document.year,
                count: sql<number>`count(*)`,
            })
            .from(document)
            .groupBy(document.year)
            .orderBy(desc(document.year));

        return rows.map((r) => ({
            year: Number(r.year),
            count: Number(r.count),
        }));
    },

    async getById(id: string) {
        const [doc] = await db
            .select({
                id: document.id,
                title: document.title,
                summary: document.summary,
                year: document.year,
                coverUrl: document.coverUrl,
                coverDriveFileId: document.coverDriveFileId,
                pdfUrl: document.pdfUrl,
                pdfDriveFileId: document.pdfDriveFileId,
                unitKerjaId: document.unitKerjaId,
                unitKerjaName: unitKerja.name,
                viewCount: document.viewCount,
                downloadCount: document.downloadCount,
                uploadedBy: document.uploadedBy,
                createdAt: document.createdAt,
                updatedAt: document.updatedAt,
            })
            .from(document)
            .leftJoin(unitKerja, eq(document.unitKerjaId, unitKerja.id))
            .where(eq(document.id, id));

        if (!doc) return null;

        const [tags, authors] = await Promise.all([
            db.select().from(documentTag).where(eq(documentTag.documentId, id)),
            db
                .select()
                .from(documentAuthor)
                .where(eq(documentAuthor.documentId, id))
                .orderBy(asc(documentAuthor.order)),
        ]);

        return {
            ...doc,
            tags: tags.map((t) => t.name),
            authors: authors.map((a) => ({
                id: a.id,
                name: a.name,
                avatarUrl: a.avatarUrl,
            })),
        };
    },

    async create(input: CreateDocumentInput) {
        const [doc] = await db
            .insert(document)
            .values({
                title: input.title,
                summary: input.summary,
                year: input.year,
                coverUrl: input.coverUrl ?? null,
                coverDriveFileId: input.coverDriveFileId ?? null,
                pdfUrl: input.pdfUrl ?? null,
                pdfDriveFileId: input.pdfDriveFileId ?? null,
                unitKerjaId: input.unitKerjaId ?? null,
                uploadedBy: input.uploadedBy,
            })
            .returning();

        if (input.tags && input.tags.length > 0) {
            await db.insert(documentTag).values(
                input.tags.map((name) => ({
                    documentId: doc.id,
                    name,
                }))
            );
        }

        if (input.authors && input.authors.length > 0) {
            await db.insert(documentAuthor).values(
                input.authors.map((author, index) => ({
                    documentId: doc.id,
                    name: author.name,
                    avatarUrl: author.avatarUrl,
                    order: index,
                }))
            );
        }

        return doc;
    },

    async update(id: string, input: Partial<CreateDocumentInput>) {
        const updateData: Record<string, unknown> = {
            updatedAt: new Date(),
        };

        if (input.title !== undefined) updateData.title = input.title;
        if (input.summary !== undefined) updateData.summary = input.summary;
        if (input.year !== undefined) updateData.year = input.year;
        if (input.coverUrl !== undefined) updateData.coverUrl = input.coverUrl;
        if (input.coverDriveFileId !== undefined) updateData.coverDriveFileId = input.coverDriveFileId;
        if (input.pdfUrl !== undefined) updateData.pdfUrl = input.pdfUrl;
        if (input.pdfDriveFileId !== undefined) updateData.pdfDriveFileId = input.pdfDriveFileId;
        if (input.unitKerjaId !== undefined) updateData.unitKerjaId = input.unitKerjaId;

        const [doc] = await db
            .update(document)
            .set(updateData)
            .where(eq(document.id, id))
            .returning();

        if (!doc) return null;

        if (input.tags !== undefined) {
            await db.delete(documentTag).where(eq(documentTag.documentId, id));
            if (input.tags.length > 0) {
                await db.insert(documentTag).values(
                    input.tags.map((name) => ({
                        documentId: id,
                        name,
                    }))
                );
            }
        }

        if (input.authors !== undefined) {
            await db.delete(documentAuthor).where(eq(documentAuthor.documentId, id));
            if (input.authors.length > 0) {
                await db.insert(documentAuthor).values(
                    input.authors.map((author, index) => ({
                        documentId: id,
                        name: author.name,
                        avatarUrl: author.avatarUrl,
                        order: index,
                    }))
                );
            }
        }

        return doc;
    },

    async delete(id: string) {
        const [doc] = await db.delete(document).where(eq(document.id, id)).returning();
        return doc || null;
    },

    async incrementViews(id: string) {
        await db
            .update(document)
            .set({ viewCount: sql`${document.viewCount} + 1` })
            .where(eq(document.id, id));
    },

    async incrementDownloads(id: string) {
        await db
            .update(document)
            .set({ downloadCount: sql`${document.downloadCount} + 1` })
            .where(eq(document.id, id));
    },
};
