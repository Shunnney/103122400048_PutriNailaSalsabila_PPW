# Laporan Deployment & Panduan Penggunaan — Inventaris Toko

Dokumen ini menjelaskan informasi deployment aplikasi **Inventaris Toko** di Vercel serta panduan lengkap untuk membuka website, melakukan login/registrasi, dan menggunakan seluruh fitur yang tersedia.

---

## 1. Informasi Deployment

| Informasi | Keterangan |
| :--- | :--- |
| **Nama Aplikasi** | Inventaris Toko (`inventaris-fe`) |
| **Platform Hosting** | Vercel |
| **URL Production** | https://103122400048putrinailasalsabilappw.vercel.app |
| **Project Vercel** | `103122400048_putrinailasalsabila_ppw-inventaris-fe` (Team: `lalaland4`) |
| **Repository GitHub** | https://github.com/Shunnney/103122400048_PutriNailaSalsabila_PPW |
| **Branch Production** | `main` (Commit terakhir: `1e0e673`) |
| **ID Deployment** | `dpl_H1tYZSAetUq4BPkPEyAzbGDYYrmL` (`READY`) |
| **Stack Frontend** | React 19, TypeScript, Vite 8 |
| **Mode Operasional** | **Frontend Standalone (`localStorage`)** — berjalan langsung di browser tanpa memerlukan server backend/database eksternal |

### Arsitektur Mode Standalone
Pada deployment frontend ini, aplikasi secara otomatis menggunakan penyimpanan lokal browser (`localStorage` melalui `src/localStore.ts`) selama environment variable `VITE_API_URL` tidak diatur. Dengan demikian:
- Seluruh alur autentikasi, CRUD kategori & produk, filter stok, serta fitur Asisten AI langsung dapat digunakan tanpa error koneksi backend.
- Data perubahan tersimpan per browser/perangkat masing-masing pengguna.
- Apabila di kemudian hari ingin disambungkan ke backend NestJS (`inventaris-be`), cukup tambahkan environment variable `VITE_API_URL` (contoh: `https://<domain-backend>/api`) di pengaturan Vercel lalu lakukan redeploy.

---

## 2. Tata Cara Membuka Website & Login

### Langkah 1: Buka Alamat Website
1. Buka browser (Chrome, Edge, Firefox, atau Safari).
2. Kunjungi URL production:
   **https://103122400048putrinailasalsabilappw.vercel.app**
3. Halaman awal akan menampilkan form **Masuk** (*Inventaris Toko*).

### Langkah 2: Masuk (Login) Menggunakan Akun Demo
Anda dapat langsung masuk menggunakan akun demo yang sudah tersedia secara otomatis:
- **Email**: `budi@example.com`
- **Password**: `rahasia123`

1. Masukkan email dan password di atas pada form **Masuk**.
2. Klik tombol **Masuk**.
3. Jika berhasil, halaman dashboard **Inventaris Toko** akan langsung terbuka dan email akun tampil di pojok kanan atas.

### Alternatif: Mendaftar Akun Baru (Register)
Jika ingin membuat akun baru sendiri:
1. Pada halaman login, klik tautan **Daftar** di samping teks *"Belum punya akun?"*.
2. Masukkan **Email** dengan format valid (contoh: `nama@example.com`).
3. Masukkan **Password** minimal **8 karakter**.
4. Klik tombol **Daftar** — akun akan dibuat dan Anda otomatis masuk ke dashboard.

### Keluar (Logout)
- Klik tombol **Logout** di pojok kanan atas halaman dashboard untuk mengakhiri sesi dan kembali ke halaman login.

---

## 3. Panduan Penggunaan Fitur Aplikasi

### A. Asisten AI Gemini
Panel **✨ Asisten AI Gemini** terletak di bagian atas dashboard dan memiliki 2 tab:

1. **Tab Analisis & Restock**
   - Klik tombol **✨ Analisis Stok Sekarang** (atau **Perbarui Analisis** setelah data diubah).
   - Aplikasi akan menampilkan:
     - **Status Kesehatan Stok** (`SEHAT`, `PERHATIAN`, atau `KRITIS`).
     - **Ringkasan Statistik**: Total Produk, Nilai Inventaris (Rp), Stok Menipis, dan Stok Habis.
     - **Ringkasan & Sorotan Utama** kondisi inventaris saat ini.
     - **Tabel Rekomendasi Prioritas Restock** berisi daftar produk yang stoknya habis/menipis beserta saran jumlah penambahan unit.

