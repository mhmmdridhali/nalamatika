# ADR-S3: Supabase Paket Gratis, `pg_cron`, dan Alur Tes RLS

- **Status:** Diputuskan (M0 Spike S3)
- **Rujukan:** `PRD.md` bagian 8, 12, 14, 16 (`S3`).

## Konteks

Organisasi Supabase `Dem Minerva` menggunakan paket gratis dengan kuota maksimal 2 proyek aktif (proyek paused tidak dihitung kuota), database 500 MB per proyek, dan _auto-pause_ setelah 7 hari inaktivitas. Di sisi lain, perubahan skema dan kebijakan RLS harus diuji otomatis secara lokal dan di CI tanpa merusak proyek produksi.

## Keputusan

1. **Alokasi proyek cloud `Dem Minerva` (dibuat di M0):**
   - `nalamatika-dev` (`uuvhppodbsdwdqgcdqew`, region `ap-southeast-1`): lingkungan `dev/staging` dan preview Vercel.
   - `nalamatika-prod` (`kjdzpyntiwvuslwtfwyp`, region `ap-southeast-1`): lingkungan produksi dari branch `main`.
   - Kedua proyek menggunakan API key model baru Supabase: `sb_publishable_...` (pengganti `anon` untuk klien/SSR) dan `sb_secret_...` (pengganti `service_role`, hanya server).

2. **Sumber kebenaran migrasi & sinkronisasi CLI:**
   - Berkas migrasi SQL berada di `db/migrations/` sesuai `PRD.md` bagian 12.
   - Karena Supabase CLI membaca `supabase/migrations/`, pada M1 skrip pembantu atau tautan sinkronisasi memastikan seluruh berkas dari `db/migrations/` dijalankan secara deterministik oleh `supabase db reset` / `supabase migration up`. Tidak ada perubahan skema manual di Dashboard produksi.

3. **Alur pengembangan dan tes RLS lokal / CI:**
   - **CI (`ubuntu-latest`) & mesin dengan Docker:** menjalankan `supabase start` (Postgres + Auth + Storage lokal), menerapkan seluruh migrasi di `db/migrations`, lalu menjalankan skrip uji RLS (`pnpm test:rls`) menggunakan minimal dua akun siswa, dua akun guru, dan klien anonim.
   - **Catatan lingkungan Windows M0:** Docker Desktop belum terpasang pada mesin pengembangan saat M0. Karena itu, `pnpm test:rls` dan CI GitHub Actions tetap menjadi gerbang otomatis penuh pada `ubuntu-latest` (yang memiliki Docker), sementara pengembang disarankan memasang Docker Desktop pada Checklist Verifikasi Manual sebelum masuk M1.

4. **Mitigasi _auto-pause_ 7 hari & `pg_cron`:**
   - **Keep-alive eksternal:** pemantau ketersediaan gratis (mis. UptimeRobot / Better Stack / Cloudflare Worker cron) memanggil `GET /api/health` setiap 2–3 hari; mulai M1 endpoint ini melakukan `SELECT` ringan ke `public.heartbeat`.
   - **`pg_cron` (paket gratis):** modul `pg_cron` tersedia di ekstensi Postgres Supabase dan dipakai untuk memperbarui baris `public.heartbeat (id = 1)` harian serta memangkas `cron.job_run_details` secara berkala agar tabel log cron tidak membengkak (sesuai rekomendasi dokumen resmi Supabase tentang `pg_cron`). Catatan: `pg_cron` di dalam database saja tidak selalu dihitung sebagai aktivitas API eksternal oleh sistem auto-pause Supabase, sehingga **pemantau HTTP eksternal ke `/api/health` tetap wajib**.

5. **Cadangan mingguan (paket gratis):**
   - Paket gratis Supabase tidak menyediakan backup harian terjadwal otomatis. GitHub Actions mingguan (`PRD.md` bagian 14) akan menjalankan `pg_dump` terenkripsi dan mengunggahnya ke penyimpanan privat dengan retensi 8 minggu, disertai latihan pemulihan sebelum peluncuran (M9).

6. **Runtime Node.js 24 LTS & Pengelolaan Env Vars Vercel:**
   - Proyek baru Vercel memakai Node.js 26 LTS secara default menurut dokumentasi resmi Vercel; Nalamatika mem-pin **Node.js 24 LTS** (`>=24.0.0 <25.0.0` di `package.json` `engines` dan Project Settings Vercel) agar seragam dengan CI dan `PRD.md`.
   - Variabel `NEXT_PUBLIC_*` disimpan di Vercel sebagai tipe `Config`, sedangkan `SUPABASE_SERVICE_ROLE_KEY` (`sb_secret_...`) dan `IP_HASH_SECRET` wajib disimpan sebagai tipe `Secret` (`vercel env add <KEY> <env> --type secret < file`) dengan nilai terpisah antara Preview (`nalamatika-dev`) dan Production (`nalamatika-prod`).
