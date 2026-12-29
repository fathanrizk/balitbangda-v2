import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { api, API_BASE } from '../lib/api';
import { toPdfDownloadUrl } from '../lib/utils';
import PdfPreviewModal from '../components/PdfPreviewModal';
import { usePageSeo } from '../lib/seo';

const RekapKajian = () => {
    usePageSeo({
        title: 'Rekap Tabel Policy Paper — Balitbangda Provinsi Lampung',
        description:
            'Daftar dan rekapitulasi lengkap Policy Paper Balitbangda Provinsi Lampung per tahun dan bidang, dilengkapi unduh rekap PDF dan CSV/Excel.',
        canonicalPath: '/rekap',
    });

    const [documents, setDocuments] = useState([]);
    const [pagination, setPagination] = useState({ page: 1, limit: 25, total: 0, totalPages: 0 });
    const [loading, setLoading] = useState(true);
    const [unitKerjaList, setUnitKerjaList] = useState([]);
    const [yearSummary, setYearSummary] = useState([]);

    const [search, setSearch] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [selectedYear, setSelectedYear] = useState('');
    const [selectedUnitKerja, setSelectedUnitKerja] = useState('');
    const [sort, setSort] = useState('newest');
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    // PDF Modal state
    const [previewDoc, setPreviewDoc] = useState(null);
    const [exportingPdf, setExportingPdf] = useState(false);

    useEffect(() => {
        api.get('/unit-kerja').then(setUnitKerjaList).catch(console.error);
        api.get('/documents/years').then(setYearSummary).catch(console.error);
    }, []);

    useEffect(() => {
        const timer = setTimeout(() => setDebouncedSearch(search.trim()), 350);
        return () => clearTimeout(timer);
    }, [search]);

    const fetchDocuments = useCallback(
        async (page = 1) => {
            setLoading(true);
            try {
                const res = await api.get('/documents', {
                    page,
                    limit: 25,
                    search: debouncedSearch || undefined,
                    unitKerjaId: selectedUnitKerja || undefined,
                    year: selectedYear || undefined,
                    sort,
                });
                setDocuments(res.data || []);
                setPagination(res.pagination || { page: 1, limit: 25, total: 0, totalPages: 0 });
            } catch (err) {
                console.error('Failed to fetch rekap documents:', err);
            } finally {
                setLoading(false);
            }
        },
        [debouncedSearch, selectedUnitKerja, selectedYear, sort]
    );

    useEffect(() => {
        fetchDocuments(1);
    }, [fetchDocuments]);

    const handleDownloadCsv = () => {
        const params = new URLSearchParams();
        if (debouncedSearch) params.set('search', debouncedSearch);
        if (selectedUnitKerja) params.set('unitKerjaId', selectedUnitKerja);
        if (selectedYear) params.set('year', selectedYear);
        if (sort) params.set('sort', sort);
        const qs = params.toString();
        window.open(`${API_BASE}/documents/export${qs ? `?${qs}` : ''}`, '_blank');
    };

    const handleDownloadRekapPdf = async () => {
        setExportingPdf(true);
        try {
            const res = await api.get('/documents', {
                page: 1,
                limit: 500,
                search: debouncedSearch || undefined,
                unitKerjaId: selectedUnitKerja || undefined,
                year: selectedYear || undefined,
                sort,
            });
            const allDocs = res.data || [];
            if (allDocs.length === 0) {
                alert('Tidak ada data kajian untuk diunduh sebagai PDF.');
                return;
            }
            const unitKerjaName =
                unitKerjaList.find((u) => u.id === selectedUnitKerja)?.name || '';
            const { downloadRekapPdf } = await import('../lib/rekapPdf');
            downloadRekapPdf({
                documents: allDocs,
                selectedYear,
                unitKerjaName,
                sort,
            });
        } catch (err) {
            console.error('Failed to export rekap PDF:', err);
            alert('Gagal membuat file PDF rekap. Silakan coba lagi.');
        } finally {
            setExportingPdf(false);
        }
    };

    const handleDownloadPdf = async (doc) => {
        if (!doc?.pdfUrl) return;
        try {
            await api.post(`/documents/${doc.id}/download`);
        } catch {
            // non-fatal
        }
        const downloadUrl = toPdfDownloadUrl(doc.pdfUrl);
        window.open(downloadUrl, '_blank');
    };

    const totalAllYears = yearSummary.reduce((acc, item) => acc + item.count, 0);

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-background-dark font-display text-slate-900 dark:text-slate-100">
            {/* Navbar */}
            <nav className="fixed top-0 left-0 right-0 z-50 backdrop-blur-md bg-white/80 dark:bg-background-dark/80 border-b border-primary/10">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex justify-between items-center h-16">
                        <Link to="/katalog" className="flex items-center gap-3">
                            <div className="size-16 rounded-lg flex items-center justify-center text-white">
                                <img src="/logo_pemprov.png" alt="Logo" className="w-12 h-14" />
                            </div>
                            <span className="text-lg font-bold tracking-tight text-primary dark:text-slate-100">
                                Balitbangda Provinsi Lampung
                            </span>
                        </Link>
                        <div className="hidden md:flex items-center gap-8">
                            <Link
                                to="/katalog"
                                className="text-sm font-semibold hover:text-primary transition-colors text-slate-700 dark:text-slate-300"
                            >
                                Beranda
                            </Link>
                            <Link
                                to="/rekap"
                                className="text-sm font-bold text-primary border-b-2 border-primary py-1"
                            >
                                Rekap Tabel
                            </Link>
                            <a
                                href="https://balitbangda.lampungprov.go.id/"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-sm font-semibold hover:text-primary transition-colors text-slate-700 dark:text-slate-300"
                            >
                                Balitbangda
                            </a>
                            <Link
                                to="/admin/login"
                                className="bg-primary text-white px-6 py-2 rounded-lg text-sm font-bold hover:bg-secondary transition-all shadow-lg shadow-primary/20"
                            >
                                Login
                            </Link>
                        </div>
                        <button
                            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                            className="md:hidden flex items-center p-1"
                        >
                            <span className="material-symbols-outlined text-slate-700 dark:text-slate-300">
                                {mobileMenuOpen ? 'close' : 'menu'}
                            </span>
                        </button>
                    </div>
                </div>
                {mobileMenuOpen && (
                    <div className="md:hidden bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800 px-4 py-4 space-y-3">
                        <Link to="/katalog" className="block text-sm font-semibold text-slate-700">
                            Beranda
                        </Link>
                        <Link to="/rekap" className="block text-sm font-bold text-primary">
                            Rekap Tabel
                        </Link>
                        <a
                            href="https://balitbangda.lampungprov.go.id/"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block text-sm font-semibold text-slate-700"
                        >
                            Balitbangda
                        </a>
                        <Link
                            to="/admin/login"
                            className="block w-full text-center bg-primary text-white py-2 rounded-lg text-sm font-bold"
                        >
                            Login
                        </Link>
                    </div>
                )}
            </nav>

            {/* Main Content */}
            <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 pb-16">
                {/* Header & Export */}
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
                    <div>
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary bg-primary/10 px-3 py-1 rounded-full mb-2">
                            <span className="material-symbols-outlined text-sm">table_chart</span>
                            Rekapitulasi Cepat
                        </span>
                        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                            Daftar & Rekap Judul Policy Paper
                        </h1>
                        <p className="text-sm text-slate-500 mt-1">
                            Tampilan tabel ringkas untuk melihat, memfilter per tahun/bidang, dan mengunduh daftar kajian.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        <button
                            type="button"
                            onClick={handleDownloadRekapPdf}
                            disabled={exportingPdf || loading || pagination.total === 0}
                            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-bold shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            <span className="material-symbols-outlined text-lg">
                                {exportingPdf ? 'hourglass_empty' : 'picture_as_pdf'}
                            </span>
                            {exportingPdf ? 'Menyiapkan PDF...' : 'Unduh Rekap PDF'}
                        </button>
                        <button
                            type="button"
                            onClick={handleDownloadCsv}
                            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow-sm transition-colors"
                        >
                            <span className="material-symbols-outlined text-lg">download</span>
                            Unduh CSV / Excel
                        </button>
                    </div>
                </div>

                {/* Year Quick Filter Chips */}
                {yearSummary.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 mb-5">
                        <button
                            type="button"
                            onClick={() => setSelectedYear('')}
                            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors border ${
                                selectedYear === ''
                                    ? 'bg-primary text-white border-primary shadow-sm'
                                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-primary/40'
                            }`}
                        >
                            Semua Tahun ({totalAllYears})
                        </button>
                        {yearSummary.map((item) => (
                            <button
                                key={item.year}
                                type="button"
                                onClick={() => setSelectedYear(String(item.year))}
                                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors border ${
                                    selectedYear === String(item.year)
                                        ? 'bg-primary text-white border-primary shadow-sm'
                                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-primary/40'
                                }`}
                            >
                                {item.year} ({item.count})
                            </button>
                        ))}
                    </div>
                )}

                {/* Filter Bar */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 mb-6 shadow-sm">
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                        <div className="md:col-span-5 relative">
                            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-lg">
                                search
                            </span>
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Cari judul policy paper..."
                                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm outline-none focus:border-primary"
                            />
                        </div>
                        <div className="md:col-span-4">
                            <select
                                value={selectedUnitKerja}
                                onChange={(e) => setSelectedUnitKerja(e.target.value)}
                                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm outline-none focus:border-primary"
                            >
                                <option value="">Semua Unit Kerja / Bidang</option>
                                {unitKerjaList.map((uk) => (
                                    <option key={uk.id} value={uk.id}>
                                        {uk.name}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div className="md:col-span-3">
                            <select
                                value={sort}
                                onChange={(e) => setSort(e.target.value)}
                                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm outline-none focus:border-primary"
                            >
                                <option value="newest">Urutkan: Terbaru</option>
                                <option value="oldest">Urutkan: Terlama</option>
                            </select>
                        </div>
                    </div>
                </div>

                {/* Result Counter */}
                <div className="flex items-center justify-between text-xs text-slate-500 mb-3 px-1">
                    <span>
                        Menampilkan <strong className="text-slate-800 dark:text-white">{pagination.total}</strong> judul kajian
                        {selectedYear ? ` pada tahun ${selectedYear}` : ''}
                    </span>
                    {(search || selectedYear || selectedUnitKerja) && (
                        <button
                            type="button"
                            onClick={() => {
                                setSearch('');
                                setSelectedYear('');
                                setSelectedUnitKerja('');
                            }}
                            className="text-primary font-bold hover:underline"
                        >
                            Reset Filter
                        </button>
                    )}
                </div>

                {/* Minimalist Table (Desktop) & Card List (Mobile) */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
                    {/* Mobile Card List (< md) */}
                    <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
                        {loading ? (
                            <div className="px-4 py-12 flex flex-col items-center gap-3">
                                <div className="w-7 h-7 border-3 border-primary/30 border-t-primary rounded-full animate-spin"></div>
                                <span className="text-xs text-slate-400">Memuat daftar kajian...</span>
                            </div>
                        ) : documents.length === 0 ? (
                            <div className="px-4 py-12 flex flex-col items-center gap-2 text-slate-400">
                                <span className="material-symbols-outlined text-4xl">search_off</span>
                                <span className="text-sm">Tidak ada kajian yang sesuai filter.</span>
                            </div>
                        ) : (
                            documents.map((doc, index) => (
                                <div key={doc.id} className="p-4 space-y-2.5">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-xs font-semibold text-slate-400">
                                            #{(pagination.page - 1) * pagination.limit + index + 1}
                                        </span>
                                        <span className="inline-flex px-2.5 py-0.5 rounded-md text-xs font-bold bg-primary/10 text-primary">
                                            {doc.year}
                                        </span>
                                    </div>
                                    <Link
                                        to={`/katalog/detail/${doc.id}`}
                                        className="block text-sm font-bold text-slate-800 dark:text-slate-100 hover:text-primary leading-snug"
                                    >
                                        {doc.title}
                                    </Link>
                                    <p className="text-xs text-slate-500 dark:text-slate-400">
                                        {doc.unitKerjaName || '-'}
                                    </p>
                                    {doc.authors && doc.authors.length > 0 && (
                                        <p className="text-[11px] text-slate-400">
                                            Penyusun: {doc.authors.map((a) => a.name).join(', ')}
                                        </p>
                                    )}
                                    <div className="flex items-center gap-2 pt-1.5">
                                        {doc.pdfUrl && (
                                            <>
                                                <button
                                                    type="button"
                                                    onClick={() => setPreviewDoc(doc)}
                                                    className="flex-1 py-2 px-2.5 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100 text-xs font-bold flex items-center justify-center gap-1 transition-colors"
                                                >
                                                    <span className="material-symbols-outlined text-base">visibility</span>
                                                    Preview
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDownloadPdf(doc)}
                                                    className="flex-1 py-2 px-2.5 rounded-lg bg-emerald-50 text-emerald-600 hover:bg-emerald-100 text-xs font-bold flex items-center justify-center gap-1 transition-colors"
                                                >
                                                    <span className="material-symbols-outlined text-base">download</span>
                                                    Unduh
                                                </button>
                                            </>
                                        )}
                                        <Link
                                            to={`/katalog/detail/${doc.id}`}
                                            className="py-2 px-3 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 text-xs font-bold flex items-center justify-center gap-1 transition-colors"
                                        >
                                            <span className="material-symbols-outlined text-base">open_in_new</span>
                                            Detail
                                        </Link>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>

                    {/* Desktop Table (>= md) */}
                    <div className="hidden md:block overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800">
                                    <th className="px-4 py-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 w-12 text-center">
                                        No
                                    </th>
                                    <th className="px-4 py-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 w-20 text-center">
                                        Tahun
                                    </th>
                                    <th className="px-4 py-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                        Judul Policy Paper
                                    </th>
                                    <th className="px-4 py-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                        Unit Kerja / Bidang
                                    </th>
                                    <th className="px-4 py-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                        Tim Penyusun
                                    </th>
                                    <th className="px-4 py-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 text-right w-36">
                                        Aksi
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {loading ? (
                                    <tr>
                                        <td colSpan="6" className="px-6 py-14 text-center">
                                            <div className="flex flex-col items-center gap-3">
                                                <div className="w-7 h-7 border-3 border-primary/30 border-t-primary rounded-full animate-spin"></div>
                                                <span className="text-xs text-slate-400">Memuat daftar kajian...</span>
                                            </div>
                                        </td>
                                    </tr>
                                ) : documents.length === 0 ? (
                                    <tr>
                                        <td colSpan="6" className="px-6 py-14 text-center">
                                            <div className="flex flex-col items-center gap-2 text-slate-400">
                                                <span className="material-symbols-outlined text-4xl">search_off</span>
                                                <span className="text-sm">Tidak ada kajian yang sesuai filter.</span>
                                            </div>
                                        </td>
                                    </tr>
                                ) : (
                                    documents.map((doc, index) => (
                                        <tr
                                            key={doc.id}
                                            className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                                        >
                                            <td className="px-4 py-3.5 text-xs font-semibold text-slate-400 text-center">
                                                {(pagination.page - 1) * pagination.limit + index + 1}
                                            </td>
                                            <td className="px-4 py-3.5 text-center">
                                                <span className="inline-flex px-2.5 py-0.5 rounded-md text-xs font-bold bg-primary/10 text-primary">
                                                    {doc.year}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3.5">
                                                <Link
                                                    to={`/katalog/detail/${doc.id}`}
                                                    className="text-sm font-bold text-slate-800 dark:text-slate-100 hover:text-primary transition-colors line-clamp-2"
                                                >
                                                    {doc.title}
                                                </Link>
                                                {doc.tags && doc.tags.length > 0 && (
                                                    <div className="flex flex-wrap gap-1 mt-1">
                                                        {doc.tags.slice(0, 3).map((tag, i) => (
                                                            <span
                                                                key={i}
                                                                className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500"
                                                            >
                                                                {tag}
                                                            </span>
                                                        ))}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-400">
                                                {doc.unitKerjaName || '-'}
                                            </td>
                                            <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-400">
                                                {doc.authors && doc.authors.length > 0
                                                    ? doc.authors.map((a) => a.name).join(', ')
                                                    : '-'}
                                            </td>
                                            <td className="px-4 py-3.5 text-right">
                                                <div className="flex items-center justify-end gap-1.5">
                                                    {doc.pdfUrl && (
                                                        <>
                                                            <button
                                                                type="button"
                                                                onClick={() => setPreviewDoc(doc)}
                                                                className="p-1.5 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100 transition-colors"
                                                                title="Pratinjau PDF"
                                                            >
                                                                <span className="material-symbols-outlined text-[18px]">
                                                                    visibility
                                                                </span>
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleDownloadPdf(doc)}
                                                                className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600 hover:bg-emerald-100 transition-colors"
                                                                title="Unduh PDF"
                                                            >
                                                                <span className="material-symbols-outlined text-[18px]">
                                                                    download
                                                                </span>
                                                            </button>
                                                        </>
                                                    )}
                                                    <Link
                                                        to={`/katalog/detail/${doc.id}`}
                                                        className="p-1.5 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 transition-colors"
                                                        title="Detail Dokumen"
                                                    >
                                                        <span className="material-symbols-outlined text-[18px]">
                                                            open_in_new
                                                        </span>
                                                    </Link>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Pagination */}
                    {pagination.totalPages > 1 && (
                        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
                            <span>
                                Halaman <strong>{pagination.page}</strong> dari{' '}
                                <strong>{pagination.totalPages}</strong>
                            </span>
                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    disabled={pagination.page <= 1}
                                    onClick={() => fetchDocuments(pagination.page - 1)}
                                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold disabled:opacity-40 hover:bg-slate-50"
                                >
                                    Sebelumnya
                                </button>
                                <button
                                    type="button"
                                    disabled={pagination.page >= pagination.totalPages}
                                    onClick={() => fetchDocuments(pagination.page + 1)}
                                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold disabled:opacity-40 hover:bg-slate-50"
                                >
                                    Berikutnya
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </main>

            <PdfPreviewModal
                isOpen={Boolean(previewDoc)}
                onClose={() => setPreviewDoc(null)}
                title={previewDoc?.title}
                pdfUrl={previewDoc?.pdfUrl}
                onDownload={() => handleDownloadPdf(previewDoc)}
            />
        </div>
    );
};

export default RekapKajian;
