# Standar UI/UX & Catatan Iterasi Nalamatika v2

Dokumen ini mencatat standar desain, interaksi, dan pelajaran iterasi yang terkunci sejak **Fase 0** dan **Fase 1** perombakan UI/UX Nalamatika (`feat/ui-ux-v2`), agar seluruh fase berikutnya konsisten sejak awal tanpa mengulang revisi yang sama.

---

## 1. Standar Terkunci (Fase 0 – Fase 1)

### A. Identitas, Brand, Diksi & Copywriting

1. **Logo & Wordmark:** Gunakan `<NalamatikaLogo dualTone />` (`Nala` warna `--ink`, `Matika` warna `--forest`) lengkap dengan lencana `π` + kacamata emas Nala (`#FFCA28`).
2. **Tagline Resmi:** **`Bernalar dengan Matematika`**.
3. **Diksi Global Kurikulum:**
   - Gunakan kata **"Bab"** (bukan `"Unit"`) di seluruh teks antarmuka pengguna (`Katalog Bab`, `Kembali ke katalog bab`, `Kemajuan per bab`). Nama tabel database tetap `units`.
   - Jangan pernah menampilkan kode 3 huruf (`FND`, `APP`, `ADV`, `MST`) di UI. Gunakan label resmi dari `MASTERY_LEVEL_META`:
     - **`Level 1: Dasar`** (`Lv. 1`)
     - **`Level 2: Penerapan`** (`Lv. 2`)
     - **`Level 3: Lanjutan`** (`Lv. 3`)
     - **`Level 4: Mahir`** (`Lv. 4`)
4. **Copywriting Ringkas (`/humanizer`):**
   - Singkat, jelas, langsung ke inti, konkret, non-teknis, non-abstrak.
   - Hindari pola klise AI (_"bukan sekadar X melainkan Y"_, tanda `—` berlebihan, daftar tiga kata sifat paksaan, atau klaim muluk).

### B. Toggle Tema Global

1. **Default Terang (`light`):** Kunjungan pertama selalu memakai Mode Terang (`data-theme="light"`), tanpa opsi mengikuti sistem (`Ikut sistem` dihapus dari `ThemePreference` & `ThemeToggle`).
2. **2 Pilihan Saja:** `'light' | 'dark'`.
3. **Visual Tombol Header:** Tombol 1-klik berukuran `44×44px` hanya menampilkan **ikon Matahari (`Sun`) / Bulan (`Moon`)** tanpa label teks.
4. **Keamanan Kontras:** Seluruh warna teks di atas `--forest` memakai `--on-forest` (bukan `text-white`), di atas `--gold` memakai `--on-gold` (bukan `--ink`), dan di atas kartu level memakai token `--lvl-1..4`.

### C. Navigasi Publik, Shell & Drawer

1. **Morphing Floating Glass Pill Navbar (Desktop `>= 768px`, area Publik):**
   - Menggunakan `<PublicNavbarClient />` berbasis `framer-motion` yang memantau `window.scrollY` & `window.innerWidth` (`{ passive: true }` + sinkronisasi awal via `requestAnimationFrame`).
   - Saat `isDesktop && scrollY > 80` (`isFloating = true`), navbar berubah mulus dari bar transparan penuh menjadi _floating glass pill_:
     - `maxWidth`: `1152 → 1024`
     - `minHeight`: `76 → 64`
     - `y`: `0 → 14`
     - `borderRadius`: `0 → 9999`
     - `transition`: `{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }`
   - Transisi surface via CSS (`transition-[background-color,border-color,box-shadow,backdrop-filter] duration-300`): transparan di puncak halaman (`!isFloating`), dan `--nav-float-bg` (`rgba(255, 255, 255, 0.85)` di Mode Terang) + border + `shadow-xl backdrop-blur-xl` saat mengambang.
   - Menu seksi desktop memiliki **garis bawah kontinu meluncur** yang sinkron dengan posisi scroll (`IntersectionObserver`) maupun hover kursor.
   - Pada rute publik selain `/`, sisipkan spacer tinggi navbar (`h-[72px] md:h-[76px]`) agar judul halaman tidak tertutup header `fixed`.
