import { Router } from "express";
import { documentService } from "../services/document.service.js";
import { requireAuth, type AuthenticatedUser } from "../middleware/auth.middleware.js";
import { trashDriveFile } from "../lib/google-drive.js";

const router = Router();

function csvEscape(val: unknown): string {
    const str = val === null || val === undefined ? "" : String(val);
    if (/[",\n\r]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
}

// Public: Year summary (for Rekap page & dynamic year filters)
router.get("/years", async (req, res) => {
    try {
        const years = await documentService.getYearSummary();
        res.setHeader(
            "Cache-Control",
            req.headers.cookie ? "private, no-store" : "public, max-age=0, s-maxage=30, stale-while-revalidate=300"
        );
        res.json(years);
    } catch (error) {
        res.status(500).json({ error: "Failed to fetch year summary" });
    }
});

// Public: Export filtered documents to CSV (UTF-8 BOM for Excel)
router.get("/export", async (req, res) => {
    try {
        const { search, unitKerjaId, year, tag, sort } = req.query;

        const rows = await documentService.listAllForExport({
            search: search as string,
            unitKerjaId: unitKerjaId as string,
            year: year ? Number(year) : undefined,
            tag: tag as string,
            sort: sort as "newest" | "oldest",
        });

        const header = [
            "No",
            "Tahun",
            "Judul Policy Paper",
            "Unit Kerja / Bidang",
            "Tim Penyusun",
            "Tags / Tema",
            "Dilihat",
            "Diunduh",
            "Link PDF",
        ];

        const lines = [
            header.map(csvEscape).join(","),
            ...rows.map((row, idx) =>
                [
                    idx + 1,
                    row.year,
                    row.title,
                    row.unitKerjaName || "-",
                    row.authors.join("; "),
                    row.tags.join("; "),
                    row.viewCount,
                    row.downloadCount,
                    row.pdfUrl || "",
                ]
                    .map(csvEscape)
                    .join(",")
            ),
        ];

        const yearSuffix = year ? `_${year}` : "_semua_tahun";
        const fileName = `rekap_policy_paper_balitbangda${yearSuffix}.csv`;

        res.setHeader("Content-Type", "text/csv; charset=utf-8");
        res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
        res.send("\uFEFF" + lines.join("\r\n"));
    } catch (error) {
        console.error("Export CSV error:", error);
        res.status(500).json({ error: "Failed to export documents" });
    }
});

// Public: List documents with pagination, search, and filters
router.get("/", async (req, res) => {
    try {
        const { page, limit, search, unitKerjaId, year, tag, sort } = req.query;

        const result = await documentService.list({
            page: page ? Number(page) : undefined,
            limit: limit ? Number(limit) : undefined,
            search: search as string,
            unitKerjaId: unitKerjaId as string,
            year: year ? Number(year) : undefined,
            tag: tag as string,
            sort: sort as "newest" | "oldest",
        });

        res.setHeader(
            "Cache-Control",
            req.headers.cookie ? "private, no-store" : "public, max-age=0, s-maxage=30, stale-while-revalidate=300"
        );
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: "Failed to fetch documents" });
    }
});

// Public: Get single document by ID (read-only; view tracking is handled via POST /:id/view)
router.get("/:id", async (req, res) => {
    try {
        const doc = await documentService.getById(req.params.id as string);

        if (!doc) {
            res.status(404).json({ error: "Document not found" });
            return;
        }

        res.json(doc);
    } catch (error) {
        res.status(500).json({ error: "Failed to fetch document" });
    }
});

// Public: Track public detail page view (separate from GET so Admin Edit does not inflate views)
router.post("/:id/view", async (req, res) => {
    try {
        const docId = req.params.id as string;
        await documentService.incrementViews(docId);
        res.json({ ok: true });
    } catch (error) {
        res.status(500).json({ error: "Failed to track view" });
    }
});

// Public: Track download
router.post("/:id/download", async (req, res) => {
    try {
        const doc = await documentService.getById(req.params.id as string);

        if (!doc) {
            res.status(404).json({ error: "Document not found" });
            return;
        }

        await documentService.incrementDownloads(req.params.id as string);

        res.json({ pdfUrl: doc.pdfUrl });
    } catch (error) {
        res.status(500).json({ error: "Failed to process download" });
    }
});

