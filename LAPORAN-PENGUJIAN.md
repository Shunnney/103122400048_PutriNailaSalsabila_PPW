# Laporan Pengujian, Indexing, dan Benchmark Query — `inventaris-be`

Laporan ini merangkum dokumentasi visual hasil pengujian otomatis (Unit Test, E2E Test, dan Code Coverage), penambahan index database menggunakan Prisma, serta benchmark performa query PostgreSQL pada backend `inventaris-be`.

---

## Ringkasan Hasil

| Tahap | Perintah / Pengujian | Hasil Utama |
| :--- | :--- | :--- |
| Unit Test (Final) | `npm test` | **5 test files / 37 tests passed** |
| E2E Test (Awal → Final) | `npm run test:e2e` | **26 tests passed → 32 tests passed** (2 test files) |
| Code Coverage | `npm run test:cov` | **54.16%** Stmts \| **55.81%** Branch \| **53.33%** Funcs \| **54.16%** Lines |
| Migrasi Index | `prisma migrate dev` | 2 index baru (`products_categoryId_idx`, `products_createdAt_idx`) |
| Benchmark 200.000 Baris | `EXPLAIN ANALYZE` (`bench.products`) | Execution Time: **57.677 ms – 62.118 ms** (`Parallel Seq Scan`, 8.332 buffers) |

---

## Bagian 1: Pengujian Unit Test, E2E Test, dan Code Coverage

### 1. Kondisi Awal Unit Test Gagal (Dependency Resolution Error)
![Kondisi awal unit test gagal](./docs/images/01-unit-test-awal-gagal.jpg)

Menjalankan `npm test` sebelum konfigurasi mocking dependency selesai menghasilkan kegagalan pada **4 test files (4 tests failed)** akibat error `TestingInjector.lookupComponentInParentModules` pada NestJS.

---

### 2. Unit Test Layer Service Berhasil
![Unit test layer service berhasil](./docs/images/02-unit-test-service-passed.jpg)

Setelah memperbaiki pengujian pada layer service (`categories.service.spec.ts` dan `products.service.spec.ts`), perintah `npm test -- service` berhasil meloloskan **2 test files (24 tests passed)** dalam waktu `3.26s`, termasuk skenario penanganan error seperti `NotFoundException` saat ID tidak ditemukan (`P2025`).

---

### 3. Seluruh Unit Test, Type-Check, dan Linter Berhasil
![Seluruh unit test, type-check, dan linter](./docs/images/03-unit-test-tsc-lint-passed.jpg)

Penambahan pengujian pada `products.controller.spec.ts` (termasuk verifikasi `JwtAuthGuard`), `categories.controller.spec.ts`, dan `auth.service.spec.ts` membuat seluruh unit test hijau (**5 test files / 37 tests passed** dalam `4.31s`), dilanjutkan pengecekan tipe dengan `npx tsc --noEmit` dan linting dengan `oxlint --type-aware`.

---

### 4. Pengujian End-to-End (E2E) Awal — 26 Tests Passed
![Pengujian E2E awal 26 tests passed](./docs/images/04-e2e-test-awal-26-passed.jpg)

Eksekusi `npm run test:e2e` pada `app.e2e-spec.ts` dan `inventaris.e2e-spec.ts` meloloskan **2 test files (26 tests passed)** dalam `6.12s`, mencakup alur registrasi/autentikasi, CRUD, hingga verifikasi penghapusan (`404` setelah dihapus dan `204` saat menghapus kategori yang tidak terpakai).

---

### 5. Laporan Code Coverage (`v8`)
![Laporan code coverage v8](./docs/images/05-coverage-report-v8.jpg)

Perintah `npm run test:cov` menghasilkan laporan cakupan kode dari **37 tests passed** dengan total keseluruhan **54.16% Statements**, **55.81% Branch**, **53.33% Functions**, dan **54.16% Lines**. Modul inti seperti `auth.service.ts`, `jwt-auth.guard.ts`, dan `categories.service.ts` mencapai **100%** statements dan lines.

---

### 6. Verifikasi Ulang Unit Test & Persiapan Skenario E2E Baru
![Verifikasi ulang unit test dan persiapan E2E](./docs/images/06-unit-test-ulang-dan-trigger-e2e.jpg)

Penambahan kasus uji baru pada `inventaris.e2e-spec.ts` (seperti pengujian filter `GET /products?lowStock=true`) diikuti dengan menjalankan ulang `npm test` (**5 test files / 37 tests passed** dalam `4.40s`) lalu memicu `npm run test:e2e`.

---

### 7. Penyesuaian Throttler & Hasil E2E Lengkap — 32 Tests Passed
![Penyesuaian throttler dan hasil E2E 32 tests passed](./docs/images/07-throttler-dan-e2e-32-passed.png)