2. **Shell Dashboard Terautentikasi (`AppShell` — Tanpa Top Navbar di Desktop):**
   - **Desktop (`>= 900px`):** Tidak menggunakan bilah navbar atas agar ruang belajar/kerja vertikal lega. Navigasi memakai **Sidebar Kiri Collapsible** (`w-[72px]` tertutup ↔ `w-[244px]` terbuka saat hover/fokus, dengan ikon rata tengah tetap agar tidak bergeser, **tutup otomatis setelah ~3,5 detik tanpa interaksi**, serta **Toggle Tema, ringkasan akun, dan Logout** di bagian bawah).
   - **Mobile (`< 900px`):** Header ringkas atas otomatis tersembunyi ke atas saat pengguna scroll ke bawah dan muncul kembali saat scroll ke atas (`AppShellMobileHeader`), dipasangkan dengan **Floating Pill Mobile Dock** di bagian bawah (tab aktif melebar menampilkan ikon + label).
3. **`SideDrawer` Slide-In & Slide-Out Mulus:**
   - Menggunakan `AnimatePresence` + `motion.div` + `useSyncExternalStore(matchMedia)` (`type: 'tween'`, `duration: 0.32`, `ease: [0.16, 1, 0.3, 1]`): di desktop geser masuk/keluar dari kanan (`x: '100%' <-> 0`); di mobile murni naik/turun dari bawah (`y: '100%' <-> 0`). Consumer memisahkan state `open` dengan state konten terpilih agar isi panel tetap terlihat utuh selama animasi _slide-out_.
4. **Footer Publik Mobile:** Footer publik menambahkan `pb-24 md:pb-0` ketika Mobile Dock aktif (`hasMobileDock`), dan `0` padding ekstra pada halaman tanpa dock (`/kebijakan-privasi`).

### D. Maskot Nala & Interaksi

1. **Karakter Resmi:** Nala (`π` hijau `#2F6F57`, kacamata bundar kuning emas `#FFCA28`, sarung tangan & sepatu bot putih `#FFFFFF`, pipi merona coral) pada [`components/brand/nala-mascot.tsx`](../components/brand/nala-mascot.tsx).
2. **Hero Landing Page:**
   - Sembunyikan maskot Hero di mobile (`hidden lg:flex`) agar layar mobile langsung fokus pada headline & CTA.
   - Di desktop, tampilkan Nala menyapa terbuka tanpa kotak card dan tanpa Speech Bubble, dengan **pupil mengikuti kursor** (`pupilOffset`) dan **reaksi pose + partikel simbol matematika acak saat diklik**.
3. **Aturan Wajib Framer Motion (Anti-Bug Runtime):**
   - `transition={{ type: 'spring', ... }}` **HANYA** boleh dipakai pada properti nilai tunggal / 2 keyframe (misal `whileHover`, `whileTap`, `layoutId`).
   - Animasi keyframe array (> 2 nilai, misal `rotate: [-3, 8, -6, 0]`) **WAJIB** menggunakan `type: 'tween'` agar tidak melempar error invariant Framer Motion saat diklik.

### E. Tata Letak Anti-AI-Slop & Simetri

1. **Tanpa Kotak Ikon Berulang / Tumpukan Card Generik:**
   - Ganti daftar fitur bertumpuk card/kotak-ikon dengan **daftar bernomor polos dipisah garis tipis (`divide-y`)** atau **pratinjau UI produk interaktif 2-tab** (`<TeacherParentShowcase />`).
2. **Tinggi Kolom Simetris & Statis:**
   - Pada layout 2 kolom berpasangan (misal Level Penguasaan atau Split Auth), gunakan `items-stretch` dan hindari teks dinamis yang mengubah-ubah tinggi kartu saat hover/klik.
3. **Judul & Deskripsi Tidak Terpotong Sempit:**
   - Pada header detail/baca (seperti `/unit/[code]`), biarkan judul dan deskripsi mengalir penuh selebar kartu di atas pemisah prasyarat & tujuan pembelajaran, bukan dikurung dalam sub-kolom sempit.

### F. Halaman Autentikasi, Onboarding & Informasi Sekunder (Fase 2)

