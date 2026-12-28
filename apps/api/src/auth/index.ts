import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "../db/index.js";
import * as schema from "../db/schema.js";

const isProduction = process.env.VERCEL === "1" || process.env.NODE_ENV === "production";

export const auth = betterAuth({
    database: drizzleAdapter(db, {
        provider: "pg",
        schema: {
            user: schema.user,
            session: schema.session,
            account: schema.account,
            verification: schema.verification,
        },
    }),
    emailAndPassword: {
        enabled: true,
    },
    user: {
        additionalFields: {
            role: {
                type: "string",
                required: false,
                defaultValue: "SUPER_ADMIN",
                input: false,
            },
            unitKerjaId: {
                type: "string",
                required: false,
                input: false,
            },
        },
    },
    trustedOrigins: [
        ...(process.env.CORS_ORIGIN || "http://localhost:5174")
            .split(",")
            .map((o) => o.trim())
            .filter(Boolean),
        ...(process.env.BETTER_AUTH_URL ? [process.env.BETTER_AUTH_URL.trim()] : []),
    ],
    advanced: {
        // Frontend proxies /api/* same-origin via Vercel rewrites, so cookies are first-party.
        // Do NOT enable crossSubDomainCookies on .vercel.app (Public Suffix List rejects it on mobile).
        crossSubDomainCookies: {
            enabled: false,
        },
        defaultCookieAttributes: {
            sameSite: "lax",
            secure: isProduction,
        },
    },
});
