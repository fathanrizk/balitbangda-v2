# Laporan Pengerjaan, Pengujian, Komparasi, & Evaluasi — Balitbangda Policy Paper v2

**Tanggal Pembaruan Terakhir:** 24 Desember 2026  
**Lingkungan Uji:** Lokal (`http://localhost:5173` & `http://localhost:3001`) terhubung ke PostgreSQL Neon & Google Drive API v3  
**Status Akhir:** ✅ **Siap Deploy ke Vercel (Seluruh 22/22 Pengujian Lulus & Seluruh Temuan Audit Sudah Diperbaiki)**

---

## 1. Ringkasan Eksekutif

**Balitbangda Policy Paper v2** telah melalui tahap setup penuh, peningkatan UX (desktop & mobile), audit menyeluruh, perbaikan seluruh temuan bug/celah, serta pengujian ulang otomatis.

- **Pengujian Backend API, Auth, RBAC, Validasi, & CRUD:** **22/22 lulus (`PASS`)**
- **Build Backend API (`tsc`):** **Lulus tanpa error**
- **Build Produksi Frontend (`vite build`):** **Lulus tanpa error** (`✓ built in 6.14s`)
- **Integrasi Cloud (Neon PostgreSQL & Google Drive API v3):** **Aktif & terverifikasi** (`googleDriveConfigured: true`)
- **Keterbukaan & Keteraksesan Informasi Publik:** **Sangat Baik (9 / 10)** — akses terbuka tanpa login, pratinjau PDF in-app, unduh mandiri, rekap tabel + ekspor CSV/Excel, serta tombol bagikan & salin sitasi akademis.
- **User-Friendliness (Desktop & Mobile):** **Sangat Baik (9 / 10)** — tampilan bersih, pencarian cepat, *floating filter* + *grid 2 kolom* pada mobile, *drag & drop upload*, serta *deferred upload* anti file yatim di sisi admin.

---

## 2. Daftar Lengkap Pekerjaan & Perbaikan yang Telah Diselesaikan

### A. Setup Lingkungan & Database
1. **Konfigurasi Environment (`apps/api/.env`):** Menyiapkan `BETTER_AUTH_SECRET`, menghubungkan `DATABASE_URL` Neon PostgreSQL, merapikan `GOOGLE_DRIVE_ROOT_FOLDER_ID` (ekstrak ID folder murni), serta mengonfigurasi `CORS_ORIGIN` (`http://localhost:5173,http://localhost:5174`).
2. **Sinkronisasi Schema & Data Awal:** Menjalankan `db:push` ke Neon, membuat akun `SUPER_ADMIN` (`admin@admin.com` / `12345678`) lewat `apps/api/src/db/create-admin.ts`, dan menjalankan `db:seed` (4 Unit Kerja, dokumen contoh, tags, dan penulis).

### B. Peningkatan Fitur & UX
3. **Drag & Drop Upload PDF & Cover (`TambahDokumen.jsx`):** Area unggah PDF dan Cover kini mendukung tarik & lepas (*drag & drop*) langsung dari File Explorer dengan sorotan visual interaktif.
4. **Deferred Upload + Auto-Rollback Anti File Yatim (`TambahDokumen.jsx`):**
   - File PDF/Cover yang dipilih, di-*drag*, atau diekstrak dari halaman 1 PDF kini ditahan di memori lokal browser dengan pratinjau instan dan tombol **Batal**.
   - **0 file terunggah ke Google Drive** jika admin batal menyimpan, ganti file, refresh, atau menutup tab.
   - Pengunggahan ke Google Drive baru berjalan saat tombol **Simpan Dokumen** diklik (otomatis masuk folder tahun terakhir yang dipilih), dilengkapi **Auto-Rollback** (`/api/upload/trash`) apabila proses simpan gagal di tengah jalan.
5. **Tampilan Mobile Katalog Publik (`PublicCatalog.jsx`):**
   - Sidebar filter panjang disembunyikan di mobile (`hidden lg:block`) dan digantikan **Floating Filter Button** di pojok kanan bawah (dengan badge jumlah filter aktif) yang membuka **Bottom Sheet Filter** + *active filter chips* di atas katalog.
   - Grid kartu kajian diubah menjadi **2 kolom per baris** pada mobile (`grid-cols-2`, 3 kolom tablet, 4 kolom desktop) dengan tipografi dan padding responsif.
