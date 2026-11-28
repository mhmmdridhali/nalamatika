# Database Nalamatika (`db/`)

Direktori ini menyimpan seluruh berkas skema Postgres, kebijakan Row Level Security (RLS), data _seed_ non-rahasia, dan tes otomatis RLS.

## Sumber Kebenaran & Sinkronisasi Migrasi

1. **Sumber kebenaran:** seluruh perubahan skema, enum, trigger, kebijakan RLS, dan _seed_ awal ditulis sebagai berkas SQL berurutan di `db/migrations/` dan disinkronkan identik ke `supabase/migrations/`.
2. Jalankan `pnpm db:check-sync` (juga otomatis di CI) untuk memastikan kedua direktori selalu identik.
3. **Jangan pernah** mengubah skema tabel atau kebijakan RLS secara manual melalui Dashboard Supabase produksi (`nalamatika-prod`).
4. **Keamanan Public Repo (`K-14` Opsi B):** hanya kode migrasi, _seed_ default (`app_settings`, `heartbeat`), dan 28 unit Reguler awal berstatus `draft` yang masuk Git. Bank soal dan materi asli milik guru hanya berada di database Supabase.

## Arsitektur Keamanan & RLS (Ringkas)

- **RLS aktif di seluruh 27 tabel `public`** dengan kebijakan tolak-secara-default (`ENABLE ROW LEVEL SECURITY`).
- **Fungsi helper terisolasi:** fungsi `SECURITY DEFINER` (`private.is_superadmin()`, `private.is_teacher()`, `private.teacher_can_edit_content()`, `private.is_active_teacher_of()`, `private.can_read_attempt()`, serta trigger auth/unit) ditempatkan di skema non-ekspos `private` dengan `SET search_path = ''`, tidak di `public`.
- **Tanpa `auth.role()` / `user_metadata`:** seluruh kebijakan memakai `TO authenticated` atau `TO anon` dipasangkan dengan `(select auth.uid())` dan tabel `public.profiles` / `public.teacher_students` / `public.teacher_settings`.
- **Anti-eskalasi kolom sensitif:** trigger `private.protect_profile_sensitive_columns()` dan kebijakan `UPDATE` (`USING` + `WITH CHECK`) pada `public.profiles` menolak perubahan kolom `role`, `is_active`, `email`, atau `id` oleh klien non-superadmin.
- **Pemisahan kunci jawaban & catatan pribadi:**
  - `questions`, `question_options`, dan `question_keys` memiliki **0 akses** bagi peran `anon`, `pending`, dan `student`.
  - `teacher_notes` hanya dapat diakses oleh guru penulisnya untuk siswa aktif miliknya (termasuk tersembunyi dari `superadmin` melalui RLS).
- **Integritas relasi & XP:**
  - `uq_teacher_students_active` menjaga maksimal 1 guru aktif per siswa sambil mempertahankan riwayat baris `removed`.
  - `xp_events` memiliki kendala unik `(student_id, kind, ref_id)` agar pemberian poin idempoten.
  - Setiap unit baru otomatis mendapat 4 aktivitas `QUIZ` (`FND`, `APP`, `ADV`, `MST`) berstatus `draft` melalui trigger `on_unit_created_create_quizzes`.

## Pengujian RLS Terisolasi (`db/tests/`)

- Berkas uji `db/tests/01_rls_and_schema.sql` memverifikasi audit metadata RLS/fungsi, hasil _seed_, trigger `auth.users` → `profiles`, kendala unik, matriks akses (`anon`, `pending`, 2 siswa, 2 guru dengan `can_edit_content = true/false`, `superadmin`), alur siswa dikeluarkan (`removed`), dan anti-eskalasi kolom `role`.
- Skrip `pnpm test:rls` (`scripts/run-rls-tests.mjs`) **memiliki pengaman anti-cloud** yang menolak segala host non-lokal agar tes tidak pernah menyentuh `nalamatika-prod`.
- Pada CI GitHub Actions (`ubuntu-latest`), job `rls` menyalakan Supabase lokal terisolasi dan menjalankan `pnpm test:rls` di dalam transaksi `BEGIN ... ROLLBACK`.

## Bootstrap Superadmin Pertama & Guru Pertama

Setelah seluruh migrasi diterapkan ke `nalamatika-prod`, lakukan promosi satu kali lewat **Supabase Dashboard → SQL Editor** (tidak ada UI pendaftaran publik untuk `superadmin` atau `teacher`):

1. Daftar akun developer terlebih dahulu melalui halaman login/daftar standar (email+sandi atau Google OAuth) sehingga baris `public.profiles` otomatis terbuat dengan `role = 'pending'`.
2. Jalankan SQL berikut di **SQL Editor** `nalamatika-prod` untuk mempromosikan akun developer menjadi `superadmin` (ganti `<EMAIL_DEVELOPER>`):

```sql
UPDATE public.profiles
SET role = 'superadmin', is_active = true
WHERE lower(email) = lower('<EMAIL_DEVELOPER>')
RETURNING id, email, role, is_active;
```

3. _(Untuk M2 dan seterusnya)_ Ketika guru pertama (klien) mendaftar dan memiliki baris `profiles` (`role = 'pending'`), guru pertama dipromosikan oleh `superadmin` lewat UI `/admin/guru` (atau SQL awal dengan `can_edit_content = true` sesuai `Spec.md` `D-06`).
