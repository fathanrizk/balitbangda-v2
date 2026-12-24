import { Router } from "express";
import { requireAuth } from "../middleware/auth.middleware.js";
import {
    initDriveResumableUpload,
    isGoogleDriveConfigured,
    makeDriveFilePublic,
    trashDriveFile,
    type DriveCategoryFolder,
} from "../lib/google-drive.js";

const router = Router();

// Check whether Google Drive upload is configured
router.get("/status", requireAuth, (_req, res) => {
    res.json({ googleDriveConfigured: isGoogleDriveConfigured() });
});

// Initiate Direct Resumable Upload session to Google Drive
router.post("/init", requireAuth, async (req, res) => {
    if (!isGoogleDriveConfigured()) {
        res.status(503).json({
            error: "Integrasi Google Drive belum dikonfigurasi. Gunakan opsi input link manual atau lengkapi environment Google Drive.",
        });
        return;
    }

    try {
        const { fileName, mimeType, fileSize, year, category } = req.body as {
            fileName?: string;
            mimeType?: string;
            fileSize?: number;
            year?: number;
            category?: string;
        };

        if (!fileName || typeof fileName !== "string" || !fileName.trim()) {
            res.status(400).json({ error: "Nama file wajib diisi." });
            return;
        }

        const maxBytes = 100 * 1024 * 1024; // 100 MB
        if (fileSize && Number(fileSize) > maxBytes) {
            res.status(400).json({ error: "Ukuran file maksimal 100 MB." });
            return;
        }

        const targetCategory: DriveCategoryFolder = category === "Cover" ? "Cover" : "PDF";
        const targetYear =
            year && Number(year) >= 2000 && Number(year) <= 2100
                ? Number(year)
                : new Date().getFullYear();

        const origin = req.headers.origin || null;

        const { uploadUrl, folderId } = await initDriveResumableUpload({
            fileName: fileName.trim().slice(0, 240),
            mimeType: mimeType || "application/octet-stream",
            fileSize: fileSize ? Number(fileSize) : undefined,
            year: targetYear,
            category: targetCategory,
            origin,
        });

        res.json({ uploadUrl, folderId });
    } catch (error) {
        console.error("Upload init error:", error);
        res.status(500).json({
            error: error instanceof Error ? error.message : "Gagal memulai sesi upload Google Drive.",
        });
    }
});

// Finalize uploaded file: set public read permission and return canonical URLs
router.post("/finalize", requireAuth, async (req, res) => {
    if (!isGoogleDriveConfigured()) {
        res.status(503).json({ error: "Integrasi Google Drive belum dikonfigurasi." });
        return;
    }

    try {
        const { fileId } = req.body as { fileId?: string };
        if (!fileId || typeof fileId !== "string" || !fileId.trim()) {
            res.status(400).json({ error: "fileId wajib diisi." });
            return;
        }

        const cleanId = fileId.trim();
        await makeDriveFilePublic(cleanId);

        res.json({
            fileId: cleanId,
            viewUrl: `https://drive.google.com/file/d/${cleanId}/view`,
            directImageUrl: `https://lh3.googleusercontent.com/d/${cleanId}`,
        });
    } catch (error) {
        console.error("Upload finalize error:", error);
        res.status(500).json({
            error: error instanceof Error ? error.message : "Gagal menyelesaikan upload Google Drive.",
        });
    }
});

// Optional cleanup if user removes a newly uploaded file before saving the document
router.post("/trash", requireAuth, async (req, res) => {
    try {
        const { fileId } = req.body as { fileId?: string };
        if (fileId && typeof fileId === "string") {
            await trashDriveFile(fileId.trim());
        }
        res.json({ ok: true });
    } catch {
        res.json({ ok: true });
    }
});

export default router;