6. **Filter Tahun Terbit Dinamis dari Database (`PublicCatalog.jsx`):**
   - Mengganti daftar tahun statis (`2018–2027`) dengan data dinamis dari `GET /api/documents/years` lengkap dengan **badge jumlah dokumen**, sehingga bebas hasil kosong (*no dead-end*).
   - Form Tambah/Edit Dokumen tetap memakai rentang kalender agar admin bebas memilih tahun saat input baru.
7. **Fitur Bagikan & Salin Sitasi (`DetailKatalog.jsx`):** Menambahkan tombol **Salin Tautan**, **Salin Sitasi** (format referensi akademis), dan **Bagikan ke WhatsApp**.

### C. Perbaikan 6 Temuan Audit (Semua Selesai ✅)

| Prioritas | Temuan Audit | Lokasi | Status & Solusi yang Diterapkan |
|-----------|--------------|--------|---------------------------------|
| 🟡 Sedang | **Koneksi Idle Neon Pooler** sempat memicu `HTTP 500` pada request pertama setelah idle lama. | `apps/api/src/db/index.ts` | ✅ **Diperbaiki:** Menambahkan `{ prepare: false, idle_timeout: 20, max_lifetime: 60 * 30 }` untuk stabilitas Neon `-pooler`. |
| 🟡 Sedang | **Ketidaksinkronan Minimal Password** (UI & API route menyebut 6 karakter, Better Auth mensyaratkan 8 karakter). | `UserManagement.jsx` & `user.routes.ts` | ✅ **Diperbaiki:** Diseragamkan menjadi minimal **8 karakter** di frontend dan backend (teruji mengembalikan `400` untuk 6 karakter). |
| 🟡 Sedang | **Cover Dokumen Terkait** di halaman Detail memakai `coverUrl` mentah tanpa `toDirectImageUrl(...)`. | `DetailKatalog.jsx` | ✅ **Diperbaiki:** Diubah memakai `<img>` + `toDirectImageUrl(rDoc.coverUrl)` dengan fallback ikon. |
| 🟡 Sedang | **Menu Hamburger Mobile** di halaman Detail tidak memiliki handler klik & dropdown. | `DetailKatalog.jsx` | ✅ **Diperbaiki:** Ditambahkan state `mobileMenuOpen` dan panel dropdown navigasi mobile. |
| 🟢 Kecil | **Tombol Unduh Saat PDF Kosong** tidak mengecek `if (!doc?.pdfUrl)`. | `DetailKatalog.jsx` | ✅ **Diperbaiki:** Ditambahkan guard `if (!doc?.pdfUrl)` serta status tombol nonaktif (*"PDF Belum Tersedia"*). |
| 🟢 Kecil | **Placeholder Kontak & Tahun Hak Cipta** (`(0721) -`, `© 2024`, link footer `href="#"`). | `PublicCatalog.jsx` & `DetailKatalog.jsx` | ✅ **Diperbaiki:** Tahun hak cipta dinamis, tautan resmi website & email Balitbangda Lampung, tanpa link mati. |

---

## 3. Hasil Pengujian Menyeluruh (`22/22 PASS`)

### A. Pengujian API Publik, Pencarian, & Ekspor Data

| No | Fitur / Endpoint | Status | Hasil Pengujian |
|----|------------------|--------|-----------------|
| 1 | Health Check (`GET /api/health`) | ✅ PASS | Merespons `status: "ok"` dengan timestamp valid |
| 2 | Daftar Dokumen & Paginasi (`GET /api/documents?page=1&limit=8`) | ✅ PASS | Mengembalikan data kajian + metadata `pagination` (`total`, `totalPages`) |
| 3 | Pencarian Kata Kunci (`GET /api/documents?search=Ekonomi`) | ✅ PASS | Memfilter dokumen secara akurat (`2` dokumen cocok) |
| 4 | Filter Tahun & Pengurutan (`GET /api/documents?year=2023&sort=oldest`) | ✅ PASS | Seluruh hasil sesuai tahun `2023` dan terurut benar |
| 5 | Ringkasan Tahun Dinamis (`GET /api/documents/years`) | ✅ PASS | Hanya mengembalikan tahun yang ada dokumennya (`2023: 3`, `2022: 1`, `2021: 1`) |
| 6 | Detail Dokumen & View Counter (`GET /api/documents/:id`) | ✅ PASS | Mengembalikan metadata lengkap + `viewCount` bertambah otomatis |
| 7 | Ekspor Rekap CSV (`GET /api/documents/export`) | ✅ PASS | `Content-Type: text/csv; charset=utf-8`, lengkap dengan header & data |
| 8 | Daftar Unit Kerja / Bidang (`GET /api/unit-kerja`) | ✅ PASS | Mengembalikan 4 Unit Kerja aktif beserta jumlah dokumen |
| 9 | Daftar Kategori / Tag (`GET /api/tags`) | ✅ PASS | Mengembalikan daftar tag unik dari database |

