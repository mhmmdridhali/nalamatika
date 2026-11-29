<div align="center">
  <img src="public/logo.svg" alt="NalaMatika" width="64" />
  <h1>NalaMatika</h1>
  <p>
    <strong>Bernalar dengan Matematika</strong> — Platform belajar matematika SMA/MA (Kelas X–XII)
    untuk belajar mandiri dan bimbingan belajar individu.
  </p>
</div>

> [!IMPORTANT]
> **Keamanan Public Repo (`K-14` Opsi B):** Repositori publik ini hanya menyimpan kode aplikasi, migrasi skema Postgres/RLS, utilitas migrasi tanpa isi soal, dan data uji sintetis. Arsip `legacy/`, dokumen perencanaan lokal, serta bank soal dan materi asli milik guru dikecualikan melalui `.gitignore` dan hanya disimpan di database Supabase.

## Fitur Utama

### Publik & Autentikasi

- **Beranda & Katalog Bab Interaktif (`/`):** Penjelasan bertahap **Level 1–4** dengan kurva interaktif, filter kelas instan (**Semua | X | XI | XII**) dan pencarian tanpa reload, serta baca materi bab publik (`/unit/[code]`) ber-KaTeX lengkap dengan 4 widget eksplorasi Eksponen & Logaritma tanpa kebocoran data kuis.
- **Masuk, Daftar & Kebijakan Privasi (`/masuk`, `/gabung`, `/atur-ulang-sandi`, `/kebijakan-privasi`):** Halaman masuk/daftar terpadu (email/sandi & Google OAuth), penyambungan siswa ke guru melalui kode 8 karakter, serta kebijakan privasi ramah siswa di bawah 18 tahun.

### Area Siswa (`/belajar`, `/kemajuan`, `/profil`)

- **Peta Belajar Kurva S Bertitik (`/belajar`):** Jalur belajar responsif lengkap dengan `SideDrawer` / _Bottom Sheet_ detail bab, penanda prasyarat lunak, serta rekomendasi dari guru.
- **Sesi Fokus (`/belajar/[code]/[activityId]`):** Mendukung 4 tipe soal (`mcq`, `mcq_complex`, `short_answer`, `essay`), keypad rumus kanonik ringan (`< 5 KB`), bilah umpan balik bertahap tanpa maju otomatis, `CelebrationSheet`, XP idempoten, dan hari belajar (`Asia/Makassar`).

### Area Guru (`/guru`, `/guru/siswa`, `/guru/konten`, `/guru/pengaturan`)

- **Beranda & Manajemen Siswa (`/guru`, `/guru/siswa`):** Ringkasan keaktifan 7 hari terakhir, antrean uraian menunggu penilaian, tabel CRUD siswa dengan `SideDrawer` detail siswa, penilaian rubrik 1–3, catatan pribadi terisolasi, pratinjau PDF inline & unduh laporan belajar PDF A4, serta ekspor Excel (`.xlsx`) terfilter.
- **Kurikulum & AI Kit (`/guru/konten`, `/guru/konten/unit/[id]`):** Tabel CRUD bab dengan _drag-and-drop_ urutan, aksi massal status (`Konsep` → `Sudah diperiksa` → `Terbit`), editor blok visual TipTap + MathLive tanpa mengetik LaTeX mentah, unggah gambar tervalidasi, serta **AI Kit Wawancara Interaktif** & impor/ekspor **Excel (`.xlsx`) berbahasa Indonesia**.

### Area Pengelola Utama (`/admin`, `/admin/guru`, `/admin/siswa`, `/admin/konten`, `/admin/sistem`)

- **Beranda Statistik & Pengawasan:** Pusat statistik lintas kelas (`/admin`), manajemen akun & izin editor guru (`/admin/guru`), manajemen & anonimisasi data siswa sesuai `D-11` (`/admin/siswa`), pantauan pembuat/pemeriksa konten beserta tombol moderasi darurat (`/admin/konten`), serta pengaturan `app_settings`, profil admin, `heartbeat`, dan log audit (`/admin/sistem`).

