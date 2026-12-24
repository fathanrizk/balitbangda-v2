import React, { useEffect } from 'react';
import { toPdfPreviewUrl } from '../lib/utils';

const PdfPreviewModal = ({ isOpen, onClose, title, pdfUrl, onDownload }) => {
    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (e) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isOpen, onClose]);

    if (!isOpen || !pdfUrl) return null;

    const previewUrl = toPdfPreviewUrl(pdfUrl);

    return (
        <div
            className="fixed inset-0 z-[100] bg-slate-900/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
            onClick={onClose}
        >
            <div
                className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-5xl h-[88vh] flex flex-col overflow-hidden"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 bg-slate-50 dark:bg-slate-950">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <span className="material-symbols-outlined text-red-500 shrink-0">
                            picture_as_pdf
                        </span>
                        <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 truncate">
                            {title || 'Pratinjau Dokumen PDF'}
                        </h3>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        {onDownload && (
                            <button
                                type="button"
                                onClick={onDownload}
                                className="px-3 py-1.5 rounded-lg bg-primary text-white text-xs font-bold hover:opacity-90 transition-opacity flex items-center gap-1.5"
                            >
                                <span className="material-symbols-outlined text-sm">download</span>
                                <span className="hidden sm:inline">Unduh</span>
                            </button>
                        )}
                        <a
                            href={pdfUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center gap-1"
                        >
                            <span className="material-symbols-outlined text-sm">open_in_new</span>
                            <span className="hidden sm:inline">Tab Baru</span>
                        </a>
                        <button
                            type="button"
                            onClick={onClose}
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors flex items-center justify-center"
                            title="Tutup (Esc)"
                        >
                            <span className="material-symbols-outlined text-xl">close</span>
                        </button>
                    </div>
                </div>

                {/* Iframe Viewer */}
                <div className="flex-1 bg-slate-100 dark:bg-slate-950 relative">
                    <iframe
                        src={previewUrl}
                        title={title || 'PDF Preview'}
                        className="w-full h-full border-0"
                        allow="autoplay"
                    />
                </div>
            </div>
        </div>
    );
};

export default PdfPreviewModal;
