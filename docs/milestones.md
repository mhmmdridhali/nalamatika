# Progres Milestone Nalamatika (`M0`–`M9`)

Sumber rencana kerja: [`PRD.md`](../PRD.md) bagian 15.

| Milestone | Fokus                                 | Status                                                                              | Catatan                                                                                                                                                                                                                                                                           |
| --------- | ------------------------------------- | ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **M0**    | Fondasi & Spike S1–S5                 | **GitHub Public Repo & CI Hijau — Menunggu Login/Link Vercel & Human Verification** | Next.js 16.4.6, Node.js 24 LTS, Tailwind v4, Vitest, Playwright, CI hijau (`verify` + `e2e`), secret scan, proyek Supabase `nalamatika-dev` & `nalamatika-prod`, ADR S1–S5, repo publik `mhmmdridhali/nalamatika`; menunggu `pnpm exec vercel login` atau import Dashboard Vercel |
| **M1**    | Database & autentikasi                | Belum dimulai                                                                       | Skema Postgres, RLS, trigger profil, seed `app_settings` + 28 unit Reguler `draft`                                                                                                                                                                                                |
| **M2**    | Kode guru & hubungan guru–siswa       | Belum dimulai                                                                       | `FR-AUTH`, `FR-INV`, `/masuk`, `/gabung`, `/guru/pengaturan`, `/admin/guru`                                                                                                                                                                                                       |
| **M3**    | Inti konten, format Nala-MD, & publik | Belum dimulai                                                                       | Skema 9.1, KaTeX, CRUD unit/aktivitas, pratinjau, katalog publik, `docs/ai-kit/`                                                                                                                                                                                                  |
| **M4**    | Mesin soal & penilaian                | Belum dimulai                                                                       | `lib/grading` (≥ 40 kasus), alur sesi soal, keypad kanonik siswa `< 5 KB`                                                                                                                                                                                                         |
| **M5**    | Indikator, progres, & poin            | Belum dimulai                                                                       | 4 indikator, `level_unlocks`, XP idempoten, `study_days` (`Asia/Makassar`), peta belajar                                                                                                                                                                                          |
| **M6**    | Area guru & laporan PDF               | Belum dimulai                                                                       | Daftar/detail siswa, rekomendasi, catatan pribadi, rubrik esai, `/api/laporan/[studentId]`                                                                                                                                                                                        |
| **M7**    | Penyusunan & impor konten             | Belum dimulai                                                                       | Editor TipTap + MathLive lazy-loaded `/guru/konten/*`, impor Nala-MD/CSV/XLSX, ekspor                                                                                                                                                                                             |
| **M8**    | Migrasi konten lama                   | Belum dimulai                                                                       | Migrasi 221 soal & 27 materi dari `legacy/` + konversi `EkspoLog.html` ke DB `draft`                                                                                                                                                                                              |
| **M9**    | Pengerasan & peluncuran               | Belum dimulai                                                                       | Audit WCAG 2.2 AA, performa (LCP < 2,5s), `/kebijakan-privasi`, latihan restore backup                                                                                                                                                                                            |

---

## Ringkasan Lingkungan M0

- **Repositori GitHub (Public, `K-14` Opsi B):** <https://github.com/mhmmdridhali/nalamatika> (CI GitHub Actions `verify` + `e2e` hijau)
- **Organisasi Supabase:** `Dem Minerva` (`ibunsfemgupoyrvcfipm`, region `ap-southeast-1`)
  - **Dev / Staging (`nalamatika-dev`):** ref `uuvhppodbsdwdqgcdqew` (`https://uuvhppodbsdwdqgcdqew.supabase.co`)
  - **Production (`nalamatika-prod`):** ref `kjdzpyntiwvuslwtfwyp` (`https://kjdzpyntiwvuslwtfwyp.supabase.co`)
- **Keputusan Spike M0 (`docs/decisions/`):**
  - [S1 — Keypad Rumus Siswa & Editor Guru](decisions/S1-math-keypad-and-editor.md)
  - [S2 — Pustaka Laporan PDF](decisions/S2-pdf-library.md)
  - [S3 — Supabase Paket Gratis, `pg_cron`, & Tes RLS](decisions/S3-supabase-free-tier-and-rls.md)
  - [S4 — Penyimpanan Aset (`StorageProvider`)](decisions/S4-storage-provider.md)
  - [S5 — Google OAuth & Custom SMTP](decisions/S5-google-oauth-and-smtp.md)
- **Catatan Tipografi:** Font web _Atkinson Hyperlegible Next_ (`.woff2` bobot 400, 600, 700 subset Latin) ter-self-host di `app/fonts/` via `next/font/local`, dipasangkan dengan _Bricolage Grotesque_ via `next/font/google`.

---

## Checklist Verifikasi Manual (Human Verification Gate — M0)

Selesaikan dan centang seluruh butir berikut sebelum memulai **M1**:

- [ ] **GitHub Public Repo & Kebersihan `K-14`:** pastikan repo `mhmmdridhali/nalamatika` bersifat _Public_ di GitHub, workflow `CI` hijau, dan folder `legacy/` maupun berkas `.env.local` **tidak muncul** di repositori GitHub.
- [ ] **Vercel Git-Push Deploy:** pastikan proyek terhubung ke `mhmmdridhali/nalamatika` di akun Vercel `mhmmdridhali`, deploy `main` berstatus `Ready`, serta Preview memakai env `nalamatika-dev` dan Production memakai env `nalamatika-prod`.
- [ ] **Uji URL Live & Health Check:** buka URL produksi Vercel di HP/desktop dan akses `/api/health` (harus mengembalikan HTTP `200` dengan `{"ok":true,"status":"ok","database":"configured",...}`).
- [ ] **Isi Secret Server (Vercel & `.env.local`):** salin `sb_secret_...` (`SUPABASE_SERVICE_ROLE_KEY`) dari masing-masing dashboard proyek Supabase (`nalamatika-dev` → Vercel Preview & `.env.local`; `nalamatika-prod` → Vercel Production), dan buat nilai acak 32-byte untuk `IP_HASH_SECRET`.
- [ ] **Konfigurasi Custom SMTP (Resend):** aktifkan Custom SMTP di Dashboard Supabase (`nalamatika-dev` dan `nalamatika-prod`) memakai kredensial Resend agar email verifikasi tidak dibatasi ke anggota tim (`FR-AUTH-1`).
- [ ] **Konfigurasi Google OAuth Consent Screen:** di Google Cloud Auth Platform, atur audiens _External / Production_ hanya dengan scope `openid`, `userinfo.email`, `userinfo.profile`, daftarkan callback URI Supabase dev & prod, lalu aktifkan provider Google di Dashboard Supabase.
- [ ] **Docker Desktop Lokal (untuk M1 RLS):** pasang Docker Desktop di Windows agar `pnpm exec supabase start` dan `pnpm test:rls` berjalan lokal sebelum push ke CI.