// Admin / Admin Bidang: Create document
router.post("/", requireAuth, async (req, res) => {
    try {
        const currentUser = (req as any).user as AuthenticatedUser;
        const {
            title,
            summary,
            year,
            coverUrl,
            coverDriveFileId,
            pdfUrl,
            pdfDriveFileId,
            unitKerjaId,
            tags,
            authors,
        } = req.body;

        if (!title || !year) {
            res.status(400).json({ error: "Judul dan tahun wajib diisi." });
            return;
        }

        // Enforce unitKerjaId for ADMIN_BIDANG
        let resolvedUnitKerjaId: string | null = unitKerjaId || null;
        if (currentUser.role === "ADMIN_BIDANG") {
            if (!currentUser.unitKerjaId) {
                res.status(403).json({
                    error: "Akun Admin Bidang Anda belum dihubungkan ke Unit Kerja. Hubungi Super Admin.",
                });
                return;
            }
            resolvedUnitKerjaId = currentUser.unitKerjaId;
        }

        if (!resolvedUnitKerjaId) {
            res.status(400).json({ error: "Unit Kerja / Bidang wajib dipilih." });
            return;
        }

        if (!pdfUrl || typeof pdfUrl !== "string" || !pdfUrl.trim()) {
            res.status(400).json({ error: "File dokumen PDF wajib diunggah atau diisi link-nya." });
            return;
        }

        const doc = await documentService.create({
            title,
            summary,
            year: Number(year),
            coverUrl: coverUrl || null,
            coverDriveFileId: coverDriveFileId || null,
            pdfUrl: pdfUrl || null,
            pdfDriveFileId: pdfDriveFileId || null,
            unitKerjaId: resolvedUnitKerjaId,
            uploadedBy: currentUser.id,
            tags,
            authors,
        });

        res.status(201).json(doc);
    } catch (error) {
        console.error("Create document error:", error);
        res.status(500).json({ error: "Gagal menyimpan dokumen." });
    }
});

// Admin / Admin Bidang: Update document (with RBAC & Smart Drive Trash)
router.put("/:id", requireAuth, async (req, res) => {
    try {
        const currentUser = (req as any).user as AuthenticatedUser;
        const docId = req.params.id as string;

        const existing = await documentService.getById(docId);
        if (!existing) {
            res.status(404).json({ error: "Dokumen tidak ditemukan." });
            return;
        }

        if (
            currentUser.role === "ADMIN_BIDANG" &&
            existing.unitKerjaId !== currentUser.unitKerjaId
        ) {
            res.status(403).json({
                error: "Anda hanya dapat mengubah dokumen milik Unit Kerja Anda sendiri.",
            });
            return;
        }

        const payload = { ...req.body };
        if (currentUser.role === "ADMIN_BIDANG") {
            payload.unitKerjaId = currentUser.unitKerjaId;
        }
        if (payload.year !== undefined) {
            payload.year = Number(payload.year);
        }

        const finalUnitKerjaId =
            payload.unitKerjaId !== undefined ? payload.unitKerjaId : existing.unitKerjaId;
        const finalPdfUrl = payload.pdfUrl !== undefined ? payload.pdfUrl : existing.pdfUrl;

        if (!finalUnitKerjaId) {
            res.status(400).json({ error: "Unit Kerja / Bidang wajib dipilih." });
            return;
        }
        if (!finalPdfUrl || typeof finalPdfUrl !== "string" || !finalPdfUrl.trim()) {
            res.status(400).json({ error: "File dokumen PDF wajib diunggah atau diisi link-nya." });
            return;
        }

        const updated = await documentService.update(docId, payload);
        if (!updated) {
            res.status(404).json({ error: "Dokumen tidak ditemukan." });
            return;
        }

        // Smart Trash: move replaced system-uploaded Drive files to Trash
        if (
            existing.coverDriveFileId &&
            payload.coverDriveFileId !== undefined &&
            payload.coverDriveFileId !== existing.coverDriveFileId
        ) {
            void trashDriveFile(existing.coverDriveFileId);
        }
        if (
            existing.pdfDriveFileId &&
            payload.pdfDriveFileId !== undefined &&
            payload.pdfDriveFileId !== existing.pdfDriveFileId
        ) {
            void trashDriveFile(existing.pdfDriveFileId);
        }

        res.json(updated);
    } catch (error) {
        console.error("Update document error:", error);
        res.status(500).json({ error: "Gagal memperbarui dokumen." });
    }
});

// Admin / Admin Bidang: Delete document (with RBAC & Smart Drive Trash)
router.delete("/:id", requireAuth, async (req, res) => {
    try {
        const currentUser = (req as any).user as AuthenticatedUser;
        const docId = req.params.id as string;

        const existing = await documentService.getById(docId);
        if (!existing) {
            res.status(404).json({ error: "Dokumen tidak ditemukan." });
            return;
        }

        if (
            currentUser.role === "ADMIN_BIDANG" &&
            existing.unitKerjaId !== currentUser.unitKerjaId
        ) {
            res.status(403).json({
                error: "Anda hanya dapat menghapus dokumen milik Unit Kerja Anda sendiri.",
            });
            return;
        }

        await documentService.delete(docId);

        // Move system-uploaded Drive files to Trash
        if (existing.coverDriveFileId) {
            void trashDriveFile(existing.coverDriveFileId);
        }
        if (existing.pdfDriveFileId) {
            void trashDriveFile(existing.pdfDriveFileId);
        }

        res.json({ message: "Dokumen berhasil dihapus." });
    } catch (error) {
        console.error("Delete document error:", error);
        res.status(500).json({ error: "Gagal menghapus dokumen." });
    }
});

export default router;
