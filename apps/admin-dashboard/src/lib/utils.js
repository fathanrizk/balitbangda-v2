/**
 * Extract Google Drive File ID from common share/open/uc URLs.
 */
export function extractGoogleDriveFileId(url) {
    if (!url || typeof url !== 'string') return null;

    const fileMatch = url.match(/drive\.google\.com\/file\/d\/([^/?#]+)/);
    if (fileMatch) return fileMatch[1];

    const idMatch = url.match(/(?:drive|docs)\.google\.com\/(?:open|uc)\?.*id=([^&#]+)/);
    if (idMatch) return idMatch[1];

    return null;
}

/**
 * Convert various Google Drive share URLs into a direct-embeddable image URL.
 */
export function toDirectImageUrl(url) {
    if (!url) return url;
    const fileId = extractGoogleDriveFileId(url);
    if (fileId) {
        return `https://lh3.googleusercontent.com/d/${fileId}`;
    }
    return url;
}

/**
 * Convert a Google Drive PDF link (or regular PDF link) into an embeddable preview URL.
 */
export function toPdfPreviewUrl(url) {
    if (!url) return null;
    const fileId = extractGoogleDriveFileId(url);
    if (fileId) {
        return `https://drive.google.com/file/d/${fileId}/preview`;
    }
    return url;
}

/**
 * Convert a Google Drive PDF link into a direct download URL.
 */
export function toPdfDownloadUrl(url) {
    if (!url) return null;
    const fileId = extractGoogleDriveFileId(url);
    if (fileId) {
        return `https://docs.google.com/uc?export=download&id=${fileId}`;
    }
    return url;
}

/**
 * Generate dynamic year options from currentYear + 1 down to 2018.
 */
export function getDynamicYearOptions(minYear = 2018) {
    const maxYear = new Date().getFullYear() + 1;
    const years = [];
    for (let y = maxYear; y >= minYear; y--) {
        years.push(y);
    }
    return years;
}