2. **Tab Chat Inventaris**
   - Klik salah satu tombol pertanyaan cepat (*quick prompt*), misalnya:
     - *"Produk apa saja yang stoknya menipis atau habis?"*
     - *"Berapa total nilai inventaris toko saat ini?"*
     - *"Kategori mana yang punya produk terbanyak?"*
     - *"Buatkan prioritas restock untuk minggu ini"*
   - Atau ketik pertanyaan sendiri (termasuk nama/SKU produk tertentu) lalu klik **Kirim**.
   - Klik **Reset** untuk membersihkan riwayat percakapan.

### B. Kelola Kategori
1. **Tambah Kategori**: ketik nama kategori baru di kolom *"Nama kategori baru"*, lalu klik **Tambah**.
2. **Lihat Jumlah Produk**: setiap chip kategori menampilkan jumlah produk di dalamnya, contoh `Minuman (2)`.
3. **Hapus Kategori**: klik ikon `×` pada chip kategori lalu konfirmasi.
   > **Catatan:** Kategori yang masih digunakan oleh produk tidak dapat dihapus sampai produknya dipindahkan ke kategori lain atau dihapus terlebih dahulu.

### C. Kelola Produk (Tambah, Edit, Hapus & Generate Deskripsi AI)
1. **Tambah Produk Baru**:
   - Isi kolom **Nama**, **SKU** (harus unik), **Kategori**, **Harga (Rp)**, **Stok**, dan **Batas stok menipis**.
   - Untuk mengisi deskripsi secara otomatis, ketik minimal **Nama** produk lalu klik tombol **✨ Buat dengan Gemini** di sebelah label *Deskripsi*.
   - Klik tombol **Tambah Produk**.
2. **Edit Produk**:
   - Klik tombol **Edit** pada baris produk di tabel Daftar Produk.
   - Form bagian atas akan terisi otomatis dengan data produk tersebut. Ubah data yang diinginkan lalu klik **Simpan Perubahan** (atau **Batal** untuk membatalkan).
3. **Hapus Produk**:
   - Klik tombol **Hapus** pada baris produk lalu konfirmasi penghapusan.

### D. Pencarian & Filter Produk
Di bagian **Daftar Produk**, Anda dapat menyaring tabel dengan:
- **Kolom Pencarian**: ketik nama produk atau SKU untuk menyaring secara real-time.
- **Dropdown Kategori**: pilih kategori tertentu atau *"Semua kategori"*.
- **Checkbox "Stok menipis saja"**: centang untuk hanya menampilkan produk dengan `stok <= batas minimal` (produk jenis ini juga ditandai dengan badge kuning **Menipis**).

---

## 4. Data Demo Awal & Cara Reset Data

Saat pertama kali dibuka di browser, aplikasi otomatis menyiapkan data awal agar semua fitur (termasuk filter stok menipis dan analisis restock) langsung terlihat:
- **3 Kategori**: `Minuman`, `Makanan Ringan`, `Alat Tulis`
- **5 Produk Contoh**:
  - `Kopi Arabika Gayo 250g` (`KOP-001`) — stok aman (`18/5`)
  - `Teh Hijau Botol 500ml` (`TEH-002`) — stok menipis (`3/10`)
  - `Keripik Singkong Balado 150g` (`SNK-003`) — stok habis (`0/8`)
  - `Biskuit Cokelat Oat 200g` (`SNK-004`) — stok aman (`25/6`)
  - `Buku Catatan A5 Grid` (`ATK-005`) — stok menipis (`4/5`)

### Mereset Data ke Kondisi Awal
1. Tekan `F12` di browser untuk membuka **DevTools**.
2. Buka tab **Application** (Chrome/Edge) atau **Storage** (Firefox) → **Local Storage**.
3. Hapus key `inventaris_standalone_db_v1`.
4. Refresh halaman (`F5`).

---

## 5. Catatan Akses Publik (Vercel Deployment Protection)

Jika saat membuka URL Vercel muncul halaman login **Vercel Authentication** untuk pengunjung lain:
1. Buka dashboard Vercel: https://vercel.com/lalaland4/103122400048_putrinailasalsabila_ppw-inventaris-fe/settings/deployment-protection
2. Nonaktifkan **Vercel Authentication** (atau ubah agar Production tidak terproteksi) lalu klik **Save** supaya tautan dapat diakses secara publik tanpa login akun Vercel.
