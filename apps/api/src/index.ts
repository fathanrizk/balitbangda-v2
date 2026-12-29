import "dotenv/config";
import express from "express";
import cors from "cors";

import authRoutes from "./routes/auth.routes.js";
import documentRoutes from "./routes/document.routes.js";
import unitKerjaRoutes from "./routes/unitKerja.routes.js";
import tagRoutes from "./routes/tag.routes.js";
import statsRoutes from "./routes/stats.routes.js";
import uploadRoutes from "./routes/upload.routes.js";
import userRoutes from "./routes/user.routes.js";
import { db } from "./db/index.js";
import { document } from "./db/schema.js";
import { desc } from "drizzle-orm";

const app = express();
const PORT = process.env.PORT || 3001;

// CORS — support multiple origins (comma-separated in env)
const allowedOrigins = (process.env.CORS_ORIGIN || "http://localhost:5174")
    .split(",")
    .map((o) => o.trim());

app.use(
    cors({
        origin: (origin, callback) => {
            if (!origin || allowedOrigins.includes(origin)) {
                callback(null, true);
            } else {
                callback(new Error("Not allowed by CORS"));
            }
        },
        credentials: true,
    })
);
app.use(express.json());

// Routes
app.use(authRoutes); // Better Auth handles /api/auth/*
app.use("/api/documents", documentRoutes);
app.use("/api/unit-kerja", unitKerjaRoutes);
app.use("/api/tags", tagRoutes);
app.use("/api/stats", statsRoutes);
app.use("/api/upload", uploadRoutes);
app.use("/api/users", userRoutes);

// Health check
app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// Public: Dynamic XML Sitemap for Google Search Console (Edge cached 1 hour)
app.get("/api/sitemap.xml", async (_req, res) => {
    try {
        const siteUrl = (
            process.env.SITE_URL ||
            allowedOrigins.find((o) => o.startsWith("https://")) ||
            "https://balitbangdaprov.vercel.app"
        ).replace(/\/+$/, "");

        const docs = await db
            .select({
                id: document.id,
                updatedAt: document.updatedAt,
            })
            .from(document)
            .orderBy(desc(document.year), desc(document.updatedAt));

        const today = new Date().toISOString().split("T")[0];
        const urls = [
            { loc: `${siteUrl}/katalog`, lastmod: today, changefreq: "daily", priority: "1.0" },
            { loc: `${siteUrl}/rekap`, lastmod: today, changefreq: "daily", priority: "0.9" },
            ...docs.map((d) => ({
                loc: `${siteUrl}/katalog/detail/${d.id}`,
                lastmod: d.updatedAt ? new Date(d.updatedAt).toISOString().split("T")[0] : today,
                changefreq: "monthly",
                priority: "0.8",
            })),
        ];

        const xml =
            `<?xml version="1.0" encoding="UTF-8"?>\n` +
            `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
            urls
                .map(
                    (u) =>
                        `  <url>\n` +
                        `    <loc>${u.loc}</loc>\n` +
                        `    <lastmod>${u.lastmod}</lastmod>\n` +
                        `    <changefreq>${u.changefreq}</changefreq>\n` +
                        `    <priority>${u.priority}</priority>\n` +
                        `  </url>`
                )
                .join("\n") +
            `\n</urlset>\n`;

        res.setHeader("Content-Type", "application/xml; charset=utf-8");
        res.setHeader("Cache-Control", "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400");
        res.send(xml);
    } catch (error) {
        console.error("Sitemap generation error:", error);
        res.status(500).send("Failed to generate sitemap");
    }
});

// Only listen when NOT running on Vercel
if (!process.env.VERCEL) {
    app.listen(PORT, () => {
        console.log(`🚀 API server running on http://localhost:${PORT}`);
    });
}

export default app;
