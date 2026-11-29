# Panduan Operasional & Peluncuran Rilis 1 (Nalamatika)

Dokumen ini merangkum langkah operasional, pengamanan produksi, pemantauan ketersediaan, dan prosedur cadangan untuk Rilis 1 **Nalamatika** sesuai `PRD.md` bagian 14 dan 15.1.

---

## 1. Pemantauan Kesehatan & Anti-Pause Supabase (`/api/health`)

Proyek Supabase paket gratis otomatis dijeda (_auto-pause_) bila tidak ada aktivitas selama 7 hari.

- **Endpoint pemantau:** `GET https://nalamatika.vercel.app/api/health`
  - Melakukan kueri ringan `SELECT id, beat_at FROM public.heartbeat WHERE id = 1`.
  - Mengembalikan HTTP `200` (`"status": "ok", "database": "connected"`) dengan header `Cache-Control: no-store`.
- **Konfigurasi pemantau eksternal (UptimeRobot / Better Stack):**
  - Jenis monitor: HTTP(s) GET ke `https://nalamatika.vercel.app/api/health`.
  - Interval: setiap **5 menit** hingga **1 hari** (jauh di bawah batas 7 hari).
  - Kata kunci verifikasi (opsional): `"database":"connected"`.

---

## 2. Autentikasi Produksi (Google OAuth, Custom SMTP, & Password Protection)

1. **Google OAuth Production (`Google Auth Platform`):**
   - Jika status aplikasi OAuth masih _Testing_, ubah ke **Production** (atau pastikan seluruh email siswa/guru uji ditambahkan ke _Test users_) agar siswa dan guru baru dapat masuk tanpa penolakan.
   - Callback URI Supabase tunggal: `https://kjdzpyntiwvuslwtfwyp.supabase.co/auth/v1/callback`.
2. **Evaluasi Custom SMTP (`Supabase Auth → SMTP Settings`):**
   - Selama pengembangan `M0–M8`, _Confirm email_ dimatikan agar pendaftaran langsung aktif tanpa SMTP kustom.
   - Menjelang peluncuran publik dengan pendaftaran email mandiri yang membutuhkan konfirmasi email maupun pengiriman email atur ulang kata sandi skala nyata, pasang Custom SMTP (mis. **Resend** atau **Brevo** pada domain terverifikasi) karena batas email bawaan Supabase sangat terbatas (~2 email/jam).
3. **Leaked Password Protection (`Supabase Auth → Password Security`):**
   - Hasil pemindaian `get_advisors` Supabase mencatat `auth_leaked_password_protection` belum aktif.
   - Aktifkan **Prevent use of leaked passwords** di Dashboard Supabase `nalamatika-prod` untuk menolak kata sandi yang bocor di HaveIBeenPwned.

---

## 3. Cadangan Terenkripsi Mingguan & Latihan Pemulihan (`Gerbang Rilis #8`)

Paket gratis Supabase tidak menyediakan cadangan otomatis. Nalamatika menjalankan cadangan mingguan melalui [`.github/workflows/backup.yml`](../.github/workflows/backup.yml) dan menguji pemulihan otomatis di setiap run CI melalui [`scripts/backup/restore-drill.mjs`](../scripts/backup/restore-drill.mjs).

### Secret GitHub Actions yang Wajib Diisi

Di repositori GitHub → _Settings → Secrets and variables → Actions_, tambahkan:

1. `BACKUP_DB_URL`: Connection string Postgres **Direct / Session Pooler** `nalamatika-prod` (berisi kredensial baca/dump dari Dashboard Supabase → _Connect_).
2. `BACKUP_ENCRYPTION_KEY`: Frasa sandi acak minimal 32 karakter (disimpan terpisah di password manager developer, tidak di repo).

### Cara Memulihkan Berkas Cadangan `.sql.enc`

1. Unduh artefak `nalamatika-encrypted-backup-<run_id>` dari tab GitHub Actions (tersimpan privat selama 56 hari / 8 minggu).
2. Dekripsi secara lokal (di luar folder repo yang ter-track Git):

   ```bash
   BACKUP_ENCRYPTION_KEY="kunci-anda" node scripts/backup/crypto-backup.mjs decrypt nalamatika-backup.sql.enc nalamatika-backup.sql
   ```

3. Pada database target bersih (pastikan skema `auth` sudah tersedia pada proyek Supabase tujuan, lalu kosongkan skema `public` dan `private` lama dengan `DROP SCHEMA IF EXISTS public, private CASCADE;`), terapkan dump menggunakan `psql -v ON_ERROR_STOP=1 -f nalamatika-backup.sql`, lalu hapus berkas `.sql` polos setelah selesai.

> [!IMPORTANT]
> GitHub Actions menonaktifkan jadwal `cron` otomatis bila repositori tidak memiliki commit selama 60 hari. Picu `Encrypted Weekly Backup` secara manual lewat tombol **Run workflow** bila jeda pengembangan melebihi 60 hari.

---

## 4. Ringkasan Kesiapan 9 Gerbang Rilis (`PRD.md` 15.1)

| #   | Gerbang Rilis                                             | Verifikasi Teknis & Bukti                                                             |
| --- | --------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| 1   | Dua siswa tidak dapat membaca data satu sama lain         | Tes RLS otomatis (`db/tests/`) di job CI `rls`                                        |
| 2   | Kunci jawaban tidak pernah bocor ke browser               | `question_keys` terpisah + tes Vitest & Playwright `e2e/quiz-session.spec.ts`         |
| 3   | Guru dapat membuat, memeriksa, & menerbitkan unit dari HP | Tes Playwright `e2e/cms-import-export.spec.ts` pada viewport `390×844`                |
| 4   | Kode guru salah/ditutup/diganti ditolak + batas laju      | Tes Vitest `invite-and-admin-flows.test.ts` + `rate-limit.test.ts`                    |
| 5   | Isian jamak berurutan & PG kompleks dinilai benar         | 52 kasus uji `lib/grading/__tests__/grading.test.ts` + migrasi M8 `short_answer`      |
| 6   | Empat indikator + esai Mastery berfungsi                  | Tes `mastery.test.ts` + `session-flows.test.ts` + `e2e/quiz-session.spec.ts`          |
| 7   | Laporan PDF A4 tanpa kunci atau catatan pribadi           | Tes `lib/report/__tests__/report.test.ts` + `e2e/teacher-guidance.spec.ts` (`403`)    |
| 8   | Cadangan terenkripsi berhasil dipulihkan pada latihan     | `scripts/backup/restore-drill.mjs` berjalan otomatis di job CI `rls`                  |
| 9   | Kebijakan privasi tampil & disetujui guru                 | Halaman publik `/kebijakan-privasi` + `e2e/m9-hardening.spec.ts` + persetujuan manual |