### B. Pengujian Autentikasi, RBAC, Validasi, CRUD, & Storage

| No | Fitur / Endpoint | Status | Hasil Pengujian |
|----|------------------|--------|-----------------|
| 10 | Proteksi Statistik Tanpa Login (`GET /api/stats`) | ✅ PASS | Ditolak dengan `HTTP 401 Unauthorized` |
| 11 | Proteksi Manajemen Pengguna Tanpa Login (`GET /api/users`) | ✅ PASS | Ditolak dengan `HTTP 401 Unauthorized` |
| 12 | Proteksi Tambah Dokumen Tanpa Login (`POST /api/documents`) | ✅ PASS | Ditolak dengan `HTTP 401 Unauthorized` |
| 13 | Login Super Admin (`POST /api/auth/sign-in/email`) | ✅ PASS | Berhasil login (`admin@admin.com`, role `SUPER_ADMIN`, session cookie valid) |
| 14 | Profil Pengguna & Status Drive (`GET /api/users/me`) | ✅ PASS | Mengembalikan profil + `googleDriveConfigured: true` |
| 15 | Statistik Dashboard Admin (`GET /api/stats`) | ✅ PASS | Mengembalikan `totalDocuments`, `totalDownloads`, `totalViews` akurat |
| 16 | Daftar Pengguna (`GET /api/users`) | ✅ PASS | Dapat diakses oleh `SUPER_ADMIN` |
| 17 | CRUD Create Dokumen (`POST /api/documents`) | ✅ PASS | Berhasil membuat dokumen uji sementara (`HTTP 201`) |
| 18 | CRUD Update Dokumen (`PUT /api/documents/:id`) | ✅ PASS | Berhasil memperbarui judul & metadata dokumen |
| 19 | CRUD Delete Dokumen (`DELETE /api/documents/:id`) | ✅ PASS | Berhasil menghapus dokumen uji sementara (database tetap bersih) |
| 20 | Status Konfigurasi Google Drive (`GET /api/upload/status`) | ✅ PASS | Mengembalikan `googleDriveConfigured: true` |
| 21 | Validasi Password < 8 Karakter (`POST /api/users`) | ✅ PASS | Ditolak dengan `HTTP 400` (*"minimal 8 karakter"*) |
| 22 | Ketersediaan Frontend & Build Produksi (`tsc` & `vite build`) | ✅ PASS | Server Vite `HTTP 200`, build API & Frontend bersih tanpa error |

---

## 4. Komparasi dengan Website Serupa (BP2D Jawa Barat & Standar BRIDA/BRIN)

