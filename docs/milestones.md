# Progres Milestone Nalamatika (`M0`–`M9`)

Sumber rencana kerja: [`PRD.md`](../PRD.md) bagian 15.

| Milestone | Fokus                                 | Status        | Catatan                                                                                                                                                                                                                                                                                                                                                                                                                        |
| --------- | ------------------------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **M0**    | Fondasi & Spike S1–S5                 | **Selesai**   | Next.js 16.4.6, Node.js 24 LTS, Tailwind v4, Vitest, Playwright, CI hijau, secret scan, konsolidasi 1 proyek Supabase (`nalamatika-prod`), ADR S1–S5, GitHub public repo, & live di Vercel (`https://nalamatika.vercel.app`)                                                                                                                                                                                                   |
| **M1**    | Database & autentikasi                | **Selesai**   | 27 tabel `public`, enum, trigger profil (`role = 'pending'`), `uq_teacher_students_active`, `xp_events` idempoten, RLS di seluruh tabel, seed `app_settings` + `heartbeat` + 28 unit `REG` `draft` + 34 prasyarat lunak, `/api/health` cek `heartbeat`, tes RLS terisolasi di CI, & bootstrap `superadmin` pertama                                                                                                             |
| **M2**    | Kode guru & hubungan guru–siswa       | **Selesai**   | `FR-AUTH-1..4` (`/masuk`, `/daftar`, `/atur-ulang-sandi`, `/auth/callback` PKCE + validasi `next`, guard `proxy.ts`), `FR-INV-1..5` (`/gabung`, kode 8 karakter bebas `0/O/1/I/L`, rate-limit `code_attempts` HMAC-SHA256, `/guru`, `/guru/pengaturan`), `/admin/guru` (`D-06`, pindah siswa, & `FR-SADM-5`/`D-11` hapus/anonimisasi ke `audit_log`), tema terang/gelap/sistem (`nalamatika_theme`), tes unit & E2E Playwright |
| **M3**    | Inti konten, format Nala-MD, & publik | Belum dimulai | Skema 9.1, KaTeX, CRUD unit/aktivitas, pratinjau, katalog publik, `docs/ai-kit/`                                                                                                                                                                                                                                                                                                                                               |
| **M4**    | Mesin soal & penilaian                | Belum dimulai | `lib/grading` (≥ 40 kasus), alur sesi soal interaktif, keypad rumus visual `< 5 KB`, micro-interactions umpan balik                                                                                                                                                                                                                                                                                                            |
| **M5**    | Indikator, progres, & poin            | Belum dimulai | 4 indikator, `level_unlocks`, XP idempoten, `study_days` (`Asia/Makassar`), peta belajar kurva interaktif + animasi perayaan                                                                                                                                                                                                                                                                                                   |
| **M6**    | Area guru & laporan PDF               | Belum dimulai | Daftar/detail siswa, rekomendasi, catatan pribadi, rubrik esai, `/api/laporan/[studentId]`                                                                                                                                                                                                                                                                                                                                     |
| **M7**    | Penyusunan & impor konten             | Belum dimulai | Editor TipTap + MathLive lazy-loaded `/guru/konten/*`, impor Nala-MD/CSV/XLSX, ekspor                                                                                                                                                                                                                                                                                                                                          |
| **M8**    | Migrasi konten lama                   | Belum dimulai | Migrasi 221 soal & 27 materi dari `legacy/` + konversi `EkspoLog.html` ke DB `draft`                                                                                                                                                                                                                                                                                                                                           |
| **M9**    | Pengerasan & peluncuran               | Belum dimulai | Audit WCAG 2.2 AA, performa (LCP < 2,5s), `/kebijakan-privasi`, Google OAuth Production, evaluasi Custom SMTP, monitor `/api/health`, latihan restore backup                                                                                                                                                                                                                                                                   |

---

## Ringkasan Lingkungan M0

