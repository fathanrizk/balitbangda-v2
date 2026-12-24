# Panduan Setup & Deployment — Balitbangda Policy Paper v2

Panduan singkat untuk menjalankan & men-deploy **Balitbangda Policy Paper v2** (`d:\Fathan\Project\balitbangda-v2`) yang kini dilengkapi:

- **Upload Langsung ke Google Drive** (Direct Resumable Upload, bebas batas 4,5 MB Vercel) + fallback **Input Link Google Drive**
- **Auto-Ambil Cover dari Halaman 1 PDF** & kompresi otomatis cover di browser
- **Smart Trash:** File hasil upload sistem otomatis dipindah ke _Trash_ Google Drive jika dokumen dihapus atau diganti
- **Modal Preview PDF** langsung di halaman detail & rekap
- **Halaman Rekap Tabel Publik (`/rekap`)** lengkap dengan filter per tahun/bidang dan tombol **Unduh Rekap (CSV/Excel)**
- **Manajemen Pengguna & Role (`/admin/users`)**: `SUPER_ADMIN` dan `ADMIN_BIDANG` (terikat ke Unit Kerja masing-masing)

---

## Yang Perlu Anda Siapkan

### 1. Database PostgreSQL Baru (Neon)

1. Buka [console.neon.tech](https://console.neon.tech) → buat project baru (misal `balitbangda-v2`, region `ap-southeast-1` Singapore).
2. Salin connection string `DATABASE_URL` (`postgresql://...?sslmode=require`).

### 2. Folder Google Drive Baru (Akun Sama dengan SIRENA)

1. Buka Google Drive akun yang sama dengan **SIRENA**.
2. Buat folder root baru di luar folder SIRENA, misalnya: **`BALITBANGDA_POLICY_PAPER`**.
3. Buka folder tersebut lalu salin **Folder ID** dari URL browser (`https://drive.google.com/drive/folders/<FOLDER_ID>`).
4. Ambil `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, dan `GOOGLE_REFRESH_TOKEN` yang sama persis dengan milik **SIRENA**.

> Sistem akan otomatis membuat subfolder `BALITBANGDA_POLICY_PAPER/{Tahun}/PDF` dan `BALITBANGDA_POLICY_PAPER/{Tahun}/Cover`, lalu mengatur izin file hasil upload menjadi _Anyone with the link can view_.

---

## Setup Lokal

### 1. Konfigurasi `apps/api/.env`

Salin `apps/api/.env.example` menjadi `apps/api/.env` lalu isi:

```env
DATABASE_URL=postgresql://user:pass@ep-xxx.neon.tech/neondb?sslmode=require
PORT=3001
BETTER_AUTH_SECRET=isi-string-acak-minimal-32-karakter
BETTER_AUTH_URL=http://localhost:3001
CORS_ORIGIN=http://localhost:5174

GOOGLE_CLIENT_ID=xxx.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=xxx
GOOGLE_REFRESH_TOKEN=xxx
GOOGLE_DRIVE_ROOT_FOLDER_ID=id_folder_BALITBANGDA_POLICY_PAPER
```

### 2. Sinkronisasi Database & Buat Akun Super Admin

```powershell
cd d:\Fathan\Project\balitbangda-v2\apps\api
npm.cmd run db:push
npx.cmd tsx src/db/create-admin.ts
# (Opsional) isi data awal Unit Kerja contoh:
npm.cmd run db:seed
```

Akun awal Super Admin:

- **Email:** `admin@admin.com`
- **Password:** `admin123`

### 3. Jalankan Server Lokal (2 Terminal)

```powershell
# Terminal 1 — Backend API (http://localhost:3001)
cd d:\Fathan\Project\balitbangda-v2\apps\api
npm.cmd run dev

# Terminal 2 — Frontend (http://localhost:5174)
cd d:\Fathan\Project\balitbangda-v2\apps\admin-dashboard
npm.cmd run dev
```

---

## Deployment ke Vercel (2 Project: API & Web)

1. Push folder `d:\Fathan\Project\balitbangda-v2` ke repository GitHub baru (atau branch v2).
2. Di Vercel Project **API** (`Root Directory: apps/api`), isi seluruh Environment Variables dari `apps/api/.env` (ubah `BETTER_AUTH_URL` ke URL API Vercel dan `CORS_ORIGIN` ke URL Frontend Vercel).
3. Di Vercel Project **Web** (`Root Directory: apps/admin-dashboard`), isi `VITE_API_URL` dengan URL API Vercel (tanpa garis miring di akhir).
