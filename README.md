# 0118_API_BacaLog — Backend REST API BacaLog

- **Nama:** Ilham Saputra
- **NIM:** 20240140118
- **Kelas:** D
- **Mata Kuliah:** Pengembangan Aplikasi Mobile (PAM) 2026 — Teknologi Informasi UMY
- **Repositori Mobile Terkait:** `0118_BacaLog`

---

## Ringkasan Arsitektur

**`0118_API_BacaLog`** adalah layanan backend RESTful API berbasis **Node.js**, **Express.js (`v4.19.2`)**, dan **MySQL (`mysql2`)** dengan autentikasi **JWT (Access Token `1h` + Refresh Token `7d`)** serta *one-way hashing* kata sandi menggunakan **bcrypt**. Seluruh akses data terisolasi secara multi-tenant menggunakan klaim `user_id` dari payload JWT.

### Struktur Folder Proyek

```text
0118_API_BacaLog/
├── src/
│   ├── config/
│   │   ├── env.js              # Konfigurasi environment (.env) & rahasia JWT
│   │   ├── db.js               # Pool koneksi MySQL (mysql2/promise)
│   │   └── initSchema.js       # Verifikasi & inisialisasi 6 tabel relasional saat startup
│   ├── middleware/
│   │   ├── authMiddleware.js   # Verifikasi header Authorization Bearer JWT
│   │   └── errorHandler.js     # Penanganan terpusat error 404 dan 500
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── dashboardController.js
│   │   ├── kategoriController.js
│   │   ├── bacaanController.js
│   │   ├── progresController.js
│   │   ├── targetController.js
│   │   └── profilController.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── dashboardRoutes.js
│   │   ├── kategoriRoutes.js
│   │   ├── bacaanRoutes.js
│   │   ├── progresRoutes.js
│   │   ├── targetRoutes.js
│   │   ├── profilRoutes.js
│   │   └── index.js            # Router utama /api + GET /api/health
│   └── app.js                  # Inisialisasi instance Express & middleware
├── tests/
│   └── smoke_test.js           # Pengujian otomatis registrasi route, validasi, & otorisasi JWT
├── database.sql                # Skema DDL 6 tabel MySQL + seeder awal
├── JALANKAN_BACKEND.bat        # Peluncur otomatis MySQL (3306) & API (5000) di Windows
├── .env.example                # Contoh variabel lingkungan
├── package.json
└── server.js                   # Entrypoint utama menjalankan server HTTP
```

---

## Daftar Endpoint REST API (28 Endpoint)

| Modul | Metode | Endpoint | Autentikasi | Keterangan |
|---|---|---|---|---|
| **Health** | `GET` | `/api/health` | Publik | Cek status server dan koneksi MySQL |
| **Auth** | `POST` | `/api/auth/register` | Publik | Registrasi akun baru (`bcrypt` + JWT) |
| **Auth** | `POST` | `/api/auth/login` | Publik | Login & penerbitan Access + Refresh Token |
| **Auth** | `POST` | `/api/auth/refresh` | Refresh Token | Penerbitan ulang Access Token |
| **Auth** | `POST` | `/api/auth/logout` | Bearer JWT | Menghapus `refresh_token` pengguna |
| **Dashboard** | `GET` | `/api/dashboard/statistik` | Bearer JWT | Statistik ringkas bacaan & halaman |
| **Kategori** | `GET` | `/api/kategori?search=` | Bearer JWT | Daftar & pencarian kategori topik |
| **Kategori** | `POST` | `/api/kategori` | Bearer JWT | Tambah kategori topik baru |
| **Kategori** | `PUT` | `/api/kategori/{id}` | Bearer JWT | Ubah data kategori topik |
| **Kategori** | `DELETE` | `/api/kategori/{id}` | Bearer JWT | Hapus kategori topik (`CASCADE`) |
| **Bacaan** | `GET` | `/api/bacaan?search=&status_baca=&kategori_id=` | Bearer JWT | Daftar, pencarian, filter folder kategori, & status baca |
| **Bacaan** | `POST` | `/api/bacaan` | Bearer JWT | Tambah bahan bacaan baru |
| **Bacaan** | `PUT` | `/api/bacaan/{id}` | Bearer JWT | Ubah bahan bacaan & status |
| **Bacaan** | `DELETE` | `/api/bacaan/{id}` | Bearer JWT | Hapus bahan bacaan (`CASCADE`) |
| **Progres** | `GET` | `/api/progres?search=` | Bearer JWT | Daftar & pencarian log progres belajar |
| **Progres** | `POST` | `/api/progres` | Bearer JWT | Tambah log progres & sinkron status baca |
| **Progres** | `PUT` | `/api/progres/{id}` | Bearer JWT | Ubah ringkasan & halaman dicapai |
| **Progres** | `DELETE` | `/api/progres/{id}` | Bearer JWT | Hapus log catatan progres |
| **Target** | `GET` | `/api/target?search=` | Bearer JWT | Daftar target baca & capaian tertinggi |
| **Target** | `POST` | `/api/target` | Bearer JWT | Tetapkan target baca periodik |
| **Target** | `PUT` | `/api/target/{id}` | Bearer JWT | Perbarui target, deadline, atau status |
| **Target** | `DELETE` | `/api/target/{id}` | Bearer JWT | Hapus target baca periodik |
| **Profil** | `GET` | `/api/profil` | Bearer JWT | Ambil profil & bio belajar pengguna |
| **Profil** | `PUT` | `/api/profil` | Bearer JWT | Perbarui profil & ganti password (`bcrypt`) |
| **Fokus** | `GET` | `/api/profil/fokus?search=` | Bearer JWT | Daftar & pencarian catatan fokus |
| **Fokus** | `POST` | `/api/profil/fokus` | Bearer JWT | Tambah catatan fokus belajar |
| **Fokus** | `PUT` | `/api/profil/fokus/{id}` | Bearer JWT | Ubah catatan fokus belajar |
| **Fokus** | `DELETE` | `/api/profil/fokus/{id}` | Bearer JWT | Hapus catatan fokus belajar |

