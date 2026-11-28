# ADR-S3: Konsolidasi 1 Proyek Supabase Cloud dan Alur Tes RLS

- **Status:** Diputuskan & Disederhanakan (M0 Spike S3 — Opsi 1)
- **Rujukan:** `PRD.md` bagian 8, 12, 14, 16 (`S3`).

## Konteks

Organisasi Supabase `Dem Minerva` menggunakan paket gratis dengan kuota maksimal 2 proyek aktif dan _auto-pause_ setelah 7 hari tanpa aktivitas. Memelihara dua proyek cloud aktif (`dev` dan `prod`) menghabiskan seluruh kuota slot aktif organisasi sekaligus menggandakan pekerjaan konfigurasi Auth, secret, dan migrasi sejak awal.

## Keputusan

1. **Konsolidasi ke 1 Proyek Supabase Cloud Aktif (Opsi 1):**
   - **Proyek aktif tunggal:** `nalamatika-prod` (`kjdzpyntiwvuslwtfwyp`, region `ap-southeast-1`) dipakai bersama oleh pengembangan lokal (`.env.local`), Vercel Preview, dan Vercel Production.
   - **Proyek sementara `nalamatika-dev` (`uuvhppodbsdwdqgcdqew`):** di-_pause_ atau dihapus oleh developer agar hanya **1 dari 2 slot aktif** `Dem Minerva` yang terpakai dan seluruh konfigurasi cukup dilakukan 1×.
   - Menggunakan API key model baru Supabase: `sb_publishable_...` (klien/SSR) dan `sb_secret_...` (`SUPABASE_SERVICE_ROLE_KEY`, hanya server).

2. **Sumber kebenaran migrasi:**
   - Seluruh berkas migrasi SQL berada di `db/migrations/` sesuai `PRD.md` bagian 12. Tidak ada perubahan skema manual di Dashboard produksi.

3. **Alur tes RLS terisolasi (tanpa merusak DB produksi & tanpa Docker wajib di Windows):**
   - **CI GitHub Actions (`ubuntu-latest`):** menjalankan `supabase start` (Postgres + Auth + Storage lokal terisolasi), menerapkan seluruh migrasi di `db/migrations/`, lalu menjalankan `pnpm test:rls` dengan minimal dua akun siswa, dua akun guru, dan klien anonim.
   - **Lokal Windows tanpa Docker Desktop:** pengembang **tidak wajib** memasang Docker Desktop. Skrip `pnpm test:rls` dilengkapi guard agar **tidak pernah** menjalankan tes destruktif terhadap database cloud `nalamatika-prod` (hanya berjalan bila menargetkan Postgres lokal `127.0.0.1` / CI).

4. **Mitigasi _auto-pause_ 7 hari (tanpa `pg_cron`):**
   - Cukup memakai **satu pemantau HTTP eksternal gratis** (mis. UptimeRobot / Better Stack) yang memanggil `GET /api/health` setiap 2–3 hari sekali (diaktifkan di `M9` setelah endpoint melakukan `SELECT` ringan ke tabel `heartbeat`).
   - `pg_cron` tidak wajib diaktifkan agar database tetap sederhana dan bebas pemeliharaan log cron.

5. **Cadangan mingguan (paket gratis):**
   - Paket gratis Supabase tidak menyediakan backup harian terjadwal otomatis. Workflow GitHub Actions mingguan menjalankan `pg_dump` terenkripsi ke penyimpanan privat dengan retensi 8 minggu, disertai latihan pemulihan di `M9`.

6. **Runtime Node.js 24 LTS & Env Vars Vercel:**
   - Nalamatika mem-pin **Node.js 24 LTS** (`>=24.0.0 <25.0.0` di `package.json` `engines` dan Project Settings Vercel).
   - `NEXT_PUBLIC_*` (`Config`) serta `SUPABASE_SERVICE_ROLE_KEY` dan `IP_HASH_SECRET` (`Secret`) cukup diisi **1 set untuk `nalamatika-prod`** pada lingkungan Preview dan Production di Vercel.