- **Repositori GitHub (Public, `K-14` Opsi B):** <https://github.com/mhmmdridhali/nalamatika> (CI GitHub Actions `verify` + `e2e` hijau)
- **Hosting Vercel (Hobby, Node.js `24.x`):** <https://nalamatika.vercel.app> (Git-push deploy otomatis dari branch `main`)
- **Organisasi Supabase:** `Dem Minerva` (`ibunsfemgupoyrvcfipm`, region `ap-southeast-1`)
  - **Proyek Cloud Aktif Tunggal (`nalamatika-prod`):** ref `kjdzpyntiwvuslwtfwyp` (`https://kjdzpyntiwvuslwtfwyp.supabase.co`) — dipakai untuk lokal, Vercel Preview, dan Vercel Production.
  - **Catatan `nalamatika-dev` (`uuvhppodbsdwdqgcdqew`):** di-_pause_ atau dihapus agar hemat kuota slot paket gratis (`Dem Minerva`) dan cukup 1× setup.
- **Keputusan Spike M0 (`docs/decisions/`):**
  - [S1 — Keypad Rumus Visual Siswa `< 5 KB` & Editor TipTap + MathLive Guru](decisions/S1-math-keypad-and-editor.md)
  - [S2 — Pustaka Laporan PDF](decisions/S2-pdf-library.md)
  - [S3 — Konsolidasi 1 Proyek Supabase & Alur Tes RLS](decisions/S3-supabase-free-tier-and-rls.md)
  - [S4 — Penyimpanan Aset (`StorageProvider`)](decisions/S4-storage-provider.md)
  - [S5 — Google OAuth (1 Proyek) & Bebas Setup SMTP di Dev](decisions/S5-google-oauth-and-smtp.md)
- **Catatan Tipografi:** Font web _Atkinson Hyperlegible Next_ (`.woff2` bobot 400, 600, 700 subset Latin) ter-self-host di `app/fonts/` via `next/font/local`, dipasangkan dengan _Bricolage Grotesque_ via `next/font/google`.

---

## Checklist Verifikasi Manual (Human Verification Gate — M0)

Selesaikan dan centang 5 butir ringkas berikut sebelum memulai **M1**:

- [x] **GitHub Public Repo & Kebersihan `K-14`:** pastikan repo `mhmmdridhali/nalamatika` bersifat _Public_ di GitHub, workflow `CI` hijau, dan folder `legacy/` maupun berkas `.env.local` **tidak muncul** di repositori GitHub.
- [x] **Konsolidasi 1 Proyek Supabase (`nalamatika-prod`):** _pause_ atau hapus proyek `nalamatika-dev` di Dashboard Supabase agar hanya 1 slot aktif terpakai; pastikan `.env.local`, Vercel Preview, dan Vercel Production semuanya mengarah ke `nalamatika-prod` (`kjdzpyntiwvuslwtfwyp`).
- [x] **Vercel Git-Push Deploy & Health Check Live:** pastikan proyek terhubung ke `mhmmdridhali/nalamatika` di akun Vercel `mhmmdridhali`, deploy `main` berstatus `Ready`, lalu buka `/api/health` di URL live (harus HTTP `200` dengan `{"ok":true,"status":"ok","database":"configured",...}`).
- [x] **Secret Server & Nonaktifkan Confirm Email (Bebas Setup SMTP):** salin `sb_secret_...` (`SUPABASE_SERVICE_ROLE_KEY`) dari `nalamatika-prod` + isi `IP_HASH_SECRET` acak 32-byte ke `.env.local` & Vercel, lalu di Dashboard Supabase `nalamatika-prod` → _Authentication → Providers → Email_, matikan sementara **Confirm email** selama pembangunan `M1`–`M8`. _(Catatan cek M0: pastikan klik **Save** di panel Email hingga `mailer_autoconfirm=true` sebelum uji daftar email pada M2.)_
- [x] **Konfigurasi Google OAuth (1 Proyek):** di Google Auth Platform, daftarkan callback URI `https://kjdzpyntiwvuslwtfwyp.supabase.co/auth/v1/callback` dengan scope dasar (`openid`, `userinfo.email`, `userinfo.profile`), lalu aktifkan provider Google di Dashboard Supabase `nalamatika-prod`.

> **Catatan Infrastruktur:** **Custom SMTP** tidak diperlukan di `M0`–`M8` (evaluasi di `M9`) dan pemasangan **Docker Desktop** di Windows bersifat **tidak wajib** (tes RLS berjalan terisolasi di CI GitHub Actions).

