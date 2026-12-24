import "dotenv/config";
import { auth } from "../auth/index.js";
import { db } from "./index.js";
import { user } from "./schema.js";
import { eq } from "drizzle-orm";

async function createAdmin() {
    console.log("🔑 Creating Super Admin account...");

    try {
        const result = await auth.api.signUpEmail({
            body: {
                name: "Super Admin",
                email: "admin@admin.com",
                password: "12345678",
            },
        });

        if (result?.user?.id) {
            await db
                .update(user)
                .set({ role: "SUPER_ADMIN", unitKerjaId: null })
                .where(eq(user.id, result.user.id));
        }

        console.log("✅ Super Admin account created successfully!");
        console.log("   Role:     SUPER_ADMIN");
        console.log("   Email:    admin@admin.com");
        console.log("   Password: 12345678 (segera ganti setelah login)");
    } catch (error: any) {
        if (error?.message?.includes("already") || error?.body?.message?.includes("already")) {
            console.log("ℹ️  Admin account already exists.");
        } else {
            console.error("❌ Failed to create admin:", error?.message || error);
        }
    }

    process.exit(0);
}

createAdmin();