## Arsitektur & Keamanan

- **Zero leakage kunci jawaban:** Tabel `question_keys` terpisah dari `question_options`; penilaian berjalan sepenuhnya di server (`lib/grading` dengan `server-only`), dan kunci tidak pernah dikirim ke browser sebelum soal dijawab.
- **Isolasi data kelas:** Catatan pribadi guru (`teacher_notes`) terisolasi ketat oleh RLS Postgres dan tidak pernah tampil di laporan PDF maupun panel admin sistem.
- **Konten terstruktur & portabel:** Materi dan soal disimpan sebagai skema JSON berversi dengan rumus KaTeX (`{}^{b}\log(x)` tanpa `dangerouslySetInnerHTML`), aset file melalui antarmuka `StorageProvider`, dan header keamanan (`CSP`, `X-Frame-Options: DENY`, `nosniff`) dikonfigurasi di `next.config.ts`.
- **Pertahanan berlapis:** Autentikasi cookie SSR (`@supabase/ssr`), Row Level Security (RLS) yang diuji otomatis di Postgres terisolasi, validasi `zod`, serta cadangan mingguan terenkripsi AES-256-GCM dengan latihan pemulihan otomatis di CI.

## Stack Teknologi

| Lapisan                  | Pilihan Ter-pin                                                                                                 |
| ------------------------ | --------------------------------------------------------------------------------------------------------------- |
| Framework & Runtime      | Next.js `16.4.6` (App Router, Proxy Node.js, TypeScript strict), React `19.3.1`, Node.js `24 LTS`               |
| Database, Auth & Storage | Supabase (`@supabase/ssr`, Postgres + RLS, Supabase Storage via `StorageProvider`)                              |
| UI, Animasi & Matematika | Tailwind CSS v4, Framer Motion, Bricolage Grotesque & Plus Jakarta Sans, Lucide React, KaTeX, TipTap + MathLive |
| Laporan & Spreadsheet    | `@react-pdf/renderer` (PDF A4 server-side dengan font tersemat) & `exceljs` (`.xlsx`)                           |
| Pengujian & Keamanan     | Vitest, Playwright (Chromium), ESLint, Prettier, GitHub Actions CI, secret scan, & backup AES-GCM               |
| Hosting                  | Vercel (Hobby, Git-push deploy otomatis dari `main`)                                                            |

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
> Jangan menambahkan `export const runtime = 'edge'` pada rute atau `proxy.ts`, dan jangan pernah melakukan `git add -f` pada folder `legacy/`, `_planning/`, atau berkas `.env.local`.

## Struktur Direktori

```text
app/                 Rute App Router, ikon browser, halaman publik/auth/siswa/guru/admin, & API
components/          Brand kit & maskot Nala, primitif UI (DataTable, SideDrawer, Modal, Toast), keypad/editor, 4 widget EkspoLog
lib/                 Klien Supabase SSR, admin server-only, grading, konten, PDF, Excel, StorageProvider
db/                  Migrasi SQL, tes RLS terisolasi, dan panduan database (db/README.md)
docs/                Standar UI/UX v2 (docs/ui-ux-v2-standards.md) & Kit Petunjuk AI (docs/ai-kit/)
public/              Logo SVG & font MathLive untuk editor guru
scripts/             Pemindai rahasia CI, runner RLS, utilitas migrasi, & cadangan terenkripsi AES-GCM
e2e/                 Pengujian end-to-end Playwright (mode terang/gelap pada lebar 360–1280px)
```

## Dokumentasi

- Standar UI/UX v2: [`docs/ui-ux-v2-standards.md`](docs/ui-ux-v2-standards.md)
- Kit Petunjuk AI (`Nala-MD`): [`docs/ai-kit/`](docs/ai-kit)
- Panduan Database, Migrasi, & RLS: [`db/README.md`](db/README.md)
