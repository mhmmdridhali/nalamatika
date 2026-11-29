<div align="center">
  <img src="public/logo.svg" alt="Nalamatika" width="56" />
  <h1>Nalamatika</h1>
  <p>
    Aplikasi belajar matematika SMA/MA (Kelas X–XII) yang mobile-first untuk belajar mandiri dan
    bimbingan belajar individu.
  </p>
</div>

> [!IMPORTANT]
> **Keamanan Public Repo (`K-14` Opsi B):** Repositori publik ini hanya menyimpan kode aplikasi, migrasi skema Postgres/RLS, skrip migrasi tanpa isi soal, dan data uji sintetis. Folder arsip `legacy/` serta bank soal dan materi asli milik guru dikecualikan melalui `.gitignore` dan hanya disimpan di database Supabase.

## Fitur Utama Rilis 1

- **Siswa (`/belajar`, `/kemajuan`, `/profil`):** peta belajar kurva interaktif dengan penanda prasyarat lunak dan rekomendasi guru, 4 level penguasaan (`Foundation`, `Application`, `Advanced`, `Mastery`), sesi kuis dengan umpan balik langsung tanpa maju otomatis, keypad rumus visual kanonik ringan (`< 5 KB`), XP idempoten, hari belajar (`Asia/Makassar`), serta 4 widget eksplorasi interaktif untuk Eksponen dan Logaritma.
- **Guru (`/guru`, `/guru/siswa`, `/guru/konten`, `/guru/impor`, `/guru/pengaturan`):** kode kelas 8 karakter yang dapat ditutup atau diganti, pemantauan progres dan topik lemah siswa, penilaian uraian rubrik 1–3, rekomendasi unit, catatan pribadi terisolasi, laporan belajar PDF A4, editor blok visual TipTap + MathLive tanpa mengetik LaTeX mentah, unggah gambar tervalidasi, serta impor/ekspor dua langkah (`Nala-MD`, CSV, XLSX).
- **Publik & Pengelola Utama (`/`, `/unit`, `/unit/[code]`, `/kebijakan-privasi`, `/admin/guru`, `/admin/sistem`):** katalog dan materi terbuka tanpa kebocoran soal/kunci, kebijakan privasi ramah siswa di bawah 18 tahun, manajemen guru/siswa (`D-06`, `D-11`), pengaturan sistem `app_settings`, serta pemantau `heartbeat` database.

## Prinsip Arsitektur & Keamanan

- **Zero leakage kunci jawaban:** tabel `question_keys` terpisah dari `question_options`; penilaian berjalan sepenuhnya di server (`lib/grading` dengan `server-only`), dan kunci tidak pernah dikirim ke browser sebelum soal dijawab.
- **Data terstruktur & portabel:** materi dan soal disimpan sebagai skema JSON berversi dengan rumus KaTeX (termasuk notasi `{}^{b}\log(x)` tanpa `dangerouslySetInnerHTML`), aset file melewati antarmuka `StorageProvider`, dan header keamanan berada di `next.config.ts`.
- **Pertahanan berlapis:** autentikasi cookie SSR (`@supabase/ssr`), Row Level Security (RLS) Postgres yang diuji otomatis pada Postgres terisolasi, validasi `zod`, serta cadangan mingguan terenkripsi AES-256-GCM dengan latihan pemulihan otomatis di CI.

## Stack Teknologi

| Lapisan                 | Pilihan Ter-pin                                                                                   |
| ----------------------- | ------------------------------------------------------------------------------------------------- |
| Framework & Runtime     | Next.js `16.4.6` (App Router, Proxy Node.js, TypeScript strict), React `19.3.1`, Node.js `24 LTS` |
| Database, Auth, Storage | Supabase (`@supabase/ssr`, Postgres + RLS, Supabase Storage via `StorageProvider`)                |
| UI & Matematika         | Tailwind CSS v4, Lucide React, KaTeX (`{}^{b}\log(x)`), keypad siswa kustom, TipTap + MathLive    |
| Laporan PDF             | `@react-pdf/renderer` (generasi server-side A4 portrait dengan font tersemat)                     |
| Pengujian & Keamanan    | Vitest, Playwright (Chromium), ESLint, Prettier, GitHub Actions CI, secret scan, & backup AES-GCM |
| Hosting                 | Vercel (Hobby, Git-push deploy otomatis dari `main`)                                              |