---

## Panduan Instalasi & Menjalankan Lokal

1. **Impor Database MySQL (`bacalog_db`):**
   - Jalankan MySQL (misal lewat XAMPP port `3306`), lalu impor berkas `database.sql`.
2. **Konfigurasi Environment:**
   ```bash
   cp .env.example .env
   ```
3. **Instalasi Dependensi & Jalankan Server:**
   ```bash
   npm install
   npm start
   ```
   - URL dari Android Emulator: `http://10.0.2.2:5000/api/`
4. **Menjalankan Smoke Test Otomatis:**
   ```bash
   npm test
   ```

---

## Progress Mingguan (Pertemuan 9 – Pertemuan 16)

| Pertemuan | Tanggal | Ringkasan Progres | Commit Hash |
|---|---|---|---|
| **Pertemuan 9** | 28 November 2026 | Pemisahan & modularisasi backend API (`config`, `middleware`, `controllers`, `routes`, `tests`), verifikasi 28 endpoint REST API (27 endpoint SRS + `/api/health`), dan smoke test otomatis (`22/22` lulus). | `c22fef3`, `ebd86a4`, `e61f033`, `7f4dfe1`, `8fdad82`, `a6d3c3a`, `85ba124`, `a26820e`, `4a57ca7` |
| **Pertemuan 10** | 2 Desember 2026 | Penambahan cakupan smoke test filter folder `kategori_id` pada `GET /api/bacaan` (24/24 lulus) serta pembaruan dokumentasi parameter endpoint API agar selaras dengan SRS v1.1 dan fitur foldering aplikasi mobile. | `f50d796` |
| **Pertemuan 11** | 12 Desember 2026 | Penguatan validasi input backend (`validators.js` untuk batas panjang `VARCHAR`, spasi kosong, angka ketat tanpa campuran huruf/overflow `INT`, tanggal kalender ISO, dan parameter query/path aman) serta perluasan `smoke_test.js` (`39/39` lulus). | `24db1e0`, `aec5f23`, `da6800b`, `9d1ef4b` |
| **Pertemuan 12** | 13–14 Desember 2026 | Sinkronisasi konsumsi endpoint REST API dan filter folder/status oleh seluruh layar antarmuka BacaLog Modern di aplikasi Android. | `eeae522` |
| **Pertemuan 13–15** | 15–25 Desember 2026 | Pengujian integrasi end-to-end server Express (port `5000`) dan database MySQL (`bacalog_db` di port `3306`) dengan aplikasi Android emulator (JWT Refresh Token, validasi negatif input, & pencatatan progres PDF). | `eeae522` |
| **Pertemuan 16** | 25–29 Desember 2026 | Verifikasi ulang **39/39 smoke test API lulus** (`npm test`), audit `.gitignore` / `.env` / `database.sql`, serta finalisasi `README.md` siap pengumpulan Project Akhir. | _(lihat HEAD `main`)_ |
| **Pertemuan 14** | Desember 2026 | *Akan diperbarui sesuai progres mingguan bulan Desember.* | - |
| **Pertemuan 15** | Desember 2026 | *Akan diperbarui sesuai progres mingguan bulan Desember.* | - |
| **Pertemuan 16** | Desember 2026 | *Akan diperbarui sesuai progres mingguan bulan Desember.* | - |
