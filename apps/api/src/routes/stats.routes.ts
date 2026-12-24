import { Router } from "express";
import { statsService } from "../services/stats.service.js";
import { requireAuth, type AuthenticatedUser } from "../middleware/auth.middleware.js";

const router = Router();

// Admin: Get dashboard statistics (scoped to unitKerja for ADMIN_BIDANG)
router.get("/", requireAuth, async (req, res) => {
    try {
        const currentUser = (req as any).user as AuthenticatedUser;
        const scopedUnitKerjaId =
            currentUser.role === "ADMIN_BIDANG" ? currentUser.unitKerjaId : null;
        const stats = await statsService.getDashboardStats(scopedUnitKerjaId);
        res.json(stats);
    } catch (error) {
        res.status(500).json({ error: "Failed to fetch stats" });
    }
});

export default router;
