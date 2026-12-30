# Changelog & Lessons Learned — Balitbangda Policy Paper v2

Dokumen ini mencatat seluruh riwayat perubahan, temuan bug/UX, akar masalah (*root cause*), solusi yang diterapkan, serta pelajaran (*lessons learned*) untuk mencegah terulangnya kesalahan kecil yang sama di pengembangan selanjutnya.

---

## Ringkasan Pelajaran Penting (*Checklist Anti-Kesalahan Berulang*)

1. **Jangan taruh *side-effect* (seperti `incrementViews`) di endpoint `GET`:** Endpoint `GET /resource/:id` sering dipakai ulang oleh halaman Edit Admin maupun API lain. Gunakan endpoint `POST` terpisah (`/view`, `/download`) + *session guard* di frontend.
2. **Jangan pernah mengandalkan *Third-Party Cookie* pada domain `.vercel.app`:** `.vercel.app` masuk *Public Suffix List*, sehingga Safari iOS & Chrome Mobile memblokir cookie lintas subdomain. Gunakan **Vercel Same-Origin Proxy Rewrite** (`/api/:path*`) agar cookie selalu *first-party* (`SameSite=Lax`).
3. **Samakan Region Server & Database:** Selalu pastikan region Vercel Function (`sin1`) satu wilayah dengan database Neon (`ap-southeast-1`) + pasang *Edge Cache* (`s-maxage`) untuk endpoint GET publik.
4. **Cegah *Orphan Files* di Cloud Storage:** Jangan unggah file langsung saat *file picker* berubah — tahan dulu di memori lokal browser dan unggah saat tombol **Simpan** diklik, lengkap dengan *rollback* jika gagal.
5. **Desain *Mobile-First* sejak awal:** Sidebar fixed (`ml-64`) dan tabel lebar 6 kolom akan merusak layar HP (390px). Selalu sediakan *slide-over drawer* untuk sidebar dan tampilan **kartu vertikal (`md:hidden`)** untuk setiap tabel data.
6. **Sinkronkan validasi Frontend & Backend:** Pastikan aturan wajib isi, panjang minimal password (8 karakter Better Auth), dan format env (`GOOGLE_DRIVE_ROOT_FOLDER_ID` hanya ID, bukan URL lengkap) konsisten di kedua sisi.

---

## Riwayat Perubahan Kronologis

### 1. Setup Lingkungan, Database Neon, & Google Drive (23–24 Des 2026)
- **Perubahan:**
  - Membuat `apps/api/.env` dengan `BETTER_AUTH_SECRET` acak, `DATABASE_URL` Neon, dan kredensial Google Drive OAuth2.
  - Merapikan `GOOGLE_DRIVE_ROOT_FOLDER_ID` dari URL penuh Google Drive menjadi ID folder murni (`1Pr41CERktb_1RG4rmcRNPJXeYnjseyGp`).
  - Menambahkan `http://localhost:5173` ke `CORS_ORIGIN` karena Vite berjalan di port `5173`.
  - Menjalankan `db:push`, membuat akun `SUPER_ADMIN` (`admin@admin.com` / `12345678`), dan `db:seed`.
- **Pelajaran:** Selalu ekstrak ID murni dari link Google Drive/cloud sebelum disimpan di `.env`, dan sesuaikan `CORS_ORIGIN` dengan port aktual dev server.

### 2. Peningkatan UX Upload & Katalog Publik Mobile (24 Des 2026)
- **Perubahan:**
  - **Drag & Drop Upload** pada area PDF & Cover di `TambahDokumen.jsx`.
  - **Floating Filter Button + Bottom Sheet + Active Filter Chips** pada mobile di `PublicCatalog.jsx` agar filter tidak memanjang ke bawah.
  - **Grid 2 Kolom** di layar HP (`grid-cols-2`) agar lebih ringkas dan nyaman dijelajahi.
  - **Filter Tahun Dinamis** mengambil data langsung dari `GET /api/documents/years` lengkap dengan badge jumlah dokumen (menggantikan daftar tahun statis 2018–2027).
- **Pelajaran:** Untuk halaman filter publik, selalu ambil opsi tahun dari data aktual database agar tidak menimbulkan *dead-end* (hasil kosong).

