<div align="center">
  <img src="public/logo.svg" alt="Nalamatika" width="56" />
  <h1>Nalamatika</h1>
  <p>
    Platform belajar matematika SMA/MA (Kelas X–XII) yang mobile-first untuk belajar mandiri
    dan bimbingan belajar individu.
  </p>
</div>

> [!IMPORTANT]
> **Keamanan Public Repo (`K-14` Opsi B):** Repositori publik ini hanya menyimpan kode aplikasi, migrasi skema Postgres/RLS, dan data uji sintetis. Folder arsip `legacy/` dan seluruh bank soal maupun materi asli milik guru dikecualikan melalui `.gitignore` dan hanya disimpan di database Supabase.

## Gambaran Umum

Nalamatika dibangun untuk membantu siswa SMA memahami konsep matematika secara bertahap melalui empat level penguasaan (`Foundation`, `Application`, `Advanced`, dan `Mastery`), sekaligus memudahkan guru memantau progres, memberi rekomendasi unit, menilai uraian, menyusun materi tanpa menulis LaTeX mentah, dan mencetak laporan belajar PDF.

Prinsip arsitektur utama:

- **Zero leakage kunci jawaban:** tabel `question_keys` terpisah dari `question_options`; penilaian berlangsung sepenuhnya di server (`lib/grading`), dan tidak ada kunci jawaban yang dikirim ke browser sebelum soal dijawab.
- **Data terstruktur & portabel:** konten disimpan sebagai JSON berversi dengan rumus KaTeX (tanpa HTML mentah), serta aset file diakses melalui antarmuka `StorageProvider`.
- **Pertahanan berlapis:** autentikasi cookie SSR (`@supabase/ssr`), Row Level Security (RLS) Postgres yang diuji otomatis, validasi `zod`, dan security headers portabel di `next.config.ts`.

## Stack Teknologi

| Lapisan                 | Pilihan Ter-pin                                                                                   |
| ----------------------- | ------------------------------------------------------------------------------------------------- |
| Framework & Runtime     | Next.js `16.4.6` (App Router, Proxy Node.js, TypeScript strict), React `19.3.1`, Node.js `24 LTS` |
| Database, Auth, Storage | Supabase (`@supabase/ssr`, Postgres + RLS, Supabase Storage via `StorageProvider`)                |
| UI & Matematika         | Tailwind CSS v4, Lucide React, KaTeX (dengan `{}^{b}\log(x)`), keypad kanonik kustom              |
| Laporan PDF             | `@react-pdf/renderer` (generasi server-side A4 portrait dengan font tersemat)                     |
| Pengujian & Kualitas    | Vitest, Playwright (Chromium), ESLint, Prettier, GitHub Actions CI & secret scan                  |
| Hosting                 | Vercel (Hobby, Git-push deploy otomatis dari `main`)                                              |

## Memulai Secara Lokal

### Prasyarat

- **Node.js `24 LTS`** (`engines.node: >=24.0.0 <25.0.0`)
- **`pnpm` `12.x`** via Corepack (`corepack enable pnpm`)
- **Docker Desktop** _(opsional; tes RLS terisolasi berjalan otomatis di CI GitHub Actions)_

### Langkah Setup

1. Pasang dependensi:

   ```bash
   pnpm install
   ```

2. Siapkan variabel lingkungan lokal untuk proyek Supabase tunggal (`nalamatika-prod`). Anda dapat menyalin template dari [`.env.example`](.env.example), atau menarik konfigurasi proyek dari Vercel bila sudah terhubung:

   ```bash
   cp .env.example .env.local
   # atau setelah terhubung ke Vercel:
   pnpm exec vercel env pull .env.local --yes
   ```

   > [!NOTE]
   > Variabel berawalan `NEXT_PUBLIC_` bersifat publik di bundle klien (`Config` di Vercel). Rahasia seperti `SUPABASE_SERVICE_ROLE_KEY` (`sb_secret_...` dari `nalamatika-prod`) dan `IP_HASH_SECRET` tidak boleh memakai awalan `NEXT_PUBLIC_` dan wajib bertipe `Secret` di Vercel.

3. Jalankan server pengembangan:

   ```bash
   pnpm dev
   ```

   Aplikasi berjalan di `http://localhost:3000` dengan endpoint kesehatan di `/api/health`.

## Perintah Utama

| Perintah            | Fungsi                                                                                     |
| ------------------- | ------------------------------------------------------------------------------------------ |
| `pnpm dev`          | Menjalankan server pengembangan Next.js                                                    |
| `pnpm lint`         | Memeriksa aturan ESLint (`eslint .`)                                                       |
| `pnpm typecheck`    | Pemeriksaan TypeScript strict (`tsc --noEmit`)                                             |
| `pnpm format:check` | Memeriksa konsistensi format Prettier                                                      |
| `pnpm test`         | Menjalankan unit test Vitest                                                               |
| `pnpm build`        | Membangun aplikasi Next.js produksi                                                        |
| `pnpm scan:secrets` | Memastikan tidak ada rahasia di `.next/static` dan tidak ada `legacy/` atau `.env*` di Git |
| `pnpm test:rls`     | Menjalankan rangkaian uji kebijakan RLS database                                           |
| `pnpm test:e2e`     | Menjalankan smoke test Playwright pada viewport mobile (`360px`) & desktop (`1280px`)      |

> [!CAUTION]
> Jangan pernah menambahkan `export const runtime = 'edge'` pada rute atau `proxy.ts`, dan jangan pernah melakukan `git add -f` pada folder `legacy/` atau berkas `.env.local`.

## Struktur Direktori

```text
app/                 Rute App Router, font self-hosted, dan Route Handlers (/api/health)
components/          Komponen UI aksesibel, ikon level, keypad/editor matematika, widget
lib/                 Klien Supabase SSR, admin server-only, grading, konten, StorageProvider
db/                  Migrasi SQL, tes RLS, seed non-rahasia, dan catatan bootstrap
docs/decisions/      Architecture Decision Records (Spike S1–S5)
docs/milestones.md   Pelacak progres M0–M9 dan Checklist Verifikasi Manual
scripts/             Pemindai rahasia CI, runner RLS, dan utilitas migrasi
e2e/                 Pengujian end-to-end Playwright
```

## Dokumentasi & Progres

- Spesifikasi proyek: [`Spec.md`](Spec.md) · [`PRD.md`](PRD.md) · [`Design.md`](Design.md)
- Keputusan arsitektur Spike M0:
  - [`S1` — Keypad Rumus Visual Siswa `< 5 KB` & Editor TipTap + MathLive Guru](docs/decisions/S1-math-keypad-and-editor.md)
  - [`S2` — Pustaka Laporan PDF](docs/decisions/S2-pdf-library.md)
  - [`S3` — Konsolidasi 1 Proyek Supabase & Alur Tes RLS](docs/decisions/S3-supabase-free-tier-and-rls.md)
  - [`S4` — Penyimpanan Aset (`StorageProvider`)](docs/decisions/S4-storage-provider.md)
  - [`S5` — Google OAuth (1 Proyek) & Bebas Setup SMTP di Dev](docs/decisions/S5-google-oauth-and-smtp.md)
- Status milestone & gerbang verifikasi manual: [`docs/milestones.md`](docs/milestones.md)
