import { api } from './api';

/**
 * Compress an image File/Blob in the browser to maxWidth (default 800px) JPEG/WebP
 * so catalog covers load fast and save Google Drive storage.
 */
export async function compressImageFile(file, { maxWidth = 800, quality = 0.82 } = {}) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        const objectUrl = URL.createObjectURL(file);

        img.onload = () => {
            URL.revokeObjectURL(objectUrl);
            try {
                let { width, height } = img;
                if (width > maxWidth) {
                    height = Math.round((height * maxWidth) / width);
                    width = maxWidth;
                }

                const canvas = document.createElement('canvas');
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, width, height);
                ctx.drawImage(img, 0, 0, width, height);

                canvas.toBlob(
                    (blob) => {
                        if (!blob) {
                            resolve(file);
                            return;
                        }
                        const baseName = (file.name || 'cover').replace(/\.[^.]+$/, '');
                        const compressed = new File([blob], `${baseName}.jpg`, {
                            type: 'image/jpeg',
                        });
                        resolve(compressed);
                    },
                    'image/jpeg',
                    quality
                );
            } catch (err) {
                reject(err);
            }
        };

        img.onerror = () => {
            URL.revokeObjectURL(objectUrl);
            reject(new Error('Gagal membaca gambar untuk kompresi.'));
        };

        img.src = objectUrl;
    });
}

/**
 * Extract page 1 of a local PDF File as a compressed JPEG File (maxWidth 800px).
 * Lazily loads pdfjs-dist so normal catalog pages stay tiny.
 */
export async function extractFirstPageCoverFromPdf(pdfFile, { maxWidth = 800, quality = 0.85 } = {}) {
    const pdfjsLib = await import('pdfjs-dist');
    const workerUrl = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
    pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

    const arrayBuffer = await pdfFile.arrayBuffer();
    const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
    const pdf = await loadingTask.promise;
    const page = await pdf.getPage(1);

    const baseViewport = page.getViewport({ scale: 1 });
    const scale = Math.min(2, maxWidth / baseViewport.width);
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvasContext: ctx, viewport }).promise;

    return new Promise((resolve, reject) => {
        canvas.toBlob(
            (blob) => {
                if (!blob) {
                    reject(new Error('Gagal mengekstrak halaman 1 PDF.'));
                    return;
                }
                const baseName = (pdfFile.name || 'policy-paper').replace(/\.pdf$/i, '');
                resolve(new File([blob], `${baseName}_cover.jpg`, { type: 'image/jpeg' }));
            },
            'image/jpeg',
            quality
        );
    });
}

/**
 * Direct Resumable Upload from browser straight to Google Drive (bypasses Vercel 4.5 MB limit),
 * followed by backend finalize to set public read permission.
 */
export async function uploadFileToGoogleDrive(file, { year, category, onProgress }) {
    const safeYear = Number(year) || new Date().getFullYear();

    // Step 1: Request resumable upload session URL from backend
    const { uploadUrl } = await api.post('/upload/init', {
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        fileSize: file.size,
        year: safeYear,
        category, // "PDF" | "Cover"
    });

    // Step 2: PUT binary directly to Google Drive with progress reporting
    const uploadedMeta = await new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('PUT', uploadUrl, true);
        xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');

        xhr.upload.onprogress = (event) => {
            if (event.lengthComputable && typeof onProgress === 'function') {
                const pct = Math.min(95, Math.round((event.loaded / event.total) * 95));
                onProgress(pct);
            }
        };

        xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) {
                try {
                    const data = JSON.parse(xhr.responseText);
                    resolve(data);
                } catch {
                    reject(new Error('Respons Google Drive tidak valid.'));
                }
            } else {
                reject(new Error(`Upload ke Google Drive gagal (HTTP ${xhr.status}).`));
            }
        };

        xhr.onerror = () => {
            reject(new Error('Koneksi terputus saat mengunggah ke Google Drive.'));
        };

        xhr.send(file);
    });

    if (!uploadedMeta?.id) {
        throw new Error('ID file Google Drive tidak ditemukan setelah upload.');
    }

    // Step 3: Set public read permission on Drive & get canonical URLs
    const finalized = await api.post('/upload/finalize', { fileId: uploadedMeta.id });
    if (typeof onProgress === 'function') onProgress(100);

    return finalized; // { fileId, viewUrl, directImageUrl }
}