### 3. Audit Menyeluruh, Perbaikan 6 Temuan, & Anti File Yatim (24 Des 2026)
- **Perubahan:**
  - Menambahkan opsi `{ prepare: false, idle_timeout: 20, max_lifetime: 1800 }` di `apps/api/src/db/index.ts` untuk mencegah `HTTP 500` saat koneksi idle Neon `-pooler` terputus.
  - Menyamakan validasi minimal password menjadi **8 karakter** di `UserManagement.jsx` & `user.routes.ts`.
  - Memperbaiki halaman `DetailKatalog.jsx`: mengaktifkan menu hamburger mobile, membungkus cover *Dokumen Terkait* dengan `toDirectImageUrl(...)`, menonaktifkan tombol Unduh/Preview jika PDF kosong, merapikan footer, dan menambah tombol **Salin Tautan / Salin Sitasi / Bagikan WhatsApp**.
  - Mengubah mekanisme upload di `TambahDokumen.jsx` menjadi **Deferred Upload + Auto-Rollback** (file baru diunggah saat klik **Simpan Dokumen**), serta memperbaiki bug state saat pindah tab **Link Drive ↔ Upload** agar teks link manual tidak dianggap file tersimpan di Google Drive.
- **Pelajaran:** Selalu pisahkan state antara *file lokal tertunda*, *file hasil upload sistem (`driveFileId`)*, dan *link manual*.

### 4. Deployment Vercel, Domain `balitbangdaprov.vercel.app`, & Validasi 4 Kolom Wajib (24 Des 2026)
- **Perubahan:**
  - Push repository ke `https://github.com/fathanrizk/balitbangda-v2.git` dan deploy 2 project Vercel (API: `balitbangda-v2.vercel.app`, Web: `balitbangdaprov.vercel.app`).
  - Mewajibkan **4 kolom** (Judul, Unit Kerja/Bidang, Tahun, File PDF) di frontend (`TambahDokumen.jsx`) dan backend (`document.routes.ts`), sementara Cover tetap opsional.
- **Pelajaran:** Pastikan **Root Directory** pada monorepo di Vercel (`apps/api` dan `apps/admin-dashboard`) selalu dicek agar tidak menghasilkan `404 NOT_FOUND`.

### 5. Optimasi Performa 8x–10x Lebih Cepat (24 Des 2026)
- **Temuan:** Header `x-vercel-id: sin1::iad1` menunjukkan API berjalan di Washington D.C. (AS) sementara Neon di Singapura, mengakibatkan muat awal hingga `5,1 detik`.
- **Perubahan:**
  - Menambahkan `"regions": ["sin1"]` di `apps/api/vercel.json`.
  - Menambahkan *Edge CDN Caching* (`s-maxage=30, stale-while-revalidate=300`) khusus pengunjung publik tanpa cookie, dan `private, no-store` untuk admin login.
  - Menambahkan 6 index PostgreSQL di `apps/api/src/db/schema.ts` + `db:push`.
  - Menambahkan **debounce 350ms** pada pencarian, `loading="lazy"` pada gambar, serta *skeleton loading cards*.
- **Hasil Terukur:** Muat paralel awal turun dari **2.440 ms → 309 ms** (~7,9x lebih cepat).

### 6. Fitur Unduh Rekap PDF Resmi (24 Des 2026)
- **Perubahan:**
  - Menambahkan tombol **Unduh Rekap PDF** berdampingan dengan **Unduh CSV / Excel** di `RekapKajian.jsx`.
  - Membuat generator `apps/admin-dashboard/src/lib/rekapPdf.js` (lazy-loaded `jspdf` + `jspdf-autotable`) dengan format tabel resmi A4 Portrait (`TAHUN` *merged/rowSpan*, `NO.` reset per tahun, `URAIAN`, `KET` kosong).

### 7. Perbaikan Login Mobile (iPhone/Safari) & Responsivitas Dashboard Admin (28 Des 2026)
- **Temuan 1:** Login di iPhone 12 selalu kembali ke halaman login karena browser mobile memblokir *third-party cookie* lintas domain `.vercel.app`.
  - **Solusi (`8cb8503`):** Menambahkan *Same-Origin Proxy* `/api/:path*` di `apps/admin-dashboard/vercel.json`, mengarahkan `api.js` & `auth.js` ke *same-origin* pada mode production, serta menonaktifkan `crossSubDomainCookies` dengan `SameSite=Lax`.
- **Temuan 2:** Dashboard Admin tampak *zoom-in* di iPhone 12 karena sidebar fixed (`w-64` / `ml-64`) tetap muncul di layar 390px.
  - **Solusi (`2a4102a`):** Mengubah sidebar menjadi *slide-over drawer* di mobile, merapikan Header & StatCard, serta mengubah tabel dokumen menjadi kartu mobile (`md:hidden`).

### 8. Edit Email & Reset Password, Auto-Scroll Filter, Perbaikan `viewCount`, & Kartu Mobile Menyeluruh (28 Des 2026)
- **Temuan 1 — Tidak bisa edit email pengguna:**
  - **Solusi:** Membuka input **Email Login** dan menambahkan **Reset Password Baru (opsional, min. 8 karakter)** di `UserManagement.jsx` & `PUT /api/users/:id` (`user.routes.ts`) lengkap dengan pengecekan duplikat email (`409`) dan hashing password via `better-auth/crypto` (`hashPassword`).