1. **Header Sederhana Tanpa Navbar Landing Page:** Rute `/masuk`, `/atur-ulang-sandi`, dan `/kebijakan-privasi` memakai `<AuthHeader />` (`sticky top-0`, kiri Logo brand, tengah bersih, kanan Toggle Tema + `Kembali ke beranda`), tanpa menu Landing Page dan tanpa Mobile Dock.
2. **Satu Layar Penuh Desktop (`100dvh` tanpa scroll):** Pada `/masuk` mode Masuk/Daftar, panel panduan kiri dan kartu form kanan dipadatkan (`p-5`/`p-6`) dan disejajarkan penuh (`max-w-[1152px]`) agar seluruh elemen termasuk peringatan `"Khusus akun siswa"` langsung terlihat dalam 1 viewport desktop tanpa scroll.
3. **Mode Terfokus 1-Kolom & Dokumen Simetris:** Saat memilih **Lupa kata sandi**, atau pada rute `/gabung` & `/atur-ulang-sandi`, gunakan 1 kartu terpusat (`max-w-[460px]`) dan jangan menaruh maskot di samping judul header form agar teks judul tidak terdorong sempit. Untuk halaman dokumen informasi seperti `/kebijakan-privasi`, gunakan container `max-w-[1152px]` sejajar penuh dengan `<AuthHeader />` & `<PublicFooter hasMobileDock={false} />` dalam layout editorial 2 kolom (Daftar Isi sticky di kiri `lg:col-span-4` + dokumen terpadu dipisah garis tipis di kanan `lg:col-span-8`).
4. **Peringatan Akun Siswa di Mobile (`< 1024px`):** Peringatan khusus akun siswa diletakkan **di atas form** agar langsung terbaca tanpa scroll ke bawah.

### G. Area Siswa & Sesi Fokus (Fase 3)

1. **Peta Belajar Kurva S Bertitik Mobile & Desktop (`/belajar`):** Baik desktop (`>= 640px`) maupun mobile (`< 640px`) menampilkan **kurva S bertitik SVG terpusat ala `BelajarInggris`** dengan simpul ganda + tag `MULAI`/`LANJUT`, label polos berselang-seling kiri/kanan, serta strip prioritas ringkas 1 baris (`Sedang berjalan`) & chip klik `Saran guru` agar peta belajar langsung tampil di layar pertama mobile.
2. **Drawer Detail Bab Terfokus 2-Tab (`Alur Belajar` | `Info & Level`):** Membuka Bab langsung menampilkan tab default **Alur Belajar** (daftar langkah vertikal bertitik, horizontal sejajar dengan **tombol ikon compact `44×44px`** di mobile dan tombol berlabel di desktop), sementara ringkasan, prasyarat, tujuan, & 4 indikator Level berada di tab **Info & Level**.
3. **Bilah Bawah Konten Sub-Bab (`/belajar/[code]/[activityId]`):** Layar baca materi memakai progress bar bersegmen per langkah, pengantar ringkas Nala, serta bilah bawah tetap dengan tombol **`Peta bab`** di kiri dan **`Lanjut →`** di kanan.
4. **Sesi Fokus & Aksesibilitas Shortcut:** Transisi antar-soal memakai `AnimatePresence` + `motion.section` (`type: 'tween'`, hormati `useReducedMotion()`), animasi pop lencana hasil (`type: 'tween'`), langkah pembahasan muncul berurutan (`animate-nala-reveal`), dan shortcut keyboard `Enter` tetap aktif penuh.
5. **Kemajuan per Bab & Sinkronisasi Tema (`/kemajuan` & `/profil`):** Kartu **Kemajuan per bab** dirender **1 bab per baris penuh** (tidak lagi 2 kolom sempit), sementara `MasteryIndicatorsRow` menampilkan label ringkas vertikal tanpa kalimat `lockReason` panjang yang menabrak batas kartu (alasan kunci ditampilkan di banner bawah saat kartu terkunci diklik). Toggle tema di sidebar/header dan `/profil` tersinkron langsung via `nalamatika:theme-change`.

### H. Area Guru Desktop & Tablet-First (Fase 4)

1. **Dashboard Guru (`/guru`):** 4 KPI interaktif dengan transisi masuk bertahap (`type: 'tween'`) yang langsung tertaut ke aksi relevan, digabungkan dengan Bento Grid **50/50 simetris** (`lg:grid-cols-2`: **Grafik Aktivitas 7 Hari** dengan baseline datar untuk nilai nol + **Kartu Kode Guru & Aksi Cepat**, sejajar sumbu tengah dengan KPI di atas dan antrean uraian/siswa pasif di bawah) yang langsung membuka `SideDrawer` Detail Siswa (`width="xl"`).
2. **`SideDrawer` Portal & Pratinjau PDF Inline:**
   - `SideDrawer` dirender melalui `createPortal(..., document.body)` agar terbebas dari `margin-top` kelas `space-y-*` induk serta rata tepi atas/bawah/kanan di desktop (`md:rounded-l-[20px] md:border-y-0 md:border-r-0`).
   - CSP pada `next.config.ts` mengizinkan `frame-src 'self' blob:` (dengan tetap menjaga `frame-ancestors 'none'` dan `X-Frame-Options: DENY`) agar pratinjau `<iframe src="blob:...">` di `ReportPdfDialog` tidak diblokir browser.