## Memulai Secara Lokal

### Prasyarat

- **Node.js `24 LTS`** (`engines.node: >=24.0.0 <25.0.0`)
- **`pnpm` `12.x`** via Corepack (`corepack enable pnpm`)
- **Docker Desktop** _(opsional untuk lokal; tes RLS dan latihan pemulihan cadangan berjalan otomatis di CI GitHub Actions)_

### Langkah Setup

1. Pasang dependensi:

   ```bash
   pnpm install
   ```

2. Siapkan variabel lingkungan lokal (`.env.local`) dari [`.env.example`](.env.example), atau tarik dari proyek Vercel bila sudah terhubung:

   ```bash
   cp .env.example .env.local
   # atau:
   pnpm exec vercel env pull .env.local --yes
   ```

   > [!NOTE]
   > Variabel berawalan `NEXT_PUBLIC_` bersifat publik di bundle klien. Rahasia server seperti `SUPABASE_SERVICE_ROLE_KEY` dan `IP_HASH_SECRET` tidak boleh memakai awalan `NEXT_PUBLIC_` dan wajib disimpan sebagai secret server.

3. Jalankan server pengembangan:

   ```bash
   pnpm dev
   ```

   Aplikasi berjalan di `http://localhost:3000` dengan endpoint kesehatan di `/api/health`.

## Perintah Utama

| Perintah             | Fungsi                                                                                     |
| -------------------- | ------------------------------------------------------------------------------------------ |
| `pnpm dev`           | Menjalankan server pengembangan Next.js                                                    |
| `pnpm lint`          | Memeriksa aturan ESLint (`eslint .`)                                                       |
| `pnpm typecheck`     | Pemeriksaan TypeScript strict (`tsc --noEmit`)                                             |
| `pnpm format:check`  | Memeriksa konsistensi format Prettier                                                      |
| `pnpm test`          | Menjalankan seluruh unit test Vitest                                                       |
| `pnpm db:check-sync` | Memastikan `db/migrations/` identik dengan `supabase/migrations/`                          |
| `pnpm build`         | Membangun aplikasi Next.js produksi                                                        |
| `pnpm scan:secrets`  | Memastikan tidak ada rahasia di `.next/static` dan tidak ada `legacy/` atau `.env*` di Git |
| `pnpm test:rls`      | Menjalankan rangkaian uji kebijakan RLS database terisolasi                                |
| `pnpm test:e2e`      | Menjalankan pengujian end-to-end Playwright pada viewport mobile hingga desktop            |

> [!CAUTION]
> Jangan menambahkan `export const runtime = 'edge'` pada rute atau `proxy.ts`, dan jangan pernah melakukan `git add -f` pada folder `legacy/` atau berkas `.env.local`.

## Struktur Direktori

```text
app/                 Rute App Router, font self-hosted, halaman publik/siswa/guru/admin, & API
components/          Komponen UI aksesibel WCAG 2.2 AA, ikon level, keypad/editor, 4 widget EkspoLog
lib/                 Klien Supabase SSR, admin server-only, grading, konten, PDF, StorageProvider
db/                  Migrasi SQL, tes RLS, seed non-rahasia, dan panduan bootstrap superadmin
docs/                ADR Spike S1–S5, Kit Petunjuk AI (Nala-MD), panduan operasional, & milestones
scripts/             Pemindai rahasia CI, runner RLS, migrator konten lama, & utilitas cadangan AES-GCM
e2e/                 Pengujian end-to-end Playwright (mode terang/gelap pada lebar 360–1280px)
```

## Dokumentasi & Progres

- Spesifikasi proyek: [`Spec.md`](Spec.md) · [`PRD.md`](PRD.md) · [`Design.md`](Design.md)
- Panduan operasional & peluncuran: [`docs/operasional-peluncuran.md`](docs/operasional-peluncuran.md)
- Keputusan arsitektur Spike M0 (`S1`–`S5`): [`docs/decisions/`](docs/decisions)
- Kit Petunjuk AI (`Nala-MD`): [`docs/ai-kit/`](docs/ai-kit)
- Status milestone & checklist verifikasi: [`docs/milestones.md`](docs/milestones.md)