- **Temuan 2 — Filter di Katalog Publik tidak *auto-scroll* ke daftar kajian:**
  - **Solusi:** Menambahkan `catalogSectionRef` + `scroll-mt-20` pada bagian *"Publikasi Policy Paper"* di `PublicCatalog.jsx` dan memicu `scrollIntoView({ behavior: 'smooth' })` setiap kali filter/search/paginasi berubah atau tombol **"Tampilkan X Kajian"** di mobile diklik.
- **Temuan 3 — Angka `Dilihat` (`viewCount`) ikut bertambah saat Admin membuka halaman Edit:**
  - **Akar Masalah:** `GET /api/documents/:id` langsung memanggil `incrementViews()`, padahal halaman Edit Admin juga memanggil endpoint tersebut untuk memuat form.
  - **Solusi:** Menghapus `incrementViews()` dari `GET /api/documents/:id`, menambahkan endpoint khusus `POST /api/documents/:id/view`, dan memanggilnya **hanya** dari halaman Detail Publik (`DetailKatalog.jsx`) dengan pengaman `sessionStorage` (1x hitung per sesi per dokumen).
- **Temuan 4 — Halaman Manajemen Pengguna, Unit Kerja, & Rekap masih harus geser tabel ke samping di HP:**
  - **Solusi:** Menambahkan tampilan **kartu vertikal mobile (`md:hidden`)** pada `UserManagement.jsx`, `UnitKerja.jsx`, dan `RekapKajian.jsx` agar seluruh halaman (publik maupun admin) nyaman dipakai di iPhone tanpa geser horizontal.

### 9. Migrasi Data Balitbangda v1 → v2 (29 Des 2026)
- **Perubahan:**
  - Membersihkan 5 dokumen contoh (*seed*) lama di database Neon & Google Drive v2.
  - Menjalankan skrip migrasi otomatis dari folder Google Drive v1 (`1_ETlnvrUrDQRnflWAY4MY8YB_JoXYSnd`) menggunakan Google Drive API `files.copy` + `makeDriveFilePublic` sehingga seluruh **41 file PDF** & **35 gambar cover yang cocok** disalin sebagai file milik sistem v2 di `BALITBANGDA_POLICY_PAPER/{Tahun}/PDF` & `Cover` (2021: 9, 2022: 10, 2023: 9, 2024: 12, 2025: 1) dengan pemetaan 100% akurat ke 4 Unit Kerja.
- **Pelajaran:** Menggunakan `files.copy` server-to-server di Google Drive API jauh lebih cepat, aman dari error bandwidth, menjaga arsip v1 tetap utuh, dan tetap mempertahankan fitur **Smart Trash** di sistem v2.

### 10. Optimasi SEO & Pengindeksan Mesin Pencari (29 Des 2026)
- **Perubahan:**
  - **Dynamic `sitemap.xml`** (`GET /api/sitemap.xml` di `apps/api/src/index.ts`, di-proxy ke `https://balitbangdaprov.vercel.app/sitemap.xml` via `apps/admin-dashboard/vercel.json`) dengan **Edge CDN Cache 1 jam** (`s-maxage=3600`) yang otomatis mendaftarkan `/katalog`, `/rekap`, dan seluruh halaman `/katalog/detail/:id`.
  - **`robots.txt`** (`apps/admin-dashboard/public/robots.txt`) mengizinkan crawling halaman publik, melarang `/admin/*`, dan menunjuk ke `sitemap.xml`.
  - **Upgrade `index.html`**: mengganti `lang="en"` → `lang="id"`, menambahkan meta description, keywords, Open Graph, Twitter Card, dan canonical URL.
  - **Dynamic SEO & JSON-LD (`src/lib/seo.js`)**: memasang `<title>`, `<meta description>`, canonical, JSON-LD `WebSite` / `ScholarlyArticle`, dan tag `citation_*` (standar Google Scholar) per halaman publik, serta `noindex, nofollow` pada halaman Login & Dashboard Admin.
  - **Verifikasi Google Search Console (30 Des 2026):** Menambahkan meta tag `google-site-verification` di `apps/admin-dashboard/index.html` untuk verifikasi kepemilikan domain `https://balitbangdaprov.vercel.app`.
- **Pelajaran:** Pada aplikasi React SPA + Vercel gratis, kombinasi `sitemap.xml` dinamis (dengan Edge Cache), `robots.txt`, meta `citation_*`, dan JSON-LD `ScholarlyArticle` memaksimalkan indeksasi tanpa membebani kuota server maupun database.

