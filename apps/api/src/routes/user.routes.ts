import { Router } from "express";
import { db } from "../db/index.js";
import { user, unitKerja } from "../db/schema.js";
import { desc, eq } from "drizzle-orm";
import { auth } from "../auth/index.js";
import {
    requireAuth,
    requireSuperAdmin,
    type AuthenticatedUser,
} from "../middleware/auth.middleware.js";
import { isGoogleDriveConfigured } from "../lib/google-drive.js";

const router = Router();

// Authenticated: Get current user profile + role + Drive status
router.get("/me", requireAuth, (req, res) => {
    const currentUser = (req as any).user as AuthenticatedUser;
    res.json({
        ...currentUser,
        googleDriveConfigured: isGoogleDriveConfigured(),
    });
});

// Super Admin: List all users
router.get("/", requireAuth, requireSuperAdmin, async (_req, res) => {
    try {
        const users = await db
            .select({
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
                unitKerjaId: user.unitKerjaId,
                unitKerjaName: unitKerja.name,
                createdAt: user.createdAt,
            })
            .from(user)
            .leftJoin(unitKerja, eq(user.unitKerjaId, unitKerja.id))
            .orderBy(desc(user.createdAt));

        res.json(users);
    } catch (error) {
        console.error("List users error:", error);
        res.status(500).json({ error: "Gagal memuat daftar pengguna." });
    }
});

// Super Admin: Create new user (Super Admin or Admin Bidang)
router.post("/", requireAuth, requireSuperAdmin, async (req, res) => {
    try {
        const { name, email, password, role, unitKerjaId } = req.body as {
            name?: string;
            email?: string;
            password?: string;
            role?: string;
            unitKerjaId?: string | null;
        };

        if (!name?.trim() || !email?.trim() || !password || password.length < 8) {
            res.status(400).json({
                error: "Nama, email, dan password (minimal 8 karakter) wajib diisi.",
            });
            return;
        }

        const resolvedRole = role === "ADMIN_BIDANG" ? "ADMIN_BIDANG" : "SUPER_ADMIN";
        if (resolvedRole === "ADMIN_BIDANG" && !unitKerjaId) {
            res.status(400).json({
                error: "Admin Bidang wajib dihubungkan ke salah satu Unit Kerja / Bidang.",
            });
            return;
        }

        const created = await auth.api.signUpEmail({
            body: {
                name: name.trim(),
                email: email.trim().toLowerCase(),
                password,
            },
        });

        if (!created?.user?.id) {
            res.status(500).json({ error: "Gagal membuat akun pengguna." });
            return;
        }

        await db
            .update(user)
            .set({
                role: resolvedRole,
                unitKerjaId: resolvedRole === "ADMIN_BIDANG" ? unitKerjaId || null : null,
                updatedAt: new Date(),
            })
            .where(eq(user.id, created.user.id));

        const [saved] = await db
            .select({
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
                unitKerjaId: user.unitKerjaId,
                unitKerjaName: unitKerja.name,
                createdAt: user.createdAt,
            })
            .from(user)
            .leftJoin(unitKerja, eq(user.unitKerjaId, unitKerja.id))
            .where(eq(user.id, created.user.id));

        res.status(201).json(saved);
    } catch (error: any) {
        const msg = error?.body?.message || error?.message || "";
        if (msg.toLowerCase().includes("already") || msg.toLowerCase().includes("exist")) {
            res.status(409).json({ error: "Email tersebut sudah terdaftar." });
            return;
        }
        console.error("Create user error:", error);
        res.status(500).json({ error: msg || "Gagal membuat akun pengguna." });
    }
});

// Super Admin: Update user role / name / unit kerja
router.put("/:id", requireAuth, requireSuperAdmin, async (req, res) => {
    try {
        const currentUser = (req as any).user as AuthenticatedUser;
        const targetId = req.params.id as string;
        const { name, role, unitKerjaId } = req.body as {
            name?: string;
            role?: string;
            unitKerjaId?: string | null;
        };

        const resolvedRole = role === "ADMIN_BIDANG" ? "ADMIN_BIDANG" : "SUPER_ADMIN";

        if (targetId === currentUser.id && resolvedRole !== "SUPER_ADMIN") {
            res.status(400).json({
                error: "Anda tidak dapat menurunkan role akun Anda sendiri.",
            });
            return;
        }

        if (resolvedRole === "ADMIN_BIDANG" && !unitKerjaId) {
            res.status(400).json({
                error: "Admin Bidang wajib dihubungkan ke salah satu Unit Kerja / Bidang.",
            });
            return;
        }

        const [updated] = await db
            .update(user)
            .set({
                ...(name?.trim() ? { name: name.trim() } : {}),
                role: resolvedRole,
                unitKerjaId: resolvedRole === "ADMIN_BIDANG" ? unitKerjaId || null : null,
                updatedAt: new Date(),
            })
            .where(eq(user.id, targetId))
            .returning();

        if (!updated) {
            res.status(404).json({ error: "Pengguna tidak ditemukan." });
            return;
        }

        res.json(updated);
    } catch (error) {
        console.error("Update user error:", error);
        res.status(500).json({ error: "Gagal memperbarui pengguna." });
    }
});

// Super Admin: Delete user
router.delete("/:id", requireAuth, requireSuperAdmin, async (req, res) => {
    try {
        const currentUser = (req as any).user as AuthenticatedUser;
        const targetId = req.params.id as string;

        if (targetId === currentUser.id) {
            res.status(400).json({ error: "Anda tidak dapat menghapus akun Anda sendiri." });
            return;
        }

        const [deleted] = await db.delete(user).where(eq(user.id, targetId)).returning();
        if (!deleted) {
            res.status(404).json({ error: "Pengguna tidak ditemukan." });
            return;
        }

        res.json({ message: "Pengguna berhasil dihapus." });
    } catch (error) {
        console.error("Delete user error:", error);
        res.status(500).json({ error: "Gagal menghapus pengguna." });
    }
});

export default router;