Konfigurasi `ThrottlerModule` di `src/app.module.ts` disesuaikan berdasarkan `process.env.NODE_ENV` agar rate limiter tidak menghambat pengujian otomatis. Hasil akhir `npm run test:e2e` meloloskan **2 test files (32 tests passed)** dalam `4.28s` (`inventaris.e2e-spec.ts` berjumlah 31 tests).

---

## Bagian 2: Penambahan & Verifikasi Index Database (Prisma & PostgreSQL)

### 8. Penambahan Index pada `schema.prisma` dan Migrasi Prisma
![Penambahan index di schema.prisma dan migrasi](./docs/images/08-schema-prisma-add-indexes.png)

Menambahkan `@@index([categoryId])` dan `@@index([createdAt])` pada model `Product` di `prisma/schema.prisma`. Migrasi Prisma menghasilkan folder `20261210163307_add_product_indexes`, menyinkronkan database dengan schema, serta men-generate ulang **Prisma Client v6.19.3**.

---

### 9. Verifikasi Isi File SQL Migrasi (`migration.sql`)
![Isi file migration.sql](./docs/images/09-migration-sql-create-index.png)

Pemeriksaan isi `prisma/migrations/20261210163307_add_product_indexes/migration.sql` memastikan terdapat dua perintah pembuatan index baru, yaitu `CREATE INDEX "products_categoryId_idx"` dan `CREATE INDEX "products_createdAt_idx"`.

---

### 10. Panduan Cara Uji dan Harapan Verifikasi Index
![Panduan cara uji dan harapan](./docs/images/10-panduan-uji-index.png)

Daftar kriteria pengujian optimasi index: memastikan file migrasi memuat dua `CREATE INDEX`, memverifikasi keempat index melalui `pg_indexes` di pgAdmin, serta memastikan `npm test` (37 test) dan `npm run test:e2e` (32 test) tetap hijau.

---

### 11. Verifikasi Daftar Index di PostgreSQL (pgAdmin 4)
![Verifikasi pg_indexes di pgAdmin 4](./docs/images/11-pgadmin-verifikasi-indexes.jpg)

Menjalankan `SELECT indexname FROM pg_indexes WHERE tablename = 'products'` pada database `inventaris` di pgAdmin 4. Output menampilkan 4 index sesuai harapan: `products_pkey`, `products_sku_key`, `products_categoryId_idx`, dan `products_createdAt_idx` (runtime `294 msec`).

---

## Bagian 3: Benchmark Performa Query (`EXPLAIN ANALYZE` pada 200.000 Data)

### 12. Pembuatan Schema & 200.000 Data Dummy Benchmark
![Pembuatan schema bench dan 200.000 data dummy](./docs/images/12-pgadmin-bench-200k-data.png)

Membuat schema terisolasi `bench` beserta tabel `bench.products` yang diisi **200.000 baris** data produk dummy menggunakan `generate_series(1, 200000)`, lalu menjalankan `ANALYZE bench.products;` untuk memperbarui statistik planner (selesai dalam `3 secs 365 msec`).

---

### 13. Benchmark Query 1 — Filter `categoryId` + `ORDER BY createdAt DESC`
![EXPLAIN ANALYZE filter categoryId](./docs/images/13-pgadmin-explain-filter-category.png)

Pengujian `EXPLAIN ANALYZE` pada query filter `"categoryId" = 'cat-3' ORDER BY "createdAt" DESC LIMIT 20` di `bench.products` (tanpa index). PostgreSQL melakukan `Parallel Seq Scan` dengan `Rows Removed by Filter: 63333`, `Buffers: shared hit=8332`, `Planning Time: 0.105 ms`, dan **`Execution Time: 59.632 ms`**.

---

### 14. Benchmark Query 2 — Pengurutan Berdasarkan `createdAt`
![EXPLAIN ANALYZE order by createdAt](./docs/images/14-pgadmin-explain-order-createdat.jpg)

Pengujian `EXPLAIN ANALYZE SELECT * FROM bench.products ORDER BY "createdAt" ...`. Query memindai seluruh tabel menggunakan `Parallel Seq Scan` dan `Sort Method: top-N heapsort (Memory: 35kB)`, membaca `Buffers: shared hit=8332`, dengan `Planning Time: 0.111 ms` dan **`Execution Time: 62.118 ms`**.

---

### 15. Benchmark Query 3 — Filter Stok Rendah (`stock <= "minStock"`)
![EXPLAIN ANALYZE filter stok rendah](./docs/images/15-pgadmin-explain-low-stock.jpg)

Pengujian `EXPLAIN ANALYZE` pada query filter stok rendah `stock <= "minStock" ORDER BY "createdAt" DESC LIMIT 20 OFFSET 0`. Query menggunakan `Parallel Seq Scan` dengan `Rows Removed by Filter: 63024`, `Buffers: shared hit=8332`, `Planning Time: 0.090 ms`, dan **`Execution Time: 57.677 ms`**.
