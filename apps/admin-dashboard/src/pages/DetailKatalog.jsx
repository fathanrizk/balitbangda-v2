import React, { useState, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../lib/api';
import { toDirectImageUrl } from '../lib/utils';
import PdfPreviewModal from '../components/PdfPreviewModal';
import { usePageSeo } from '../lib/seo';

const DetailKatalog = () => {
    const { id } = useParams();
    const [doc, setDoc] = useState(null);
    const [loading, setLoading] = useState(true);
    const [relatedDocs, setRelatedDocs] = useState([]);
    const [downloading, setDownloading] = useState(false);
    const [showPreviewModal, setShowPreviewModal] = useState(false);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [copiedType, setCopiedType] = useState('');

    usePageSeo(
        doc
            ? {
                  title: `${doc.title} (${doc.year}) | Balitbangda Provinsi Lampung`,
                  description:
                      doc.summary ||
                      `Policy Paper tahun ${doc.year} oleh ${doc.unitKerjaName || 'Balitbangda Provinsi Lampung'}: ${doc.title}.`,
                  canonicalPath: `/katalog/detail/${doc.id}`,
                  image: doc.coverUrl ? toDirectImageUrl(doc.coverUrl) : undefined,
                  type: 'article',
                  jsonLd: {
                      '@context': 'https://schema.org',
                      '@type': 'ScholarlyArticle',
                      headline: doc.title,
                      datePublished: String(doc.year),
                      description:
                          doc.summary ||
                          `Policy Paper tahun ${doc.year} — ${doc.unitKerjaName || 'Balitbangda Provinsi Lampung'}.`,
                      author:
                          doc.authors && doc.authors.length > 0
                              ? doc.authors.map((a) => ({ '@type': 'Person', name: a.name }))
                              : {
                                    '@type': 'GovernmentOrganization',
                                    name: doc.unitKerjaName || 'Balitbangda Provinsi Lampung',
                                },
                      publisher: {
                          '@type': 'GovernmentOrganization',
                          name: 'Badan Penelitian dan Pengembangan Daerah Provinsi Lampung',
                          url: 'https://balitbangda.lampungprov.go.id/',
                      },
                      url: `https://balitbangdaprov.vercel.app/katalog/detail/${doc.id}`,
                      ...(doc.coverUrl ? { image: toDirectImageUrl(doc.coverUrl) } : {}),
                  },
                  citation: {
                      title: doc.title,
                      year: doc.year,
                      pdfUrl: doc.pdfUrl,
                      authors: (doc.authors || []).map((a) => a.name),
                  },
              }
            : {
                  title: 'Detail Policy Paper | Balitbangda Provinsi Lampung',
                  canonicalPath: `/katalog/detail/${id}`,
              }
    );

    useEffect(() => {
        setLoading(true);
        api.get(`/documents/${id}`)
            .then((data) => {
                // Track public view once per browser session per document (avoids React StrictMode double count & admin edit inflation)
                const viewedKey = `viewed_doc_${id}`;
                if (!sessionStorage.getItem(viewedKey)) {
                    sessionStorage.setItem(viewedKey, '1');
                    api.post(`/documents/${id}/view`).catch(() => {});
                    setDoc({ ...data, viewCount: (Number(data.viewCount) || 0) + 1 });
                } else {
                    setDoc(data);
                }
                // Fetch related documents
                api.get('/documents', { limit: 4 }).then((res) => {
                    setRelatedDocs(res.data.filter((d) => d.id !== id).slice(0, 4));
                }).catch(console.error);
            })
            .catch(console.error)
            .finally(() => setLoading(false));
    }, [id]);


    const handleDownload = async () => {
        if (!doc?.pdfUrl) {
            alert('File PDF belum tersedia untuk dokumen ini.');
            return;
        }
        setDownloading(true);

        try {
            // Tetap panggil API backend untuk mencatat statistik download
            await api.post(`/documents/${id}/download`);

            // Ekstrak ID File dari URL Google Drive
            let fileId = null;
            const fileMatch = doc.pdfUrl.match(/\/d\/(.+?)\//);
            if (fileMatch) fileId = fileMatch[1];

            if (!fileId) {
                const idMatch = doc.pdfUrl.match(/(?:id=)(.+?)(?:&|$)/);
                if (idMatch) fileId = idMatch[1];
            }

            if (fileId) {
                // Trik: Gunakan URL docs.google.com yang seringkali lebih reliable untuk direct download
                // dibanding drive.google.com yang sering di-redirect ke preview
                const directDownloadUrl = `https://docs.google.com/uc?export=download&id=${fileId}`;

                // Gunakan window.open di tab baru. 
                // Jika file memang public dan tidak kena limit, tab baru akan tertutup otomatis setelah download.
                // Jika file butuh login (karena setting privasi akun/workspace), user bisa login aman di tab baru
                // tanpa merusak (mereplace) halaman web kita saat ini.
                window.open(directDownloadUrl, '_blank');
            } else {
                // Jika pdfUrl bukan link Drive (misal link langsung ke file .pdf)
                const link = document.createElement('a');
                link.href = doc.pdfUrl;
                link.download = doc.title || 'document.pdf';
                link.target = '_blank';
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
            }
        } catch (err) {
            console.error('Gagal mendownload:', err);
            // Fallback
            if (doc?.pdfUrl) window.open(doc.pdfUrl, '_blank');
        } finally {
            // Karena kita tidak tahu pasti kapan iframe selesai memicu download,
            // kita beri visual feedback selama 2.5 detik
            setTimeout(() => setDownloading(false), 2500);
        }
    };

    const handlePreview = () => {
        if (doc?.pdfUrl) {
            setShowPreviewModal(true);
        } else {
            alert('Link PDF tidak tersedia.');
        }
    };

    const handleCopyLink = async () => {
        try {
            await navigator.clipboard.writeText(window.location.href);
            setCopiedType('link');
            setTimeout(() => setCopiedType(''), 2000);
        } catch {
            // fallback
        }
    };

    const handleCopyCitation = async () => {
        if (!doc) return;
        const authorNames =
            doc.authors && doc.authors.length > 0
                ? doc.authors.map((a) => a.name).join(', ')
                : 'Balitbangda Provinsi Lampung';
        const citation = `${authorNames} (${doc.year}). ${doc.title}. ${doc.unitKerjaName ? `${doc.unitKerjaName}, ` : ''}Badan Penelitian dan Pengembangan Daerah Provinsi Lampung. ${window.location.href}`;
        try {
            await navigator.clipboard.writeText(citation);
            setCopiedType('citation');
            setTimeout(() => setCopiedType(''), 2000);
        } catch {
            // fallback
        }
    };

    const handleShareWhatsApp = () => {
        if (!doc) return;
        const text = `Policy Paper Balitbangda Provinsi Lampung (${doc.year}):\n"${doc.title}"\n${window.location.href}`;
        window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-screen bg-background-light dark:bg-background-dark">
                <div className="flex flex-col items-center gap-4">
                    <div className="w-10 h-10 border-4 border-primary/30 border-t-primary rounded-full animate-spin"></div>
                    <p className="text-sm text-slate-500 font-medium">Memuat dokumen...</p>
                </div>
            </div>
        );
    }

    if (!doc) {
        return (
            <div className="flex items-center justify-center min-h-screen bg-background-light dark:bg-background-dark">
                <div className="flex flex-col items-center gap-4">
                    <span className="material-symbols-outlined text-5xl text-slate-300">error</span>
                    <p className="text-slate-500 font-medium">Dokumen tidak ditemukan.</p>
                    <Link to="/katalog" className="text-primary font-bold hover:underline">Kembali ke Katalog</Link>
                </div>
            </div>
        );
    }

    return (
        <div className="relative flex min-h-screen flex-col overflow-x-hidden font-display bg-background-light dark:bg-background-dark text-slate-900 dark:text-slate-100">
            {/* Navbar */}
            <nav className="fixed top-0 left-0 right-0 z-50 backdrop-blur-md bg-white/70 dark:bg-background-dark/70 border-b border-primary/10">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex justify-between items-center h-16">
                        <Link to="/katalog" className="flex items-center gap-3">
                            <div className="size-16 rounded-lg flex items-center justify-center text-white">
                                <img src="/logo_pemprov.png" alt="Logo" className="w-12 h-14" />
                                {/* <span className="material-symbols-outlined text-[18px]">account_balance</span> */}
                            </div>
                            <span className="text-lg font-bold tracking-tight text-primary dark:text-slate-100">Balitbangda Provinsi Lampung</span>
                        </Link>
                        <div className="hidden md:flex items-center gap-8">
                            <Link to="/katalog" className="text-sm font-semibold hover:text-primary transition-colors text-slate-700 dark:text-slate-300">Beranda</Link>
                            <Link to="/rekap" className="text-sm font-semibold hover:text-primary transition-colors text-slate-700 dark:text-slate-300">Rekap Tabel</Link>
                            <a href="https://balitbangda.lampungprov.go.id/" target="_blank" rel="noopener noreferrer" className="text-sm font-semibold hover:text-primary transition-colors text-slate-700 dark:text-slate-300"> Balitbangda</a>
                            <Link to="/admin/login" className="bg-primary text-white px-6 py-2 rounded-lg text-sm font-bold hover:bg-secondary transition-all shadow-lg shadow-primary/20">
                                Login
                            </Link>
                        </div>
                        <button
                            type="button"
                            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                            aria-label="Toggle Menu"
                            className="md:hidden flex items-center p-1"
                        >
                            <span className="material-symbols-outlined text-slate-700 dark:text-slate-300">
                                {mobileMenuOpen ? 'close' : 'menu'}
                            </span>
                        </button>
                    </div>
                </div>
                {mobileMenuOpen && (
                    <div className="md:hidden border-t border-primary/10 bg-white/95 dark:bg-background-dark/95 backdrop-blur-md">
                        <div className="px-4 py-4 flex flex-col gap-3">
                            <Link to="/katalog" onClick={() => setMobileMenuOpen(false)} className="text-sm font-semibold text-slate-700 dark:text-slate-300 hover:text-primary py-2">Beranda</Link>
                            <Link to="/rekap" onClick={() => setMobileMenuOpen(false)} className="text-sm font-semibold text-slate-700 dark:text-slate-300 hover:text-primary py-2">Rekap Tabel</Link>
                            <a href="https://balitbangda.lampungprov.go.id/" target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-slate-700 dark:text-slate-300 hover:text-primary py-2">Balitbangda</a>
                            <Link to="/admin/login" onClick={() => setMobileMenuOpen(false)} className="bg-primary text-white px-6 py-2.5 rounded-lg text-sm font-bold text-center hover:bg-secondary transition-all shadow-lg shadow-primary/20">Login</Link>
                        </div>
                    </div>
                )}
            </nav>

            <main className="max-w-7xl mx-auto w-full px-6 py-6 lg:px-10 flex-1 mt-16">
                {/* Breadcrumbs */}
                <nav className="flex items-center gap-2 mb-4 text-sm text-slate-500 dark:text-slate-400">
                    <Link to="/katalog" className="hover:text-primary dark:hover:text-white transition-colors">Beranda</Link>
                    <span className="material-symbols-outlined text-sm">chevron_right</span>
                    <Link to="/katalog" className="hover:text-primary dark:hover:text-white transition-colors">Katalog</Link>
                    <span className="material-symbols-outlined text-sm">chevron_right</span>
                    <span className="text-primary dark:text-slate-100 font-semibold">Detail Dokumen</span>
                </nav>

                {/* Back Button */}
                <div className="mb-8">
                    <Link to="/katalog" className="flex items-center gap-2 text-primary dark:text-slate-300 font-bold hover:translate-x-[-4px] transition-transform w-fit">
                        <span className="material-symbols-outlined">arrow_back</span>
                        <span>Kembali ke Katalog</span>
                    </Link>
                </div>

                {/* Content Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
                    {/* Left Column: Document Cover */}
                    <div className="lg:col-span-5 flex flex-col gap-6">
                        <div className="relative aspect-[3/4] w-full bg-slate-200 dark:bg-slate-800 rounded-xl overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-700">
                            {doc.coverUrl ? (
                                <img
                                    src={toDirectImageUrl(doc.coverUrl)}
                                    alt={doc.title}
                                    className="absolute inset-0 w-full h-full object-cover"
                                    onError={(e) => { e.target.style.display = 'none'; e.target.parentElement.querySelector('.cover-fallback').style.display = 'flex'; }}
                                />
                            ) : null}
                            <div className={`cover-fallback absolute inset-0 flex-col items-center justify-center text-center p-8 ${doc.coverUrl ? 'hidden' : 'flex'}`} style={{ display: doc.coverUrl ? 'none' : 'flex' }}>
                                <span className="material-symbols-outlined text-6xl text-slate-300 mb-4">description</span>
                                <p className="text-slate-400 font-bold text-sm">Tidak ada cover</p>
                            </div>
                            <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent"></div>
                        </div>
                    </div>

                    {/* Right Column: Metadata & Actions */}
                    <div className="lg:col-span-7 flex flex-col gap-8">
                        <div className="flex flex-col gap-4">
                            <div className="flex flex-wrap gap-2">
                                {(doc.tags || []).map((tag, i) => (
                                    <span key={i} className="px-3 py-1 bg-primary/10 text-primary dark:bg-primary/30 dark:text-slate-100 text-xs font-bold rounded-full uppercase tracking-wider">{tag}</span>
                                ))}
                            </div>
                            <h1 className="text-4xl lg:text-5xl font-black text-slate-900 dark:text-white leading-tight">{doc.title}</h1>
                            <div className="flex flex-col gap-2 border-l-4 border-accent pl-4 mt-2">
                                <p className="text-slate-600 dark:text-slate-400 font-medium flex items-center gap-2">
                                    <span className="material-symbols-outlined text-sm">corporate_fare</span>
                                    Unit Kerja: <span className="text-slate-900 dark:text-slate-200 font-bold">{doc.unitKerjaName || '-'}</span>
                                </p>
                                <p className="text-slate-600 dark:text-slate-400 font-medium flex items-center gap-2">
                                    <span className="material-symbols-outlined text-sm">calendar_today</span>
                                    Tahun Publikasi: <span className="text-slate-900 dark:text-slate-200 font-bold">{doc.year}</span>
                                </p>
                                <p className="text-slate-600 dark:text-slate-400 font-medium flex items-center gap-2">
                                    <span className="material-symbols-outlined text-sm">visibility</span>
                                    Dilihat: <span className="text-slate-900 dark:text-slate-200 font-bold">{Number(doc.viewCount).toLocaleString('id-ID')}</span> kali
                                </p>
                                <p className="text-slate-600 dark:text-slate-400 font-medium flex items-center gap-2">
                                    <span className="material-symbols-outlined text-sm">download</span>
                                    Diunduh: <span className="text-slate-900 dark:text-slate-200 font-bold">{Number(doc.downloadCount).toLocaleString('id-ID')}</span> kali
                                </p>
                            </div>
                        </div>

                        {doc.summary && (
                            <div className="flex flex-col gap-4">
                                <h3 className="text-lg font-bold text-primary dark:text-slate-100">Ringkasan Eksekutif</h3>
                                <p className="text-slate-600 dark:text-slate-400 leading-relaxed text-sm lg:text-base">
                                    {doc.summary}
                                </p>
                            </div>
                        )}

                        {doc.authors && doc.authors.length > 0 && (
                            <div className="flex flex-col gap-4">
                                <h3 className="text-lg font-bold text-primary dark:text-slate-100">Tim Penyusun</h3>
                                <div className="flex flex-wrap gap-4">
                                    {doc.authors.map((author) => (
                                        <div key={author.id} className="flex items-center gap-3 bg-white dark:bg-slate-800 p-2 pr-5 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm">
                                            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                                                <span className="material-symbols-outlined text-primary text-xl">person</span>
                                            </div>
                                            <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">{author.name}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Action Buttons */}
                        <div className="space-y-4 pt-6 border-t border-slate-200 dark:border-slate-800">
                            <div className="flex flex-col sm:flex-row gap-4">
                                <button
                                    onClick={handleDownload}
                                    disabled={downloading || !doc.pdfUrl}
                                    className={`flex-1 flex items-center justify-center gap-3 py-4 rounded-xl font-bold text-lg shadow-lg transition-all ${downloading || !doc.pdfUrl
                                        ? 'bg-slate-300 dark:bg-slate-700 text-slate-500 dark:text-slate-400 cursor-not-allowed shadow-none'
                                        : 'bg-accent hover:brightness-110 text-white shadow-accent/20 hover:scale-[1.02] active:scale-[0.98]'
                                        }`}
                                >
                                    {downloading ? (
                                        <>
                                            <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                                            Memproses...
                                        </>
                                    ) : (
                                        <>
                                            <span className="material-symbols-outlined">download</span>
                                            {doc.pdfUrl ? 'Unduh Dokumen' : 'PDF Belum Tersedia'}
                                        </>
                                    )}
                                </button>
                                <button
                                    onClick={handlePreview}
                                    disabled={!doc.pdfUrl}
                                    className="flex-1 bg-primary hover:brightness-125 text-white flex items-center justify-center gap-3 py-4 rounded-xl font-bold text-lg shadow-lg shadow-primary/20 hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:scale-100"
                                >
                                    <span className="material-symbols-outlined">visibility</span>
                                    Preview Dokumen
                                </button>
                            </div>

                            {/* Share & Citation Utilities */}
                            <div className="flex flex-wrap items-center gap-2 pt-1">
                                <span className="text-xs font-semibold text-slate-400 mr-1">Bagikan / Rujuk:</span>
                                <button
                                    type="button"
                                    onClick={handleCopyLink}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-primary/10 hover:text-primary text-slate-600 dark:text-slate-300 text-xs font-semibold transition-colors"
                                >
                                    <span className="material-symbols-outlined text-sm">{copiedType === 'link' ? 'check' : 'link'}</span>
                                    {copiedType === 'link' ? 'Tautan Tersalin!' : 'Salin Tautan'}
                                </button>
                                <button
                                    type="button"
                                    onClick={handleCopyCitation}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-primary/10 hover:text-primary text-slate-600 dark:text-slate-300 text-xs font-semibold transition-colors"
                                >
                                    <span className="material-symbols-outlined text-sm">{copiedType === 'citation' ? 'check' : 'format_quote'}</span>
                                    {copiedType === 'citation' ? 'Sitasi Tersalin!' : 'Salin Sitasi'}
                                </button>
                                <button
                                    type="button"
                                    onClick={handleShareWhatsApp}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-900/20 hover:bg-emerald-100 text-emerald-700 dark:text-emerald-400 text-xs font-semibold transition-colors"
                                >
                                    <span className="material-symbols-outlined text-sm">share</span>
                                    WhatsApp
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Related Documents Section */}
                {relatedDocs.length > 0 && (
                    <section className="mt-24 mb-12">
                        <div className="flex items-center justify-between mb-8">
                            <h2 className="text-2xl font-black text-primary dark:text-slate-100">Dokumen Terkait</h2>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                            {relatedDocs.map((rDoc) => (
                                <Link key={rDoc.id} to={`/katalog/detail/${rDoc.id}`} className="group bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden hover:shadow-xl transition-all cursor-pointer block">
                                    <div className="aspect-[4/3] bg-slate-200 dark:bg-slate-800 overflow-hidden flex items-center justify-center relative">
                                        {rDoc.coverUrl ? (
                                            <img
                                                src={toDirectImageUrl(rDoc.coverUrl)}
                                                alt={rDoc.title}
                                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                                                onError={(e) => { e.target.style.display = 'none'; e.target.nextSibling.style.display = 'flex'; }}
                                            />
                                        ) : null}
                                        <div className={`items-center justify-center ${rDoc.coverUrl ? 'hidden' : 'flex'}`}>
                                            <span className="material-symbols-outlined text-4xl text-slate-300">description</span>
                                        </div>
                                    </div>
                                    <div className="p-5 flex flex-col gap-2">
                                        <span className="text-[10px] font-bold text-accent uppercase tracking-widest">
                                            {(rDoc.tags || [])[0] || rDoc.unitKerjaName || '-'}
                                        </span>
                                        <h4 className="font-bold text-slate-900 dark:text-slate-100 line-clamp-2">{rDoc.title}</h4>
                                        <p className="text-xs text-slate-500 dark:text-slate-400">Tahun: {rDoc.year}</p>
                                    </div>
                                </Link>
                            ))}
                        </div>
                    </section>
                )}
            </main>

            <footer className="bg-primary text-slate-400 py-12 px-6 lg:px-20 mt-auto border-t border-primary/20">
                <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-8">
                    <div className="flex items-center gap-3">
                        <div className="bg-white/10 p-1.5 rounded-lg text-white">
                            <span className="material-symbols-outlined block text-[18px]">policy</span>
                        </div>
                        <h2 className="text-white text-lg font-bold leading-tight">Katalog Kebijakan</h2>
                    </div>
                    <div className="flex flex-wrap justify-center gap-6 text-sm">
                        <Link className="hover:text-white transition-colors" to="/katalog">Beranda</Link>
                        <Link className="hover:text-white transition-colors" to="/rekap">Rekap Tabel</Link>
                        <a className="hover:text-white transition-colors" href="https://balitbangda.lampungprov.go.id/" target="_blank" rel="noopener noreferrer">Website Balitbangda</a>
                        <a className="hover:text-white transition-colors" href="mailto:balitbangda@lampungprov.go.id">Kontak</a>
                    </div>
                    <p className="text-xs">© {new Date().getFullYear()} Balitbangda Provinsi Lampung. Seluruh Hak Cipta Dilindungi.</p>
                </div>
            </footer>

            <PdfPreviewModal
                isOpen={showPreviewModal}
                onClose={() => setShowPreviewModal(false)}
                title={doc?.title}
                pdfUrl={doc?.pdfUrl}
                onDownload={handleDownload}
            />
        </div>
    );
};

export default DetailKatalog;
