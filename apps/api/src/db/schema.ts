import {
    pgTable,
    uuid,
    varchar,
    text,
    integer,
    boolean,
    timestamp,
    index,
} from "drizzle-orm/pg-core";

// ==========================================
// Master Unit Kerja (defined first so user can reference it)
// ==========================================

export const unitKerja = pgTable("unit_kerja", {
    id: uuid("id").defaultRandom().primaryKey(),
    name: varchar("name", { length: 255 }).notNull(),
    code: varchar("code", { length: 50 }).notNull().unique(),
    headName: varchar("head_name", { length: 255 }),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// ==========================================
// Better Auth tables (auto-managed + RBAC fields)
// ==========================================

export const user = pgTable("user", {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull().unique(),
    emailVerified: boolean("email_verified").notNull(),
    image: text("image"),
    role: varchar("role", { length: 30 }).default("SUPER_ADMIN").notNull(), // "SUPER_ADMIN" | "ADMIN_BIDANG"
    unitKerjaId: uuid("unit_kerja_id").references(() => unitKerja.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at").notNull(),
    updatedAt: timestamp("updated_at").notNull(),
});

export const session = pgTable("session", {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at").notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at").notNull(),
    updatedAt: timestamp("updated_at").notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
});

export const account = pgTable("account", {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at"),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at").notNull(),
    updatedAt: timestamp("updated_at").notNull(),
});

export const verification = pgTable("verification", {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at"),
    updatedAt: timestamp("updated_at"),
});

// ==========================================
// Application tables
// ==========================================

export const document = pgTable(
    "document",
    {
        id: uuid("id").defaultRandom().primaryKey(),
        title: varchar("title", { length: 500 }).notNull(),
        summary: text("summary"),
        year: integer("year").notNull(),
        coverUrl: varchar("cover_url", { length: 500 }),
        coverDriveFileId: varchar("cover_drive_file_id", { length: 255 }),
        pdfUrl: varchar("pdf_url", { length: 500 }),
        pdfDriveFileId: varchar("pdf_drive_file_id", { length: 255 }),
        unitKerjaId: uuid("unit_kerja_id").references(() => unitKerja.id),
        viewCount: integer("view_count").default(0).notNull(),
        downloadCount: integer("download_count").default(0).notNull(),
        uploadedBy: text("uploaded_by").references(() => user.id, { onDelete: "set null" }),
        createdAt: timestamp("created_at").defaultNow().notNull(),
        updatedAt: timestamp("updated_at").defaultNow().notNull(),
    },
    (table) => [
        index("idx_document_year").on(table.year),
        index("idx_document_unit_kerja").on(table.unitKerjaId),
        index("idx_document_year_created").on(table.year, table.createdAt),
    ]
);

export const documentTag = pgTable(
    "document_tag",
    {
        id: uuid("id").defaultRandom().primaryKey(),
        documentId: uuid("document_id")
            .notNull()
            .references(() => document.id, { onDelete: "cascade" }),
        name: varchar("name", { length: 100 }).notNull(),
    },
    (table) => [
        index("idx_document_tag_doc_id").on(table.documentId),
        index("idx_document_tag_name").on(table.name),
    ]
);

export const documentAuthor = pgTable(
    "document_author",
    {
        id: uuid("id").defaultRandom().primaryKey(),
        documentId: uuid("document_id")
            .notNull()
            .references(() => document.id, { onDelete: "cascade" }),
        name: varchar("name", { length: 255 }).notNull(),
        avatarUrl: varchar("avatar_url", { length: 500 }),
        order: integer("order").default(0).notNull(),
    },
    (table) => [index("idx_document_author_doc_id").on(table.documentId)]
);