3. **Navigasi Guru & Admin Tanpa `Profil` Ganda:** Sidebar footer sudah menampung avatar akun, sehingga item menu `Profil` dihapus untuk `teacher` (avatar diarahkan ke `/guru/pengaturan`) dan `superadmin`. Hanya `student` yang menampilkan menu `Profil`.
4. **Manajemen Siswa & Laporan (`/guru/siswa`):** Memakai `<DataTable pageSize={10}>` (toolbar seragam `40px`, sel `px-3.5 py-3` agar lega di tablet `768px–1024px`) dengan filter pill (`Semua` | `Uraian menunggu` | `Belum aktif 7 hari`) dan 6 kolom praktis (**Siswa**, **Poin**, **Hari belajar**, **Indikator**, **Penilaian uraian**, serta aksi ikon mata `<Eye />` `34×34px`, tanpa `Sorotan Bab`, tanpa badge `"Siswa"`, tanpa ikon `<Flame>`); tombol `Ekspor Excel` (`40px`) membuka Modal Filter Excel (`.xlsx`, tanpa CSV); `ReportPdfDialog` memakai alur **2 langkah dengan pratinjau PDF inline**; hapus catatan/rekomendasi memakai Toast **Undo 5 detik**.
5. **Kurikulum, Room Chat AI Kit & Pengaturan (`/guru/konten` & `/guru/pengaturan`):**
   - Toolbar dan kolom `Aksi` tabel memakai tombol kompak (`34px–40px`), Ekspor Excel berupa tombol ikon + tooltip, tanpa tombol Duplikasi Bab di UI agar aksi `Kelola` + Hapus muat 1 baris rapi.
   - **AI Kit Wawancara** berbentuk **Room Chat Interaktif bersama Nala** (pilihan awal netral belum tersorot, tanya bertahap 1 topik per giliran dengan bahasa jelas `"Jumlah soal di tiap level"`, gelembung jawaban guru + tombol `Ubah`, lalu kartu Prompt + Templat `.xlsx`).
   - Halaman Pengaturan memakai grid atas **50/50 sejajar (`InviteCodeCard` + `Nama tampilan guru` dengan `h-full justify-between`)**, strip penuh **Unduh rekap data siswa** di bawahnya, serta tombol kompak `38px`.

### I. Area Admin (`/admin`, `/admin/guru`, `/admin/siswa`, `/admin/konten`, `/admin/sistem` — Fase 5)

1. **Navigasi Superadmin 5 Menu Bersih (`AppShell`):** Sidebar Admin menampilkan 5 menu langsung (**Beranda** `/admin`, **Guru** `/admin/guru`, **Siswa** `/admin/siswa`, **Konten** `/admin/konten`, **Sistem** `/admin/sistem`) tanpa tombol _"Tampilan guru"_ dan tanpa menu _Profil_ ganda; avatar akun Admin di kaki sidebar diarahkan ke `/admin/sistem` (konsisten dengan Guru ke `/guru/pengaturan`).
2. **Sentralisasi Statistik di `/admin` & Fokus CRUD/Pantauan di Menu Lainnya:**
   - `/admin` (_default route_ login Superadmin) memusatkan 4 KPI platform, Bento Grid 50/50 **Grafik Aktivitas 7 Hari Lintas Kelas** + **Status Kurikulum & Aksi Cepat**, serta **Catatan Audit** & **Riwayat Impor Terbaru**.
   - `/admin/guru` fokus pada `<DataTable pageSize={10}>` akun guru, aksi baris `34×34px`, **`SideDrawer` Tambah Guru** (tertutup default), dan **`SideDrawer` Detail Guru**.
   - `/admin/siswa` fokus pada `<DataTable pageSize={10}>` siswa & akun menunggu kode lintas guru, filter status + dropdown guru, serta dialog `Pindahkan guru` dan `Hapus / Anonimisasi` (`KONFIRMASI`), tetap mengisolasi `teacher_notes`.
