# Database Nalamatika (`db/`)

Direktori ini menyimpan seluruh berkas skema Postgres, kebijakan Row Level Security (RLS), data _seed_ non-rahasia, dan tes otomatis RLS.

## Aturan Sumber Kebenaran Skema

1. Seluruh perubahan skema wajib ditulis sebagai berkas SQL migrasi di `db/migrations/` (dan disinkronkan ke `supabase/migrations/` untuk `supabase db reset` / `supabase migration up`).
2. **Jangan pernah** mengubah skema tabel atau kebijakan RLS secara manual melalui Dashboard Supabase produksi.
3. Hanya beberapa soal _dummy_ sintetis untuk pengujian dan daftar 28 unit Reguler awal (`draft`) yang boleh berada di `db/seed/` (`K-14` Opsi B). **Jangan pernah** memasukkan bank soal atau materi asli milik guru ke dalam Git.
4. Setiap tabel di skema `public` wajib mengaktifkan RLS (`ENABLE ROW LEVEL SECURITY`), menolak secara default, menggunakan klausa `TO authenticated` / `TO anon` dengan `(select auth.uid())`, serta tidak pernah memakai `auth.role()` maupun `user_metadata` untuk otorisasi.

## Bootstrap Superadmin Pertama (disiapkan pada M1)

Superadmin pertama (developer) akan dipromosikan satu kali melalui SQL (`UPDATE public.profiles SET role = 'superadmin' WHERE id = '...';`) setelah mendaftar melalui alur auth standar. Detail SQL dijalankan saat M1 selesai dimigrasi.