---

## Checklist Verifikasi Manual (Human Verification Gate — M1)

Selesaikan dan centang butir berikut di `nalamatika-prod` sebelum memulai **M2**:

- [x] **Pemeriksaan Skema & Seed di Dashboard Supabase (`nalamatika-prod`):** buka _Table Editor_ dan pastikan terdapat 27 tabel di skema `public` dengan status **RLS Enabled**, `app_settings` berisi 5 kunci default (`mastery_threshold = 70`, `session_size = 8`, `timezone = "Asia/Makassar"`, `code_attempt_limits`, `xp_rewards`), `heartbeat` berisi 1 baris (`id = 1`), `units` berisi 28 unit Reguler (`X-01` s.d. `XII-10`) berstatus `draft`, `unit_prerequisites` berisi 34 relasi, dan `activities` berisi 112 baris `QUIZ` otomatis.
- [x] **Health Check Live Terhubung Database:** buka `https://nalamatika.vercel.app/api/health` di browser dan pastikan respons HTTP `200` memuat `"ok":true,"status":"ok","database":"connected"` beserta nilai `"heartbeatAt"` yang tidak `null`.
- [x] **CI GitHub Actions (termasuk job `rls`):** pastikan workflow `CI` pada branch `main` hijau penuh pada seluruh job (`verify`, `rls`, dan `e2e`).
- [x] **Bootstrap Superadmin Pertama:** akun developer (`dudundundudundundundudundun@gmail.com`) telah dibuat dan dipromosikan menjadi `role = 'superadmin'`, `is_active = true` di `nalamatika-prod`.

---

## Checklist Verifikasi Manual (Human Verification Gate — M2)

Selesaikan dan centang butir uji nyata berikut pada `https://nalamatika.vercel.app` (`nalamatika-prod`) sebelum memulai **M3**:

- [x] **Autentikasi Email & Google OAuth (`FR-AUTH-1..4`):** uji daftar/masuk memakai email+kata sandi dan Google OAuth di `/masuk`, pastikan akun baru otomatis berstatus `pending` dan diarahkan ke `/gabung` (serta tidak dapat membuka `/belajar`, `/guru`, atau `/admin/guru`).
- [x] **Panel Superadmin & Aturan `D-06` (`/admin/guru`):** masuk sebagai superadmin, promosikan atau buat akun guru pertama (verifikasi `can_edit_content = true` otomatis) dan akun guru kedua (verifikasi default `can_edit_content = false`).
- [x] **Redeem Kode Guru & Rate-Limit (`FR-INV-1..3`):** pada akun `pending` di `/gabung`, uji masukkan kode dengan huruf kecil dan tanda hubung (mis. `abcd-2345`) hingga berhasil terhubung ke guru; pada akun uji lain, masukkan kode salah 6 kali berturut-turut untuk memverifikasi pesan galat seragam dan blokir sementara (`code_attempts`).
- [x] **Pengaturan Guru (`/guru/pengaturan`, `FR-INV-4`):** uji tutup/buka kode, ganti kode guru (pastikan kode lama tertolak sementara siswa aktif tidak terpengaruh), dan keluarkan satu siswa (pastikan pindah ke daftar _Siswa dikeluarkan_, akun kembali `pending`, dan dapat bergabung ulang ke guru kedua).
- [x] **Pindah Guru & Hapus/Anonimisasi Siswa (`FR-INV-5`, `FR-SADM-5`, `D-11`):** di `/admin/guru`, uji pindahkan siswa aktif ke guru lain, lalu uji anonimisasi/hapus akun siswa uji melalui dialog konfirmasi merusak dan pastikan entri tercatat di _Aktivitas audit terbaru_ (`audit_log`) tanpa PII.

---

## Catatan Backlog UI/UX (Untuk Iterasi Lanjutan / M9)

- **Keterangan pendaftaran guru di halaman autentikasi (`/masuk` & `/daftar`):** tambahkan informasi ringkas dan jelas pada antarmuka masuk/daftar bahwa pendaftaran akun guru tidak dilakukan secara mandiri melalui formulir publik, melainkan harus melalui **Helpdesk Resmi Nalamatika**.