3. **Pantauan Konten Kurikulum & Moderasi Darurat (`/admin/konten`):** Menampilkan `<DataTable>` seluruh bab beserta **Pembuat bab**, **Pemeriksa terakhir**, komposisi aktivitas/soal, serta **`SideDrawer` Detail Bab** (sebaran Level 1–4, daftar aktivitas, pratinjau publik, dan tombol moderasi darurat **`Tarik ke Konsep`**) tanpa editor TipTap atau AI Kit milik guru.
4. **Sistem, Pengaturan & Profil Admin Terpadu (`/admin/sistem`):** Baris atas menggunakan grid **50/50 simetris** (**Kesehatan sistem** di kiri + **Nama tampilan admin** di kanan dengan tombol simpan ikon `36×36px`), diikuti pengaturan `app_settings` (grid bawah 50/50 simetris) dan tab `Catatan audit` | `Riwayat impor` (`<DataTable pageSize={8}>`).

---

## 2. Log Iterasi Tersimpan (Fase 0 – Fase 5)

| Tahap                              | Masalah / Masukan Awal                                                                                                                                                                                                                                                                                                                                                                    | Perbaikan yang Diterapkan                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Fase 0 (Fondasi)**               | Belum ada brand Nala, toggle tema tersembunyi di Profil, kontras Mode Gelap rusak (`text-white`, kuning teks putih), `Button` tidak sejajar `<Link>`, diksi masih `Unit` & `FND/APP/ADV/MST`, menu admin `superadmin` ada `Tampilan Guru` & `Profil` ganda.                                                                                                                               | Dibangun `NalamatikaLogo`, `NalaMascot` (15 mood sesuai Character Sheet resmi), `AppShell` + Floating Pill Mobile Dock, `ToastProvider` (+ Undo 5 detik), `SideDrawer`, `Modal`, `DataTable`, `BabDivider`, diksi `Bab` + `Level 1–4`, hapus `Tampilan Guru`, perbaikan seluruh bug kontras, serta penyesuaian `ThemeToggle` menjadi default Terang (`light`/`dark` saja, ikon Matahari/Bulan).                                                                                                                                                                                                                                                              |
| **Fase 1 (Iterasi 1)**             | Tagline terlalu panjang; ilustrasi Hero statis dengan Speech Bubble; kurva level lebih cocok di seksi Level; `/unit/[code]` masih sempit & penuh tombol filter; navbar belum terhubung ke seksi halaman.                                                                                                                                                                                  | Tagline diganti **`Bernalar dengan Matematika`**; Hero mengadaptasi atmosfer terbuka [`deepalipathe.com/landing`](https://deepalipathe.com/landing/) dengan awan & simbol matematika mengalir + Nala tanpa Speech Bubble; seksi Level dibuat 2 kolom interaktif (4 bar kiri + kurva sinkron kanan); `/unit/[code]` diperlebar menjadi `1200px` dengan Timeline Vertikal Sticky; navbar ditambah 4 menu garis bawah meluncur sinkron scroll.                                                                                                                                                                                                                  |
| **Fase 1 (Iterasi 2)**             | Navbar butuh morphing glass pill (`scrollY > 80`); mobile cukup mobile dock; Nala Hero perlu disembunyikan di mobile, pupil ikuti kursor & klik reaksi lucu di desktop; tinggi kartu kurva berubah-ubah; judul bab terpotong; seksi Guru terlalu AI Slop; klik Nala sempat memicu error Framer Motion `spring` multi-keyframe.                                                            | Morphing navbar `framer-motion` + Mobile Dock terpasang; `HeroNalaMascot` (`hidden lg:flex`) dengan pelacakan kursor & klik reaksi lucu (`type: 'tween'` untuk keyframe > 2 nilai); teks dinamis di bawah kurva level dihapus agar tinggi kiri-kanan simetris statis; header bab dilepas dari sub-kolom sempit; seksi Guru dirombak menjadi `<TeacherParentShowcase />` 2-tab anti-slop.                                                                                                                                                                                                                                                                     |
| **Fase 2 (Autentikasi & Privasi)** | `/masuk` terlalu tinggi melebihi 1 layar desktop & tidak simetris; navbar di `/masuk`, `/atur-ulang-sandi`, dan `/kebijakan-privasi` masih membawa menu Landing Page; maskot di `/gabung` mendorong judul form; Lupa kata sandi masih 2 kolom; `/kebijakan-privasi` masih sempit (`780px`) & bertumpuk kartu; di mobile peringatan siswa di bawah form.                                   | Dibuat `<AuthHeader />` ringkas `sticky` (tanpa menu Landing Page & Mobile Dock); `/masuk` disejajarkan penuh `1152px` (50/50 simetris, muat 1 layar desktop tanpa ruang kosong janggal); mode Lupa kata sandi beralih ke 1-kolom terpusat; maskot pengganggu teks dihapus dari header form `/gabung`; peringatan siswa di mobile dipindah ke atas form; `/kebijakan-privasi` memakai `<AuthHeader />` + `<PublicFooter hasMobileDock={false} />` dengan layout editorial 2 kolom simetris `1152px`.                                                                                                                                                         |
| **Fase 3 (Area Siswa & Shell)**    | Peta belajar belum seragam dengan kurva S bertitik di mobile; top navbar desktop memakan layar; `Kemajuan per bab` terlalu sempit & teks bertabrakan; `SideDrawer` mobile sempat slide dari kanan; Drawer masih didahului deskripsi/banner panjang; card sesi/saran memakan layar mobile; sub-bab mobile belum pakai tombol ikon sejajar kanan; layar materi belum ada tombol `Peta bab`. | `AppShell` tanpa top navbar desktop dengan **sidebar kiri collapsible** (hover buka + tutup otomatis ~3,5 detik + Toggle Tema & Logout di bawah) + mobile header auto-hide; `SideDrawer` memakai `useSyncExternalStore(matchMedia)` agar mobile slide-up/down dan desktop slide-right; Peta Belajar menerapkan **kurva S bertitik di mobile & desktop**, strip prioritas ringkas 1 baris + chip `Saran guru`; Drawer memakai **2 tab (`Alur Belajar` default \| `Info & Level`)** + tombol ikon compact `44×44px` sejajar kanan di mobile; layar materi menambah tombol **`Peta bab`** di kiri bilah bawah; `Kemajuan per bab` 1 bab/baris dengan teks rapi. |
| **Fase 4 (Area Guru)**             | Beranda guru kaku & kurang simetris; preview PDF terblokir CSP; `SideDrawer` ada gap bawah; toolbar & tombol di `/guru/konten` kebesaran, AI Kit masih horizontal tab membingungkan, fitur duplikasi kurang praktis; tabel `/guru/siswa` ada kolom `Sorotan Bab`/`Uraian` kurang jelas; `/guru/pengaturan` tidak simetris & tombol besar.                                                 | Perbaikan CSP `frame-src 'self' blob:` untuk preview PDF inline; `SideDrawer` dipindah ke `createPortal(..., document.body)` rata tepi; hapus `Profil` ganda dari sidebar guru/admin; Dashboard 50/50 simetris (`lg:grid-cols-2`); AI Kit diubah jadi **Room Chat Wawancara Interaktif** + hapus Duplikasi dari UI; Tabel Siswa 6 kolom praktis + `<Eye />` `34px`; `/guru/pengaturan` **50/50 simetris** dengan inline bar tombol ikon `36×36px`.                                                                                                                                                                                                           |
| **Fase 5 (Area Admin)**            | Manajemen guru, siswa, dan log audit masih bercampur di `/admin/guru`; form _Tambah guru_ terbuka default; menu Konten Admin masih memakai CMS guru; KPI berulang di semua menu; profil Admin masih terpisah di `/profil`.                                                                                                                                                                | Rombak `AppShell` ke 5 menu Admin (**Beranda** `/admin`, **Guru** `/admin/guru`, **Siswa** `/admin/siswa`, **Konten** `/admin/konten`, **Sistem** `/admin/sistem`); sentralisasi statistik & grafik 7 hari di `/admin`; pisah `/admin/konten` khusus pantauan pembuat/pemeriksa & moderasi darurat; hapus KPI berulang di `/admin/guru`, `/admin/siswa`, `/admin/konten`, `/admin/sistem`; gabungkan Nama tampilan Admin ke `/admin/sistem` dalam grid 50/50 simetris bersama Kesehatan Sistem.                                                                                                                                                              |
