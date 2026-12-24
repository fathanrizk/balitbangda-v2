import type { Request, Response, NextFunction } from "express";
import { auth } from "../auth/index.js";
import { fromNodeHeaders } from "better-auth/node";
import { db } from "../db/index.js";
import { user, unitKerja } from "../db/schema.js";
import { eq } from "drizzle-orm";

export interface AuthenticatedUser {
    id: string;
    name: string;
    email: string;
    role: "SUPER_ADMIN" | "ADMIN_BIDANG";
    unitKerjaId: string | null;
    unitKerjaName: string | null;
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
    try {
        const session = await auth.api.getSession({
            headers: fromNodeHeaders(req.headers),
        });

        if (!session) {
            res.status(401).json({ error: "Unauthorized" });
            return;
        }

        // Load latest role & unitKerja from DB so RBAC changes apply immediately
        const [dbUser] = await db
            .select({
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
                unitKerjaId: user.unitKerjaId,
                unitKerjaName: unitKerja.name,
            })
            .from(user)
            .leftJoin(unitKerja, eq(user.unitKerjaId, unitKerja.id))
            .where(eq(user.id, session.user.id));

        if (!dbUser) {
            res.status(401).json({ error: "User tidak ditemukan" });
            return;
        }

        const role = dbUser.role === "ADMIN_BIDANG" ? "ADMIN_BIDANG" : "SUPER_ADMIN";

        (req as any).session = session.session;
        (req as any).user = {
            id: dbUser.id,
            name: dbUser.name,
            email: dbUser.email,
            role,
            unitKerjaId: dbUser.unitKerjaId,
            unitKerjaName: dbUser.unitKerjaName ?? null,
        } satisfies AuthenticatedUser;

        next();
    } catch (error) {
        res.status(401).json({ error: "Unauthorized" });
    }
}

export function requireSuperAdmin(req: Request, res: Response, next: NextFunction) {
    const currentUser = (req as any).user as AuthenticatedUser | undefined;
    if (!currentUser) {
        res.status(401).json({ error: "Unauthorized" });
        return;
    }
    if (currentUser.role !== "SUPER_ADMIN") {
        res.status(403).json({ error: "Akses ditolak. Fitur ini hanya untuk Super Admin." });
        return;
    }
    next();
}
