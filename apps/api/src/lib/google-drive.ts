export type DriveCategoryFolder = "PDF" | "Cover";

const DRIVE_API_BASE = "https://www.googleapis.com/drive/v3";
const DRIVE_UPLOAD_BASE = "https://www.googleapis.com/upload/drive/v3";
const OAUTH_TOKEN_URL = "https://oauth2.googleapis.com/token";

let cachedToken: { accessToken: string; expiresAt: number } | null = null;

export function isGoogleDriveConfigured(): boolean {
    return Boolean(
        process.env.GOOGLE_CLIENT_ID &&
        process.env.GOOGLE_CLIENT_SECRET &&
        process.env.GOOGLE_REFRESH_TOKEN &&
        process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID
    );
}

export async function getDriveAccessToken(): Promise<string> {
    if (!isGoogleDriveConfigured()) {
        throw new Error("Integrasi Google Drive belum dikonfigurasi di environment (.env).");
    }

    const now = Date.now();
    if (cachedToken && cachedToken.expiresAt > now + 60_000) {
        return cachedToken.accessToken;
    }

    const res = await fetch(OAUTH_TOKEN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
            client_id: process.env.GOOGLE_CLIENT_ID!,
            client_secret: process.env.GOOGLE_CLIENT_SECRET!,
            refresh_token: process.env.GOOGLE_REFRESH_TOKEN!,
            grant_type: "refresh_token",
        }),
    });

    const data = (await res.json()) as {
        access_token?: string;
        expires_in?: number;
        error_description?: string;
        error?: string;
    };

    if (!res.ok || !data.access_token) {
        throw new Error(
            `Gagal mendapatkan token Google Drive: ${data.error_description || data.error || res.statusText}`
        );
    }

    cachedToken = {
        accessToken: data.access_token,
        expiresAt: now + (data.expires_in ?? 3500) * 1000,
    };

    return data.access_token;
}

function escapeDriveQuery(val: string): string {
    return val.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

async function ensureChildFolder(
    accessToken: string,
    folderName: string,
    parentId: string
): Promise<string> {
    const q = [
        `name = '${escapeDriveQuery(folderName)}'`,
        `mimeType = 'application/vnd.google-apps.folder'`,
        `'${escapeDriveQuery(parentId)}' in parents`,
        `trashed = false`,
    ].join(" and ");

    const searchRes = await fetch(
        `${DRIVE_API_BASE}/files?q=${encodeURIComponent(q)}&fields=files(id,name)&pageSize=1`,
        {
            headers: { Authorization: `Bearer ${accessToken}` },
        }
    );

    if (!searchRes.ok) {
        const errText = await searchRes.text();
        throw new Error(`Gagal mencari folder Google Drive: ${errText}`);
    }

    const searchData = (await searchRes.json()) as { files?: Array<{ id: string }> };
    if (searchData.files && searchData.files.length > 0) {
        return searchData.files[0].id;
    }

    const createRes = await fetch(`${DRIVE_API_BASE}/files?fields=id`, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
        },
        body: JSON.stringify({
            name: folderName,
            mimeType: "application/vnd.google-apps.folder",
            parents: [parentId],
        }),
    });

    if (!createRes.ok) {
        const errText = await createRes.text();
        throw new Error(`Gagal membuat folder '${folderName}' di Google Drive: ${errText}`);
    }

    const created = (await createRes.json()) as { id: string };
    return created.id;
}

/**
 * Ensures folder structure: BALITBANGDA_POLICY_PAPER/<year>/<PDF|Cover>
 */
export async function ensureTargetDriveFolder(
    year: number,
    category: DriveCategoryFolder
): Promise<string> {
    const rootId = process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID!;
    const accessToken = await getDriveAccessToken();
    const yearFolderId = await ensureChildFolder(accessToken, String(year), rootId);
    return ensureChildFolder(accessToken, category, yearFolderId);
}

/**
 * Initiates a Google Drive Direct Resumable Upload session (supports > 4.5 MB on Vercel).
 */
export async function initDriveResumableUpload(params: {
    fileName: string;
    mimeType: string;
    fileSize?: number;
    year: number;
    category: DriveCategoryFolder;
    origin?: string | null;
}): Promise<{ uploadUrl: string; folderId: string }> {
    const accessToken = await getDriveAccessToken();
    const folderId = await ensureTargetDriveFolder(params.year, params.category);

    const headers: Record<string, string> = {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json; charset=UTF-8",
        "X-Upload-Content-Type": params.mimeType || "application/octet-stream",
    };

    if (params.fileSize && params.fileSize > 0) {
        headers["X-Upload-Content-Length"] = String(params.fileSize);
    }
    if (params.origin) {
        headers["Origin"] = params.origin;
    }

    const res = await fetch(
        `${DRIVE_UPLOAD_BASE}/files?uploadType=resumable&fields=id,name,mimeType,size,webViewLink`,
        {
            method: "POST",
            headers,
            body: JSON.stringify({
                name: params.fileName,
                parents: [folderId],
            }),
        }
    );

    const uploadUrl = res.headers.get("location");
    if (!res.ok || !uploadUrl) {
        const errText = await res.text();
        throw new Error(`Gagal memulai sesi upload Google Drive: ${errText}`);
    }

    return { uploadUrl, folderId };
}

/**
 * Sets permission "anyone with link can view" so public catalog covers & PDFs work seamlessly.
 */
export async function makeDriveFilePublic(driveFileId: string): Promise<void> {
    const accessToken = await getDriveAccessToken();
    const res = await fetch(
        `${DRIVE_API_BASE}/files/${encodeURIComponent(driveFileId)}/permissions`,
        {
            method: "POST",
            headers: {
                Authorization: `Bearer ${accessToken}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                role: "reader",
                type: "anyone",
            }),
        }
    );

    if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Gagal mengatur izin publik file Google Drive: ${errText}`);
    }
}

/**
 * Moves a file to Google Drive Trash (recoverable for 30 days).
 */
export async function trashDriveFile(driveFileId: string): Promise<void> {
    if (!isGoogleDriveConfigured() || !driveFileId) return;

    try {
        const accessToken = await getDriveAccessToken();
        await fetch(`${DRIVE_API_BASE}/files/${encodeURIComponent(driveFileId)}`, {
            method: "PATCH",
            headers: {
                Authorization: `Bearer ${accessToken}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({ trashed: true }),
        });
    } catch (err) {
        console.error(`Gagal memindahkan file Drive ${driveFileId} ke Trash:`, err);
    }
}
