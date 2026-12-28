import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../lib/api';
import { getDynamicYearOptions, toDirectImageUrl } from '../lib/utils';
import {
    compressImageFile,
    extractFirstPageCoverFromPdf,
    uploadFileToGoogleDrive,
} from '../lib/upload';
import { useCurrentUser } from '../context/UserContext';

const TambahDokumen = () => {
    const navigate = useNavigate();
    const { id } = useParams();
    const isEditMode = Boolean(id);
    const { user } = useCurrentUser();

    const isAdminBidang = user?.role === 'ADMIN_BIDANG';
    const driveConfigured = Boolean(user?.googleDriveConfigured);

    const [unitKerjaList, setUnitKerjaList] = useState([]);
    const [loading, setLoading] = useState(false);
    const [fetching, setFetching] = useState(!!id);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState(false);

    const [form, setForm] = useState({
        title: '',
        unitKerjaId: '',
        year: String(new Date().getFullYear()),
        summary: '',
        coverUrl: '',
        coverDriveFileId: '',
        pdfUrl: '',
        pdfDriveFileId: '',
    });

    const [tags, setTags] = useState([]);
    const [tagInput, setTagInput] = useState('');
    const [authors, setAuthors] = useState(['']);

    // Upload modes: 'upload' | 'link'
    const [pdfMode, setPdfMode] = useState('upload');
    const [coverMode, setCoverMode] = useState('upload');

    // Upload progress & pending local files (uploaded only on "Simpan Dokumen" to prevent orphan Drive files)
    const [pendingPdfFile, setPendingPdfFile] = useState(null);
    const [pdfUploading, setPdfUploading] = useState(false);
    const [pdfProgress, setPdfProgress] = useState(0);

    const [pendingCoverFile, setPendingCoverFile] = useState(null);
    const [pendingCoverPreviewUrl, setPendingCoverPreviewUrl] = useState('');
    const [coverUploading, setCoverUploading] = useState(false);
    const [coverProgress, setCoverProgress] = useState(0);
    const [extractingCover, setExtractingCover] = useState(false);

    // Drag & drop hover states
    const [pdfDragging, setPdfDragging] = useState(false);
    const [coverDragging, setCoverDragging] = useState(false);

    const pdfInputRef = useRef(null);
    const coverInputRef = useRef(null);

    // Manage object URL lifecycle for local cover preview
    useEffect(() => {
        if (!pendingCoverFile) {
            setPendingCoverPreviewUrl('');
            return;
        }
        const objectUrl = URL.createObjectURL(pendingCoverFile);
        setPendingCoverPreviewUrl(objectUrl);
        return () => URL.revokeObjectURL(objectUrl);
    }, [pendingCoverFile]);

    const yearOptions = getDynamicYearOptions(2018);

    useEffect(() => {
        api.get('/unit-kerja').then(setUnitKerjaList).catch(console.error);
    }, []);

    // Lock unitKerjaId for ADMIN_BIDANG
    useEffect(() => {
        if (isAdminBidang && user?.unitKerjaId && !isEditMode) {
            setForm((prev) => ({ ...prev, unitKerjaId: user.unitKerjaId }));
        }
    }, [isAdminBidang, user?.unitKerjaId, isEditMode]);

    // Default to link mode if Google Drive isn't configured yet
    useEffect(() => {
        if (user && !user.googleDriveConfigured && !isEditMode) {
            setPdfMode('link');
            setCoverMode('link');
        }
    }, [user, isEditMode]);

    // Fetch existing document in edit mode
    useEffect(() => {
        if (!id) return;
        setFetching(true);
        api.get(`/documents/${id}`)
            .then((doc) => {
                setForm({
                    title: doc.title || '',
                    unitKerjaId: doc.unitKerjaId || '',
                    year: doc.year ? String(doc.year) : String(new Date().getFullYear()),
                    summary: doc.summary || '',
                    coverUrl: doc.coverUrl || '',
                    coverDriveFileId: doc.coverDriveFileId || '',
                    pdfUrl: doc.pdfUrl || '',
                    pdfDriveFileId: doc.pdfDriveFileId || '',
                });
                setTags(doc.tags || []);
                setAuthors(
                    doc.authors && doc.authors.length > 0
                        ? doc.authors.map((a) => a.name)
                        : ['']
                );
                if (doc.pdfUrl && !doc.pdfDriveFileId) setPdfMode('link');
                if (doc.coverUrl && !doc.coverDriveFileId) setCoverMode('link');
            })
            .catch(() => setError('Gagal memuat data dokumen.'))
            .finally(() => setFetching(false));
    }, [id]);

    const handleChange = (e) => {
        const { name, value } = e.target;
        if (name === 'pdfUrl') setPendingPdfFile(null);
        if (name === 'coverUrl') setPendingCoverFile(null);
        setForm((prev) => {
            const next = { ...prev, [name]: value };
            // If user edits URL manually in link mode, clear system Drive ID so manual links won't be trashed
            if (name === 'pdfUrl') next.pdfDriveFileId = '';
            if (name === 'coverUrl') next.coverDriveFileId = '';
            return next;
        });
    };

    const handleAddTag = (e) => {
        if (e.key === 'Enter' && tagInput.trim()) {
            e.preventDefault();
            if (!tags.includes(tagInput.trim())) {
                setTags([...tags, tagInput.trim()]);
            }
            setTagInput('');
        }
    };

    const handleRemoveTag = (tagToRemove) => {
        setTags(tags.filter((t) => t !== tagToRemove));
    };

    const handleAuthorChange = (index, value) => {
        const newAuthors = [...authors];
        newAuthors[index] = value;
        setAuthors(newAuthors);
    };

    const handleAddAuthor = () => setAuthors([...authors, '']);

    const handleRemoveAuthor = (index) => {
        if (authors.length <= 1) return;
        setAuthors(authors.filter((_, i) => i !== index));
    };

    const formatFileSize = (bytes) => {
        if (!bytes) return '';
        if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
        return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    };

    const processPdfFile = (file) => {
        if (!file) return;

        if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
            setError('File dokumen harus berformat PDF (.pdf).');
            return;
        }
        if (file.size > 100 * 1024 * 1024) {
            setError('Ukuran file PDF maksimal 100 MB.');
            return;
        }

        setError('');
        setPendingPdfFile(file);
        setPdfMode('upload');
    };

    const handlePdfFileSelect = (e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        processPdfFile(file);
    };

    const handlePdfDragOver = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!pdfUploading && !loading) setPdfDragging(true);
    };

    const handlePdfDragLeave = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!e.currentTarget.contains(e.relatedTarget)) {
            setPdfDragging(false);
        }
    };

    const handlePdfDrop = (e) => {
        e.preventDefault();
        e.stopPropagation();
        setPdfDragging(false);
        if (pdfUploading || loading) return;
        const file = e.dataTransfer?.files?.[0];
        processPdfFile(file);
    };

    const processCoverFile = (file) => {
        if (!file) return;
        if (!file.type.startsWith('image/')) {
            setError('File cover harus berupa gambar (JPG, PNG, WebP).');
            return;
        }
        setError('');
        setPendingCoverFile(file);
        setCoverMode('upload');
    };

    const handleCoverFileSelect = (e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        processCoverFile(file);
    };

    const handleCoverDragOver = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!coverUploading && !loading) setCoverDragging(true);
    };

    const handleCoverDragLeave = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!e.currentTarget.contains(e.relatedTarget)) {
            setCoverDragging(false);
        }
    };

    const handleCoverDrop = (e) => {
        e.preventDefault();
        e.stopPropagation();
        setCoverDragging(false);
        if (coverUploading || loading) return;
        const file = e.dataTransfer?.files?.[0];
        processCoverFile(file);
    };

    const handleExtractCoverFromPdf = async () => {
        if (!pendingPdfFile) return;
        setError('');
        setExtractingCover(true);
        try {
            const coverFile = await extractFirstPageCoverFromPdf(pendingPdfFile);
            setPendingCoverFile(coverFile);
            setCoverMode('upload');
        } catch (err) {
            setError(err.message || 'Gagal mengambil cover dari halaman 1 PDF.');
        } finally {
            setExtractingCover(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (pdfUploading || coverUploading || extractingCover || loading) {
            setError('Tunggu proses selesai terlebih dahulu.');
            return;
        }

        const effectiveUnitKerjaId = isAdminBidang ? user?.unitKerjaId : form.unitKerjaId;
        if (!form.title.trim()) {
            setError('Judul Policy Paper wajib diisi.');
            return;
        }
        if (!effectiveUnitKerjaId) {
            setError('Unit Kerja / Bidang wajib dipilih.');
            return;
        }
        if (!form.year) {
            setError('Tahun terbit wajib dipilih.');
            return;
        }
        const hasPdfInUploadMode = Boolean(pendingPdfFile || (form.pdfUrl && form.pdfDriveFileId));
        const hasPdfInLinkMode = Boolean(form.pdfUrl?.trim());
        if (pdfMode === 'upload' && driveConfigured ? !hasPdfInUploadMode : !hasPdfInLinkMode) {
            setError(
                pdfMode === 'upload' && driveConfigured
                    ? 'File Dokumen PDF wajib diunggah terlebih dahulu (atau gunakan mode Link Drive).'
                    : 'Link File Dokumen PDF wajib diisi.'
            );
            return;
        }

        setError('');
        setLoading(true);

        const newlyUploadedDriveIds = [];
        let resolvedPdfUrl = form.pdfUrl || null;
        let resolvedPdfDriveFileId = form.pdfDriveFileId || null;
        let resolvedCoverUrl = form.coverUrl || null;
        let resolvedCoverDriveFileId = form.coverDriveFileId || null;

        try {
            // 1. Upload pending PDF to Google Drive only when saving
            if (pdfMode === 'upload' && driveConfigured && pendingPdfFile) {
                setPdfUploading(true);
                setPdfProgress(5);
                const pdfResult = await uploadFileToGoogleDrive(pendingPdfFile, {
                    year: form.year,
                    category: 'PDF',
                    onProgress: setPdfProgress,
                });
                newlyUploadedDriveIds.push(pdfResult.fileId);
                resolvedPdfUrl = pdfResult.viewUrl;
                resolvedPdfDriveFileId = pdfResult.fileId;
                setPdfUploading(false);
            }

            // 2. Compress & upload pending Cover to Google Drive only when saving
            if (coverMode === 'upload' && driveConfigured && pendingCoverFile) {
                setCoverUploading(true);
                setCoverProgress(5);
                const compressed = await compressImageFile(pendingCoverFile, {
                    maxWidth: 800,
                    quality: 0.82,
                });
                const coverResult = await uploadFileToGoogleDrive(compressed, {
                    year: form.year,
                    category: 'Cover',
                    onProgress: setCoverProgress,
                });
                newlyUploadedDriveIds.push(coverResult.fileId);
                resolvedCoverUrl = coverResult.viewUrl;
                resolvedCoverDriveFileId = coverResult.fileId;
                setCoverUploading(false);
            }

            // 3. Save document metadata to database
            const payload = {
                title: form.title,
                year: Number(form.year),
                summary: form.summary || undefined,
                coverUrl: resolvedCoverUrl,
                coverDriveFileId: resolvedCoverDriveFileId,
                pdfUrl: resolvedPdfUrl,
                pdfDriveFileId: resolvedPdfDriveFileId,
                unitKerjaId: isAdminBidang ? user?.unitKerjaId : (form.unitKerjaId || null),
                tags,
                authors: authors
                    .filter((a) => a.trim())
                    .map((name) => ({ name: name.trim() })),
            };

            if (isEditMode) {
                await api.put(`/documents/${id}`, payload);
            } else {
                await api.post('/documents', payload);
            }

            setPendingPdfFile(null);
            setPendingCoverFile(null);
            setSuccess(true);
            setTimeout(() => navigate('/admin'), 1200);
        } catch (err) {
            // Rollback any Drive files uploaded during this failed submit so no orphan files remain
            for (const fileId of newlyUploadedDriveIds) {
                api.post('/upload/trash', { fileId }).catch(() => {});
            }
            setError(err.message || 'Gagal menyimpan dokumen.');
        } finally {
            setPdfUploading(false);
            setCoverUploading(false);
            setLoading(false);
        }
    };

    if (fetching) {
        return (
            <div className="flex justify-center items-center py-20">
                <div className="flex flex-col items-center gap-3">
                    <div className="w-8 h-8 border-3 border-primary/30 border-t-primary rounded-full animate-spin"></div>
                    <span className="text-sm text-slate-400">Memuat data dokumen...</span>
                </div>
            </div>
        );
    }

    const busy = loading || pdfUploading || coverUploading || extractingCover;

    return (
        <div className="flex justify-center w-full">
            <div className="w-full max-w-[840px]">
                <div className="mb-6">
                    <h2 className="text-2xl font-bold text-primary dark:text-slate-100">
                        {isEditMode ? 'Edit Dokumen' : 'Tambah Dokumen Baru'}
                    </h2>
                    <p className="text-slate-500 text-sm mt-1">
                        {isEditMode
                            ? 'Perbarui informasi policy paper atau ganti file PDF/Cover di bawah ini.'
                            : 'Lengkapi informasi di bawah ini dan unggah file langsung ke Google Drive atau tempel link.'}
                    </p>
                </div>

                {!driveConfigured && (
                    <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-xs font-medium flex items-start gap-2.5">
                        <span className="material-symbols-outlined text-lg shrink-0 mt-0.5">info</span>
                        <div>
                            <strong>Mode Link Manual:</strong> Integrasi upload langsung Google Drive belum dikonfigurasi di server API. Anda tetap dapat memasukkan link Google Drive secara manual.
                        </div>
                    </div>
                )}

                {success && (
                    <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-xl text-green-700 text-sm font-medium flex items-center gap-2">
                        <span className="material-symbols-outlined">check_circle</span>
                        {isEditMode ? 'Dokumen berhasil diperbarui!' : 'Dokumen berhasil disimpan!'} Mengalihkan...
                    </div>
                )}

                {error && (
                    <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl text-red-600 text-sm font-medium flex items-center gap-2">
                        <span className="material-symbols-outlined">error</span>
                        {error}
                    </div>
                )}

                <div className="bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden">
                    <form className="p-4 sm:p-8 space-y-5 sm:space-y-6" onSubmit={handleSubmit}>
                        {/* Judul Policy Paper */}
                        <div className="space-y-2">
                            <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                                Judul Policy Paper <span className="text-red-500">*</span>
                            </label>
                            <input
                                className="w-full px-4 py-3 rounded-lg border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 focus:ring-primary focus:border-primary border outline-none text-sm"
                                placeholder="Masukkan judul lengkap policy paper"
                                type="text"
                                name="title"
                                value={form.title}
                                onChange={handleChange}
                                required
                                disabled={loading}
                            />
                        </div>

                        {/* Two Column Row: Unit Kerja & Tahun */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-2">
                                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-2">
                                    <span>Unit Kerja / Bidang <span className="text-red-500">*</span></span>
                                    {isAdminBidang && (
                                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                                            Terkunci sesuai Akun
                                        </span>
                                    )}
                                </label>
                                <select
                                    className="w-full px-4 py-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 focus:ring-primary focus:border-primary outline-none text-sm disabled:opacity-70"
                                    name="unitKerjaId"
                                    value={form.unitKerjaId}
                                    onChange={handleChange}
                                    required
                                    disabled={loading || isAdminBidang}
                                >
                                    <option value="">Pilih Unit Kerja</option>
                                    {unitKerjaList.map((uk) => (
                                        <option key={uk.id} value={uk.id}>
                                            {uk.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div className="space-y-2">
                                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                                    Tahun <span className="text-red-500">*</span>
                                </label>
                                <select
                                    className="w-full px-4 py-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 focus:ring-primary focus:border-primary outline-none text-sm"
                                    name="year"
                                    value={form.year}
                                    onChange={handleChange}
                                    required
                                    disabled={loading}
                                >
                                    <option value="">Pilih Tahun</option>
                                    {yearOptions.map((y) => (
                                        <option key={y} value={y}>
                                            {y}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        {/* Tags / Tema */}
                        <div className="space-y-2">
                            <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                                Tags / Tema
                            </label>
                            <div className="flex flex-wrap gap-2 p-2 border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 rounded-lg focus-within:ring-2 focus-within:ring-primary/20">
                                {tags.map((tag) => (
                                    <span
                                        key={tag}
                                        className="inline-flex items-center gap-1 bg-primary/5 text-slate-700 dark:text-slate-300 px-3 py-1.5 rounded-md text-xs font-semibold border border-slate-200 dark:border-slate-700"
                                    >
                                        {tag}
                                        <button
                                            className="material-symbols-outlined text-[16px] leading-none hover:text-red-500 text-slate-400"
                                            type="button"
                                            onClick={() => handleRemoveTag(tag)}
                                        >
                                            close
                                        </button>
                                    </span>
                                ))}
                                <input
                                    className="border-none bg-transparent focus:ring-0 text-sm flex-1 min-w-[120px] outline-none"
                                    placeholder="Tambah tag lalu tekan Enter..."
                                    type="text"
                                    value={tagInput}
                                    onChange={(e) => setTagInput(e.target.value)}
                                    onKeyDown={handleAddTag}
                                    disabled={loading}
                                />
                            </div>
                        </div>

                        {/* Ringkasan Eksekutif */}
                        <div className="space-y-2">
                            <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                                Ringkasan Eksekutif
                            </label>
                            <textarea
                                className="w-full px-4 py-3 rounded-lg border flex border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 focus:ring-primary focus:border-primary outline-none text-sm resize-y"
                                placeholder="Tuliskan ringkasan singkat isi policy paper..."
                                rows="4"
                                name="summary"
                                value={form.summary}
                                onChange={handleChange}
                                disabled={loading}
                            ></textarea>
                        </div>

                        {/* Tim Penyusun */}
                        <div className="space-y-4">
                            <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                                Tim Penyusun
                            </label>
                            <div className="space-y-3">
                                {authors.map((author, index) => (
                                    <div key={index} className="flex gap-3 items-center">
                                        <input
                                            className="flex-1 px-4 py-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 focus:ring-primary focus:border-primary outline-none text-sm"
                                            placeholder="Nama Anggota Tim"
                                            type="text"
                                            value={author}
                                            onChange={(e) => handleAuthorChange(index, e.target.value)}
                                            disabled={loading}
                                        />
                                        <button
                                            className="p-2 text-slate-400 hover:text-red-500 transition-colors flex items-center justify-center rounded-lg hover:bg-slate-100 disabled:opacity-30"
                                            type="button"
                                            onClick={() => handleRemoveAuthor(index)}
                                            disabled={authors.length <= 1 || loading}
                                        >
                                            <span className="material-symbols-outlined text-xl">delete</span>
                                        </button>
                                    </div>
                                ))}
                            </div>
                            <button
                                className="flex items-center gap-1.5 text-primary dark:text-blue-400 text-sm font-bold hover:underline"
                                type="button"
                                onClick={handleAddAuthor}
                                disabled={loading}
                            >
                                <span className="material-symbols-outlined text-[18px]">add_circle</span>
                                Tambah Anggota
                            </button>
                        </div>

                        {/* File PDF & Cover Section */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-slate-100 dark:border-slate-800">
                            {/* PDF Column */}
                            <div className="space-y-3">
                                <div className="flex items-center justify-between">
                                    <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                                        File Dokumen PDF <span className="text-red-500">*</span>
                                    </label>
                                    <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5 text-xs font-semibold">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setPdfMode('upload');
                                                if (!form.pdfDriveFileId) {
                                                    setForm((prev) => ({ ...prev, pdfUrl: '' }));
                                                }
                                            }}
                                            disabled={!driveConfigured}
                                            className={`px-2.5 py-1 rounded-md transition-colors disabled:opacity-40 ${
                                                pdfMode === 'upload'
                                                    ? 'bg-white dark:bg-slate-700 text-primary shadow-sm'
                                                    : 'text-slate-500'
                                            }`}
                                        >
                                            Upload
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setPdfMode('link');
                                                setPendingPdfFile(null);
                                            }}
                                            className={`px-2.5 py-1 rounded-md transition-colors ${
                                                pdfMode === 'link'
                                                    ? 'bg-white dark:bg-slate-700 text-primary shadow-sm'
                                                    : 'text-slate-500'
                                            }`}
                                        >
                                            Link Drive
                                        </button>
                                    </div>
                                </div>

                                {pdfMode === 'upload' && driveConfigured ? (
                                    <div className="space-y-2.5">
                                        <input
                                            ref={pdfInputRef}
                                            type="file"
                                            accept="application/pdf,.pdf"
                                            className="hidden"
                                            onChange={handlePdfFileSelect}
                                            disabled={pdfUploading || loading}
                                        />
                                        <button
                                            type="button"
                                            onClick={() => pdfInputRef.current?.click()}
                                            onDragEnter={handlePdfDragOver}
                                            onDragOver={handlePdfDragOver}
                                            onDragLeave={handlePdfDragLeave}
                                            onDrop={handlePdfDrop}
                                            disabled={pdfUploading || loading}
                                            className={`w-full p-5 rounded-xl border-2 border-dashed transition-all flex flex-col items-center gap-1.5 text-center disabled:opacity-60 ${
                                                pdfDragging
                                                    ? 'border-primary bg-primary/5 ring-2 ring-primary/20 scale-[1.01]'
                                                    : 'border-slate-200 dark:border-slate-700 hover:border-primary/50 bg-slate-50 dark:bg-slate-950'
                                            }`}
                                        >
                                            <span className={`material-symbols-outlined text-2xl pointer-events-none ${pdfDragging ? 'text-primary animate-bounce' : 'text-red-500'}`}>
                                                {pdfDragging ? 'upload_file' : 'picture_as_pdf'}
                                            </span>
                                            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 pointer-events-none">
                                                {pdfUploading
                                                    ? `Mengunggah ke Google Drive (${pdfProgress}%)...`
                                                    : pdfDragging
                                                    ? 'Lepaskan file PDF di sini...'
                                                    : pendingPdfFile || form.pdfDriveFileId
                                                    ? 'Tarik file PDF baru ke sini atau klik untuk ganti'
                                                    : 'Tarik & lepas file PDF di sini, atau klik untuk pilih'}
                                            </span>
                                            <span className="text-[11px] text-slate-400 pointer-events-none">
                                                Maks. 100 MB · Diunggah ke {form.year || new Date().getFullYear()}/PDF saat Simpan
                                            </span>
                                        </button>

                                        {pdfUploading && (
                                            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                                                <div
                                                    className="h-full bg-primary transition-all duration-200"
                                                    style={{ width: `${pdfProgress}%` }}
                                                />
                                            </div>
                                        )}

                                        {pendingPdfFile && !pdfUploading && (
                                            <div className="p-2.5 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-between gap-2 text-xs text-blue-800">
                                                <div className="flex items-center gap-1.5 min-w-0">
                                                    <span className="material-symbols-outlined text-base shrink-0">
                                                        schedule_send
                                                    </span>
                                                    <span className="truncate font-medium">
                                                        {pendingPdfFile.name} ({formatFileSize(pendingPdfFile.size)})
                                                    </span>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => setPendingPdfFile(null)}
                                                    disabled={loading}
                                                    className="text-red-600 hover:underline font-bold shrink-0"
                                                >
                                                    Batal
                                                </button>
                                            </div>
                                        )}

                                        {!pendingPdfFile && form.pdfUrl && form.pdfDriveFileId && !pdfUploading && (
                                            <div className="p-2.5 rounded-lg bg-green-50 border border-green-200 flex items-center justify-between gap-2 text-xs text-green-800">
                                                <div className="flex items-center gap-1.5 min-w-0">
                                                    <span className="material-symbols-outlined text-base shrink-0">
                                                        check_circle
                                                    </span>
                                                    <span className="truncate font-medium">
                                                        PDF tersimpan di Google Drive
                                                    </span>
                                                </div>
                                                <a
                                                    href={form.pdfUrl}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="underline font-bold shrink-0"
                                                >
                                                    Buka
                                                </a>
                                            </div>
                                        )}

                                        {pendingPdfFile && driveConfigured && !pdfUploading && (
                                            <button
                                                type="button"
                                                onClick={handleExtractCoverFromPdf}
                                                disabled={extractingCover || coverUploading || loading}
                                                className="w-full py-2 px-3 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
                                            >
                                                <span className="material-symbols-outlined text-base">
                                                    auto_awesome
                                                </span>
                                                {extractingCover
                                                    ? 'Mengekstrak Halaman 1 PDF...'
                                                    : 'Ambil Halaman 1 PDF sebagai Cover'}
                                            </button>
                                        )}
                                    </div>
                                ) : (
                                    <div className="space-y-2">
                                        <div className="relative group">
                                            <div className="absolute inset-y-0 left-0 flex items-center pl-4 pointer-events-none text-slate-400 group-focus-within:text-primary transition-colors">
                                                <span className="material-symbols-outlined text-xl">
                                                    picture_as_pdf
                                                </span>
                                            </div>
                                            <input
                                                className="w-full pl-12 pr-4 py-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 focus:ring-primary focus:border-primary outline-none text-sm"
                                                placeholder="https://drive.google.com/file/d/..."
                                                type="url"
                                                name="pdfUrl"
                                                value={form.pdfUrl}
                                                onChange={handleChange}
                                                required
                                                disabled={loading}
                                            />
                                        </div>
                                        <p className="text-xs text-slate-400">
                                            Tempel link Google Drive publik untuk file PDF dokumen
                                        </p>
                                    </div>
                                )}
                            </div>

                            {/* Cover Column */}
                            <div className="space-y-3">
                                <div className="flex items-center justify-between">
                                    <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                                        Cover Dokumen
                                    </label>
                                    <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5 text-xs font-semibold">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setCoverMode('upload');
                                                if (!form.coverDriveFileId) {
                                                    setForm((prev) => ({ ...prev, coverUrl: '' }));
                                                }
                                            }}
                                            disabled={!driveConfigured}
                                            className={`px-2.5 py-1 rounded-md transition-colors disabled:opacity-40 ${
                                                coverMode === 'upload'
                                                    ? 'bg-white dark:bg-slate-700 text-primary shadow-sm'
                                                    : 'text-slate-500'
                                            }`}
                                        >
                                            Upload
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setCoverMode('link');
                                                setPendingCoverFile(null);
                                            }}
                                            className={`px-2.5 py-1 rounded-md transition-colors ${
                                                coverMode === 'link'
                                                    ? 'bg-white dark:bg-slate-700 text-primary shadow-sm'
                                                    : 'text-slate-500'
                                            }`}
                                        >
                                            Link Drive
                                        </button>
                                    </div>
                                </div>

                                {coverMode === 'upload' && driveConfigured ? (
                                    <div className="space-y-2.5">
                                        <input
                                            ref={coverInputRef}
                                            type="file"
                                            accept="image/*"
                                            className="hidden"
                                            onChange={handleCoverFileSelect}
                                            disabled={coverUploading || loading}
                                        />
                                        <button
                                            type="button"
                                            onClick={() => coverInputRef.current?.click()}
                                            onDragEnter={handleCoverDragOver}
                                            onDragOver={handleCoverDragOver}
                                            onDragLeave={handleCoverDragLeave}
                                            onDrop={handleCoverDrop}
                                            disabled={coverUploading || loading}
                                            className={`w-full p-5 rounded-xl border-2 border-dashed transition-all flex flex-col items-center gap-1.5 text-center disabled:opacity-60 ${
                                                coverDragging
                                                    ? 'border-primary bg-primary/5 ring-2 ring-primary/20 scale-[1.01]'
                                                    : 'border-slate-200 dark:border-slate-700 hover:border-primary/50 bg-slate-50 dark:bg-slate-950'
                                            }`}
                                        >
                                            <span className={`material-symbols-outlined text-2xl text-primary pointer-events-none ${coverDragging ? 'animate-bounce' : ''}`}>
                                                {coverDragging ? 'add_photo_alternate' : 'image'}
                                            </span>
                                            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 pointer-events-none">
                                                {coverUploading
                                                    ? `Mengompresi & Mengunggah (${coverProgress}%)...`
                                                    : coverDragging
                                                    ? 'Lepaskan gambar cover di sini...'
                                                    : pendingCoverFile || form.coverDriveFileId
                                                    ? 'Tarik gambar baru ke sini atau klik untuk ganti'
                                                    : 'Tarik & lepas gambar cover, atau klik untuk pilih'}
                                            </span>
                                            <span className="text-[11px] text-slate-400 pointer-events-none">
                                                JPG/PNG/WebP · Dikompresi & diunggah saat Simpan
                                            </span>
                                        </button>

                                        {coverUploading && (
                                            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                                                <div
                                                    className="h-full bg-primary transition-all duration-200"
                                                    style={{ width: `${coverProgress}%` }}
                                                />
                                            </div>
                                        )}

                                        {pendingCoverFile && !coverUploading && (
                                            <div className="p-2 rounded-lg bg-blue-50 border border-blue-200 flex items-center gap-3">
                                                {pendingCoverPreviewUrl && (
                                                    <img
                                                        src={pendingCoverPreviewUrl}
                                                        alt="Preview Cover"
                                                        className="w-12 h-16 object-cover rounded border border-blue-200 bg-white shrink-0"
                                                    />
                                                )}
                                                <div className="min-w-0 flex-1">
                                                    <p className="text-xs font-semibold text-slate-700 truncate">
                                                        {pendingCoverFile.name}
                                                    </p>
                                                    <p className="text-[11px] text-blue-700 font-medium">
                                                        Siap diunggah saat klik Simpan
                                                    </p>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => setPendingCoverFile(null)}
                                                    disabled={loading}
                                                    className="text-xs text-red-600 hover:underline font-bold shrink-0 px-1"
                                                >
                                                    Batal
                                                </button>
                                            </div>
                                        )}

                                        {!pendingCoverFile && form.coverUrl && form.coverDriveFileId && !coverUploading && (
                                            <div className="p-2 rounded-lg bg-slate-50 border border-slate-200 flex items-center gap-3">
                                                <img
                                                    src={toDirectImageUrl(form.coverUrl)}
                                                    alt="Preview Cover"
                                                    className="w-12 h-16 object-cover rounded border border-slate-200 bg-white shrink-0"
                                                />
                                                <div className="min-w-0 flex-1">
                                                    <p className="text-xs font-semibold text-slate-700 truncate">
                                                        Cover tersimpan di Google Drive
                                                    </p>
                                                    <p className="text-[11px] text-green-600 font-medium">
                                                        Siap ditampilkan di katalog publik
                                                    </p>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                ) : (
                                    <div className="space-y-2">
                                        <div className="relative group">
                                            <div className="absolute inset-y-0 left-0 flex items-center pl-4 pointer-events-none text-slate-400 group-focus-within:text-primary transition-colors">
                                                <span className="material-symbols-outlined text-xl">
                                                    image
                                                </span>
                                            </div>
                                            <input
                                                className="w-full pl-12 pr-4 py-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 focus:ring-primary focus:border-primary outline-none text-sm"
                                                placeholder="https://drive.google.com/file/d/..."
                                                type="url"
                                                name="coverUrl"
                                                value={form.coverUrl}
                                                onChange={handleChange}
                                                disabled={loading}
                                            />
                                        </div>
                                        <p className="text-xs text-slate-400">
                                            Tempel link Google Drive publik untuk gambar cover
                                        </p>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Footer Actions */}
                        <div className="pt-6 sm:pt-8 mt-6 sm:mt-8 border-t border-slate-100 dark:border-slate-800 flex flex-col-reverse sm:flex-row justify-end gap-3 sm:gap-4">
                            <button
                                className="px-6 py-2.5 rounded-lg text-slate-600 dark:text-slate-400 font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-sm"
                                type="button"
                                onClick={() => navigate('/admin')}
                                disabled={busy}
                            >
                                Batal
                            </button>
                            <button
                                className="px-6 py-2.5 rounded-lg bg-[#d4af37] text-white font-bold hover:brightness-110 shadow-lg shadow-[#d4af37]/30 transition-all text-sm disabled:opacity-60 disabled:cursor-not-allowed flex items-center gap-2"
                                type="submit"
                                disabled={busy}
                            >
                                {loading ? (
                                    <>
                                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                                        {pdfUploading
                                            ? `Mengunggah PDF (${pdfProgress}%)...`
                                            : coverUploading
                                            ? `Mengunggah Cover (${coverProgress}%)...`
                                            : 'Menyimpan...'}
                                    </>
                                ) : (
                                    'Simpan Dokumen'
                                )}
                            </button>
                        </div>
                    </form>
                </div>

                <p className="mt-8 text-center text-xs text-slate-400">
                    © {new Date().getFullYear()} Balitbangda Provinsi Lampung. Seluruh Hak Cipta Dilindungi.
                </p>
            </div>
        </div>
    );
};

export default TambahDokumen;