Referensi pembanding utama: **BP2D Provinsi Jawa Barat** ([bp2d.jabarprov.go.id](https://bp2d.jabarprov.go.id/)) serta standar portal repositori kajian Litbangda/BRIDA/BRIN.

| Aspek / Fitur | Balitbangda Policy Paper v2 (Lampung) | BP2D Jawa Barat (`bp2d.jabarprov.go.id`) | Analisis Perbandingan |
|---------------|---------------------------------------|------------------------------------------|-----------------------|
| **Akses Terbuka Tanpa Login** | ✅ Ya (katalog, detail, preview, unduh, rekap terbuka) | ✅ Ya (publikasi terbuka untuk umum) | **Setara.** Memenuhi asas keterbukaan UU KIP. |
| **Filter Unit Kerja / Bidang** | ✅ Ya + badge jumlah dokumen | ✅ Ya (per bidang riset) | **Unggul tipis** karena ada indikator jumlah real-time. |
| **Filter Tahun Terbit** | ✅ Dinamis dari DB + badge jumlah | ✅ Tersedia filter tahun | **Unggul**, bebas *dead-end* (tahun kosong tidak tampil). |
| **Filter Tema / Tag** | ✅ Tersedia (multi-tag dinamis) | ✅ Tersedia kategori publikasi | **Setara.** |
| **Pratinjau PDF Langsung (In-App Modal)** | ✅ Ya (di Detail & Rekap Tabel) | ⚠️ Umumnya unduh/buka tab baru | **Keunggulan Balitbangda v2**, bisa baca dulu sebelum unduh. |
| **Rekap Tabel & Ekspor CSV/Excel** | ✅ Ya (halaman `/rekap` + 1-klik CSV) | ❌ Umumnya tidak ada ekspor tabel publik 1-klik | **Keunggulan besar Balitbangda v2** untuk peneliti, OPD, & pimpinan. |
| **Bagikan & Sitasi Akademis** | ✅ Ya (Salin Tautan, Salin Sitasi, Share WhatsApp) | ⚠️ Sebagian portal jurnal/BRIDA menyediakan | **Setara / Unggul** untuk mendorong sitasi akademisi. |
| **Pengalaman Mobile (Smartphone)** | ✅ Sangat baik (grid 2 kolom + floating filter) | ✅ Responsif | **Sangat kompetitif** dan nyaman di layar HP. |
| **Klasifikasi Jenis Publikasi** | ⚠️ Fokus khusus *Policy Paper* | ✅ Lengkap (Policy Brief, Policy Paper, Laporan Kajian, Jurnal, Buku) | **Sesuai fokus portal**, mudah diperluas jika nanti perlu. |
| **Integrasi Layanan PPID / Pengaduan** | ⚠️ Tautan ke website resmi & email | ✅ Terintegrasi layanan PPID, SP4N Lapor!, HKI, magang | **Peluang v2.1:** tambahkan tautan langsung ke PPID & SP4N-LAPOR!. |
| **Efisiensi Pengelolaan Admin** | ✅ Sangat modern (Drag & Drop, Deferred Upload anti file yatim, Auto-Cover PDF, Smart Trash, RBAC) | ✅ CMS pemerintahan standar | **Keunggulan teknis Balitbangda v2**, cepat & hemat biaya operasional. |

---

## 5. Evaluasi Keterbukaan Informasi Publik & User-Friendliness

- **Keterbukaan & Keteraksesan Informasi (UU KIP / SPBE):** **Sudah sangat mengakomodir.** Seluruh kajian terbuka tanpa login, metadata lengkap & akuntabel (judul, tahun, unit kerja, tim penyusun, ringkasan eksekutif, tag, jumlah dilihat & diunduh), pratinjau PDF langsung, serta ekspor rekap CSV *machine-readable*.
- **User-Friendliness:** **Sudah sangat ramah pengguna** baik di desktop maupun mobile (pencarian instan, filter tahun dinamis, *floating filter* + 2 kolom di HP, serta alur input admin yang cepat, aman dari file yatim, dan minim klik).

---

## 6. Catatan Menuju Deployment Vercel & Roadmap v2.1

### Checklist Sebelum Go-Live
1. Hapus data *dummy* hasil `db:seed` jika akan langsung diisi dokumen *policy paper* resmi Balitbangda Provinsi Lampung.
2. Segera ganti password akun `SUPER_ADMIN` (`admin@admin.com`) setelah deploy ke production.
3. Push repository ke GitHub dan atur Environment Variables pada 2 project Vercel (**API** & **Web**) sesuai [PANDUAN_SETUP_V2.md](file:///d:/Fathan/Project/balitbangda-v2/PANDUAN_SETUP_V2.md).

### Ide Pengembangan Berikutnya (Opsional — v2.1)
1. Tautan langsung ke portal **PPID Provinsi Lampung** dan **SP4N-LAPOR!** di footer.
2. Ringkasan grafik/statistik publik (jumlah kajian per tahun & bidang) di halaman beranda atau `/rekap`.
3. Opsi filter jenis dokumen (*Policy Paper*, *Policy Brief*, *Laporan Kajian*) jika ke depan repositori diperluas.
