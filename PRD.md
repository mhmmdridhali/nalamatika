# PRD.md — Nalamatika

Spesifikasi perilaku produk dan teknis untuk membangun Nalamatika di Google Antigravity.
Dokumen terkait: `Spec.md` (definisi domain, kurikulum, glosarium, standar bahan ajar), `Design.md` (UI/UX), `.agents/rules/nalamatika.md` dan `AGENTS.md` (aturan kerja agen).

**Urutan otoritas bila ada konflik:** `Spec.md` (makna domain) → `PRD.md` (perilaku dan teknis) → `Design.md` (tampilan). Jika dua dokumen bertentangan atau sebuah spesifikasi ambigu, **berhenti dan tanyakan** ke developer, jangan menebak. Bagian bertanda **[VERIFIKASI]** harus dicek terhadap dokumentasi resmi saat setup/implementasi, karena batas layanan dan API bisa berubah.

---

## 1. Ringkasan

Nalamatika adalah aplikasi web belajar matematika SMA/MA (Kelas X, XI, XII; kemudian TKA dan UTBK-SNBT) untuk **belajar mandiri dan bimbingan belajar individu**. Pengguna awal adalah siswa bimbel. Aplikasi adalah media ajar, bukan produk yang dijual.

Prinsip yang tidak boleh dilanggar:

1. **Kunci jawaban tidak pernah sampai ke browser** sebelum soal dijawab, dan penilaian selalu di server.
2. **Guru mengelola semuanya dari HP/tablet**, tanpa menyentuh kode, database, atau LaTeX.
3. **Konten adalah data terstruktur**, bukan HTML mentah. Kode unit, prasyarat, dan jalur dapat diubah tanpa deploy.
4. **Data siswa milik guru**; setiap pihak hanya melihat data yang menjadi haknya (diterapkan di database lewat RLS, bukan hanya di UI).
5. **Mobile-first**: HP dan tablet adalah perangkat utama.

Aplikasi percobaan sebelumnya (Google Apps Script + Google Sheets) ada di `/legacy` sebagai referensi dan sumber data konten. **Jangan melanjutkan atau menyalin arsitekturnya**; celah keamanannya tercatat di bagian 17.

---

## 2. Keputusan terkunci

| ID   | Keputusan                                                                                                                            | Catatan                                                                                                                                                                                                                                           |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| K-01 | Next.js (App Router, TypeScript strict) + Supabase (Auth, Postgres, Storage)                                                         | Pakai versi stabil terbaru saat setup dan pin versinya.                                                                                                                                                                                           |
| K-02 | Hosting di Vercel paket gratis                                                                                                       | Syarat paket gratis membatasi penggunaan komersial; risiko diterima developer. Kode harus portabel: hanya fitur standar Next.js.                                                                                                                  |
| K-03 | Penyimpanan file: Supabase Storage dulu                                                                                              | Akses lewat antarmuka `StorageProvider` agar bisa pindah ke Cloudflare R2 tanpa ubah pemanggil. Google Drive tidak dipakai.                                                                                                                       |
| K-04 | Login email+kata sandi dan Google OAuth                                                                                              | Google tidak wajib.                                                                                                                                                                                                                               |
| K-05 | Peran: `pending`, `student`, `teacher`, `superadmin`                                                                                 | Superadmin = developer. Guru = klien.                                                                                                                                                                                                             |
| K-06 | Satu kode undangan tetap per guru; satu siswa terhubung ke satu guru; siswa langsung bergabung setelah memasukkan kode               | Guru dapat menutup kode, mengganti kode, dan mengeluarkan siswa.                                                                                                                                                                                  |
| K-07 | Penilaian di server; kunci terpisah dan tidak dapat dibaca peran siswa                                                               | Lihat bagian 8 dan 10.                                                                                                                                                                                                                            |
| K-08 | Status konten: `draft` → `verified` → `published`; hanya guru yang memeriksa                                                         | AI hanya menyusun draf di luar aplikasi pada rilis 1.                                                                                                                                                                                             |
| K-09 | Google Sheets hanya untuk impor/ekspor, lewat file CSV/XLSX                                                                          | Integrasi Sheets API langsung ditunda.                                                                                                                                                                                                            |
| K-10 | Rilis 1 mencakup Kelas X–XII (unit terbit bertahap), empat level penguasaan lengkap, laporan PDF, rekomendasi unit, dan catatan guru | Unit yang belum diperiksa guru disembunyikan dari siswa.                                                                                                                                                                                          |
| K-11 | Materi terbuka untuk publik; soal, nilai, dan progres butuh akun siswa                                                               | Penanda `is_public` per unit, default `true`.                                                                                                                                                                                                     |
| K-12 | Level Mastery memakai soal otomatis plus tugas uraian yang dinilai guru, **tidak menahan** kenaikan                                  | Ditetapkan sesuai `Spec.md` D-04.                                                                                                                                                                                                                 |
| K-13 | UI berbahasa Indonesia; identifier kode, tabel, dan kolom berbahasa Inggris                                                          |                                                                                                                                                                                                                                                   |
| K-14 | Repo GitHub public (portofolio) + alur GitHub → Vercel otomatis; migrasi database di repo                                            | Pengaman ketat sejak commit pertama: `legacy/`, `.env*` (kecuali `.env.example`), dan dump wajib di `.gitignore`; bank soal asli guru tidak di-commit ke Git (hanya data dummy sintetis); secret hanya di Vercel/GitHub Secrets + CI secret scan. |
| K-15 | Zona waktu default `Asia/Makassar`, dapat diubah di `app_settings`                                                                   | Ditetapkan (`Spec.md` D-08) untuk perhitungan hari belajar.                                                                                                                                                                                       |

---

## 3. Peran dan izin

| Kemampuan                                             | Tamu | Pending | Siswa | Guru                   | Superadmin |
| ----------------------------------------------------- | ---- | ------- | ----- | ---------------------- | ---------- |
| Baca landing page dan materi terbit publik            | ✔    | ✔       | ✔     | ✔                      | ✔          |
| Memasukkan kode guru                                  | —    | ✔       | —     | —                      | —          |
| Mengerjakan soal, melihat pembahasan, progres sendiri | —    | —       | ✔     | —                      | —          |
| Melihat siswa sendiri (daftar, progres, percobaan)    | —    | —       | —     | ✔                      | ✔          |
| Rekomendasi unit, catatan pribadi, komentar laporan   | —    | —       | —     | ✔ (siswanya)           | —          |
| Mengunduh laporan PDF                                 | —    | —       | —     | ✔ (siswanya)           | ✔          |
| Mengelola konten (unit, aktivitas, soal)              | —    | —       | —     | ✔ (`can_edit_content`) | ✔          |
| Memeriksa dan menerbitkan konten                      | —    | —       | —     | ✔                      | ✔          |
| Mengelola kode guru sendiri                           | —    | —       | —     | ✔                      | ✔          |
| Membuat akun guru, mengubah peran, pengaturan sistem  | —    | —       | —     | —                      | ✔          |

Aturan peran:

- Akun baru selalu `pending`. Peran berubah hanya lewat tindakan server: redeem kode (`pending` → `student`) atau tindakan superadmin (membuat guru).
- Pengguna **tidak boleh** mengubah `role`, `is_active`, atau relasi guru–siswa miliknya lewat klien. Terapkan di RLS dan di server.
- Superadmin pertama dibuat manual sekali lewat SQL (dokumentasikan di `db/README.md`). Tidak ada pendaftaran sebagai superadmin atau guru lewat UI publik.
- Catatan pribadi guru tidak ditampilkan di UI mana pun selain milik guru penulisnya.
- Pada rilis 1 guru pertama memiliki `can_edit_content = true`; akun guru baru berikutnya dibuat dengan `can_edit_content = false` secara default sampai diaktifkan oleh superadmin (`Spec.md` D-06).

---

## 4. Lingkup

**Rilis 1 (wajib):** semua fitur FR di bagian 5, kecuali yang bertanda **[Menyusul]**.

**Menyusul (jangan dibangun sekarang):** tes awal (diagnostik), saran belajar otomatis, jalur LANJUT/TKA/UTBK (struktur data sudah disiapkan, konten belum), soal benar/salah sebagai tipe tersendiri (sementara memakai `mcq_complex`), video (blok `video_url` sudah ada, tanpa hosting sendiri), papan peringkat, akun orang tua, PWA offline, integrasi Google Sheets API langsung, AI di dalam aplikasi.

---

## 5. Persyaratan fungsional

Setiap persyaratan punya ID dan kriteria penerimaan (AC). Agen pengembang wajib menulis tes untuk AC bertanda 🧪.

### 5.1 Autentikasi dan onboarding (FR-AUTH)

- **FR-AUTH-1** Masuk/daftar dengan email+kata sandi dan Google lewat Supabase Auth. Google OAuth dikonfigurasi pada 1 proyek aktif (`nalamatika-prod`) sejak awal demi kemudahan login; selama pengembangan `M0`–`M8`, `nalamatika-prod` menonaktifkan _Confirm email_ (tanpa setup Custom SMTP/DNS), dan kebutuhan Custom SMTP (mis. Resend/Brevo) baru dievaluasi menjelang peluncuran di `M9` **[VERIFIKASI]**.
- **FR-AUTH-2** Saat akun dibuat, profil dibuat otomatis (trigger database) dengan `role = 'pending'`.
- **FR-AUTH-3** Tamu yang menekan tombol soal/nilai dialihkan ke Masuk/Daftar, lalu setelah berhasil **dikembalikan ke halaman asal** (parameter `next` divalidasi: hanya path internal).
- **FR-AUTH-4** Pengguna `pending` diarahkan ke layar "Masukkan kode guru". Kata sandi tidak pernah disimpan atau dicatat aplikasi.
- AC 🧪: user `pending` tidak bisa membuka halaman siswa; `next` dengan URL eksternal diabaikan.

### 5.2 Kode guru dan hubungan guru–siswa (FR-INV)

- **FR-INV-1** Setiap guru punya tepat satu kode: 8 karakter dari alfabet tanpa karakter ambigu (tanpa `0/O/1/I/L`), dibuat dengan generator acak yang aman, unik, tidak peka huruf besar/kecil saat dimasukkan.
- **FR-INV-2** Redeem kode (server action): memeriksa kode ada dan `invite_enabled`, membuat baris `teacher_students`, mengubah peran menjadi `student`. Pengguna hanya boleh punya satu guru aktif (`uq_teacher_students_active`).
- **FR-INV-3** Pembatasan percobaan: maksimal **5 percobaan gagal** per akun per 15 menit dan **40 percobaan gagal** per alamat IP per jam (`WHERE success = false`, agar banyak siswa dari Wi-Fi sekolah/bimbel atau CGNAT yang sama tidak terblokir), dicatat di `code_attempts`. `ip_hash` memakai `HMAC-SHA256` dengan secret server. Pesan galat tidak membedakan "kode salah" dan "kode ditutup".
- **FR-INV-4** Guru dapat: menutup/membuka kode, **mengganti** kode (kode lama langsung tidak berlaku, siswa yang sudah bergabung tidak terpengaruh), mengeluarkan siswa (`status = 'removed'`; baris riwayat tetap tersimpan utuh untuk daftar siswa dikeluarkan di layar `G9`, namun guru tidak lagi melihat progres/data belajarnya; siswa kembali `pending` dan dapat bergabung ke guru lain).
- **FR-INV-5** Perpindahan siswa aktif ke guru lain dilakukan oleh superadmin.
- AC 🧪: kode salah 6 kali berturut-turut memblokir sementara; kode yang diganti tidak bisa dipakai; siswa yang dikeluarkan tidak muncul di daftar siswa aktif guru dan dapat bergabung ulang ke guru lain.

### 5.3 Halaman dan materi publik (FR-PUB)

- **FR-PUB-1** Landing page publik: penjelasan layanan, tombol Masuk/Daftar, katalog unit terbit.
- **FR-PUB-2** Katalog dapat difilter per kelas (X/XI/XII). Unit `published` dan `is_public` dapat dibuka tamu; aktivitas bertipe MAT/EX/REF dapat dibaca; aktivitas QUIZ menampilkan judul tetapi meminta login.
- **FR-PUB-3** Tidak ada data soal (isi soal, opsi, kunci) yang dikirim ke tamu.
- AC 🧪: permintaan anonim ke tabel soal/kunci ditolak; halaman publik tidak mengandung data soal.

### 5.4 Peta belajar dan sesi belajar (FR-LRN)

- **FR-LRN-1** Siswa melihat unit sesuai kelas yang dipilih (default semua kelas terbit), dalam bentuk peta langkah (lihat `Design.md`). Prasyarat unit hanya ditandai (lunak), tidak mengunci.
- **FR-LRN-2** Setiap unit memiliki urutan aktivitas: MAT/EX/VID (opsional) lalu empat aktivitas QUIZ (FND, APP, ADV, MST), dan REF di akhir.
- **FR-LRN-3** Aktivitas MAT/EX/REF selesai saat siswa menekan "Lanjut" di akhir; dicatat di `activity_progress`.
- **FR-LRN-4** Sesi soal (QUIZ): lihat 5.5. Siswa boleh mengulang sesi sebanyak yang dibutuhkan; tidak ada pembatasan percobaan.
- **FR-LRN-5** Rekomendasi guru ditandai di peta dan di beranda siswa.

### 5.5 Soal dan penilaian (FR-GRD)

Tipe soal rilis 1 (`questions.type`):

- `mcq` — pilihan ganda, satu jawaban benar.
- `mcq_complex` — pilihan ganda kompleks: pilih semua pernyataan yang benar. Skor semua-atau-tidak sama sekali secara default; opsi `partial_credit` memberi skor proporsional (benar dikurangi salah, minimum 0).
- `short_answer` — isian singkat dengan **1..n kotak** (`fields`). Setiap kotak punya daftar jawaban yang diterima (alternatif sah). Nilai antar kotak **berurutan dan semuanya wajib**; ini memperbaiki bug lama yang mengartikan koma sebagai alternatif.
- `essay` — uraian singkat, hanya untuk Mastery; dinilai guru (lihat 5.6).

Aturan umum:

- **FR-GRD-1** Mulai & lanjutkan sesi: jika siswa sudah memiliki `attempt` berstatus `in_progress` untuk aktivitas `QUIZ` tersebut, server otomatis **melanjutkan** sesi tersebut pada soal pertama yang belum dijawab; opsi "Mulai sesi baru" menandai `attempt` lama sebagai `abandoned` lalu memulai sesi baru. Saat sesi baru dimulai, server memilih soal `published` untuk (unit, level), maksimum `session_size` (default `8`) secara acak jika bank lebih besar, mengacak urutan soal dan opsi (bila `shuffle_options`), dan menyimpan urutan itu di `attempt_questions`.
- **FR-GRD-2** Jawab soal (satu per satu): server menilai dan **baru saat itu** mengembalikan benar/salah, jawaban benar, dan pembahasan soal tersebut. Soal yang sudah dijawab dalam sesi tidak bisa dijawab ulang di sesi yang sama.
- **FR-GRD-3** Selesai sesi: server menghitung skor, memperbarui indikator, poin, dan hari belajar (5.6, 5.7), lalu mengembalikan ringkasan.
- **FR-GRD-4** Penilaian tidak pernah dilakukan di klien dan klien tidak pernah menulis skor.
- **FR-GRD-5** Normalisasi jawaban isian (diterapkan di `lib/grading`, murni dan teruji):
  - potong spasi, normalisasi Unicode (NFKC), minus Unicode `−` → `-`, huruf kecil untuk teks;
  - desimal: koma atau titik sebagai desimal, `1.500` dianggap ambigu (1,5 atau seribu lima ratus) → dinilai benar bila salah satu tafsiran cocok jawaban yang diterima, kecuali kotak menyatakan `numeric_format = 'integer'`;
  - pecahan `a/b` dinilai sebagai bilangan rasional eksak dan dianggap sama dengan desimal setara dalam toleransi kotak (`tolerance`, default 0);
  - bentuk ekspresi (`answer_type = 'expression'`): bandingkan string kanonik (spasi dibuang, `√`→`sqrt`, `^` dinormalisasi); **tidak ada** penyederhanaan aljabar otomatis; jawaban setara lain harus didaftarkan sebagai alternatif.
- **FR-GRD-6** Format kanonik yang dihasilkan keypad rumus siswa: `a/b`, `sqrt(x)`, `x^n`, `pi`, `log_b(x)`. Tampilan terbentuk dari kanonik ini via KaTeX (termasuk `log_b(x)` yang wajib dirender sebagai `{}^{b}\log(x)`, lihat `Design.md`).
- AC 🧪 (wajib, minimal 40 kasus uji di `lib/grading`): `2, 8` pada dua kotak dinilai per kotak berurutan; `0,5` = `1/2` = `0.5`; `1.500` dengan `integer`; kotak kosong salah; spasi dan huruf besar; jawaban alternatif; PG kompleks semua-atau-tidak sama sekali dan proporsional; tidak ada kunci di payload sebelum dijawab.

### 5.6 Indikator penguasaan, progres, dan poin (FR-MST)

- **FR-MST-1** Empat indikator per unit: FND, APP, ADV, MST. Status per (siswa, unit, level): `not_started`, `in_progress`, `achieved`, disimpan di `unit_level_progress`.
- **FR-MST-2** `achieved` bila `best_score_pct ≥ threshold` (default `70`, di `app_settings.mastery_threshold`). Skor otomatis dihitung dari soal bertipe `mcq`, `mcq_complex`, `short_answer`. Soal `essay` tidak masuk skor otomatis. Setiap aktivitas `QUIZ` (termasuk `MST`) wajib memiliki minimal 1 soal otomatis agar tidak terjadi pembagian nol.
- **FR-MST-3** Level berikutnya terbuka bila level sebelumnya `achieved`, atau bila guru membukanya (`level_unlocks`). FND selalu terbuka. Level yang belum terbuka tetap terlihat (terkunci) dengan alasan.
- **FR-MST-4** Soal `essay` pada MST: siswa mengirim teks; status `pending` sampai guru menilai dengan rubrik tiga tingkat (1 belum tepat, 2 memadai, 3 baik) dan komentar. Hasilnya tampil di laporan dan di riwayat siswa. **Tidak menahan** indikator MST.
- **FR-MST-5** Poin belajar (XP): `+10` per jawaban benar penuh, `+5` per materi selesai (hanya pertama kali per aktivitas), `+20` bonus selesai sesi, `+50` saat indikator pertama kali `achieved`. Disimpan di `xp_events` dengan jaminan idempotensi (`UNIQUE (student_id, kind, ref_id)`) dan ditampilkan kumulatif di akhir sesi (`Design.md` S4).
- **FR-MST-6** Hari belajar: hari kalender (zona waktu `app_settings.timezone`, default `Asia/Makassar`) di mana siswa menyelesaikan ≥1 aktivitas. Rangkaian = hari berurutan. Tidak ada hukuman, tidak ada pesan rasa bersalah; hanya tampilkan rangkaian saat ini dan terbaik.
- AC 🧪: skor 69% tidak mencapai, 70% mencapai; level terkunci tidak bisa dimulai lewat panggilan API langsung; essay tidak mengubah `best_score_pct`.

### 5.7 Bimbingan guru (FR-TCH)

- **FR-TCH-1** Daftar siswa: nama, unit aktif, unit selesai, status empat indikator unit aktif, aktivitas terakhir.
- **FR-TCH-2** Detail siswa: progres tiap unit (empat indikator, skor terbaik dan terakhir, jumlah percobaan), riwayat percobaan, soal yang sering salah (diagregasi dari `attempt_answers` dan `questions.tags`), esai yang menunggu penilaian.
- **FR-TCH-3** Rekomendasi unit: guru menandai unit (dan level opsional) berikutnya untuk satu siswa dengan catatan singkat; siswa melihatnya; dapat ditandai selesai otomatis saat siswa menyelesaikan level itu.
- **FR-TCH-4** Catatan pribadi guru per siswa (privat, tidak pernah tampil ke siswa maupun laporan).
- **FR-TCH-5** Guru dapat membuka level lebih awal untuk siswa tertentu.
- **FR-TCH-6** Guru hanya melihat siswanya sendiri (RLS).

### 5.8 Laporan belajar PDF (FR-RPT)

- **FR-RPT-1** Guru memilih siswa dan periode (rentang tanggal; preset satu bulan dan satu semester), menulis **komentar untuk orang tua** (terpisah dari catatan pribadi), lalu mengunduh PDF.
- **FR-RPT-2** Isi PDF (A4 portrait): identitas (nama siswa, nama guru, periode, tanggal cetak), ringkasan (unit dipelajari, jumlah sesi, hari belajar), tabel unit (empat indikator dengan simbol dan teks, skor terbaik, jumlah percobaan), "Perlu diperkuat" (maksimal 5 topik dari tag soal yang paling sering salah), unit yang disarankan berikutnya (rekomendasi guru), komentar guru untuk orang tua, uraian yang sudah dinilai (ringkas), catatan kerahasiaan di kaki halaman.
- **FR-RPT-3** PDF **tidak memuat** kunci jawaban, isi soal, catatan pribadi guru, atau data siswa lain.
- **FR-RPT-4** Dibuat sesuai permintaan di server (Route Handler) dan tidak disimpan. Setiap pembuatan dicatat di `report_exports` (siapa, siapa siswanya, periode, waktu).
- **FR-RPT-5** Hanya guru dari siswa itu (dan superadmin) yang bisa membuat. Orang tua belum punya akun; siswa belum mengunduh sendiri.
- **FR-RPT-6** Nama file: `Laporan-Belajar_{nama-siswa-slug}_{YYYY-MM-DD}.pdf`.
- AC 🧪: guru lain mendapat 403; PDF tidak mengandung string kunci/catatan pribadi pada kasus uji; periode kosong menghasilkan laporan dengan keterangan "belum ada aktivitas".
- Pustaka PDF dipilih lewat spike S2 (bagian 16).

### 5.9 Manajemen konten (FR-CMS)

- **FR-CMS-1** CRUD, urutkan ulang, dan duplikasi untuk unit, aktivitas, dan soal, dari layar HP/tablet.
- **FR-CMS-2** Status konten `draft` → `verified` → `published`. Perubahan pada isi konten `verified`/`published` mengembalikannya ke `draft` kecuali perubahan hanya urutan atau judul. Menandai `verified` mencatat `verified_by` dan `verified_at`. Setiap aktivitas `QUIZ` (termasuk `MST`) wajib memiliki minimal 1 soal otomatis agar boleh berstatus `verified`/`published`. Hanya guru (`can_edit_content` untuk tulis) dan superadmin yang boleh.
- **FR-CMS-3** Pratinjau "tampilan siswa" sebelum terbit, memakai komponen yang sama dengan halaman siswa.
- **FR-CMS-4** Editor memakai blok terstruktur (bagian 9.1) dan papan ketik rumus visual; guru tidak melihat LaTeX. Editor blok dan rumus visual penuh guru (TipTap + MathLive) di-_lazy-load_ khusus di rute `/guru/konten/*`, terpisah dari komponen keypad rumus visual ringan kustom (`< 5 KB`) di halaman sesi siswa (spike S1).
- **FR-CMS-5** Unit memiliki: kode, kelas, jalur, judul, ringkasan, tujuan pembelajaran (daftar), estimasi menit, prasyarat (relasi), urutan, `is_public`, label tahun (untuk TKA/UTBK).
- **FR-CMS-6** Soal memiliki tag topik (`tags`) yang dipakai untuk "perlu diperkuat" di laporan.
- **FR-CMS-7** Seluruh perubahan konten dicatat di `audit_log`.

### 5.10 Impor dan ekspor (FR-IMP)

- **FR-IMP-1** Impor dari: (a) teks berformat baku yang ditempel (hasil AI), (b) CSV/XLSX dengan sheet `units`, `activities`, `questions`. Format di bagian 9.2.
- **FR-IMP-2** Alur dua langkah: **validasi** (tanpa menulis) menampilkan hasil per baris/blok dengan bahasa awam, lalu **konfirmasi** menyimpan. Semua yang diimpor berstatus `draft`.
- **FR-IMP-3** Validasi minimal: kode unit dikenal atau dibuat, tipe soal valid, kunci cocok dengan opsi, pembahasan terisi, rumus dapat dirender, tidak ada HTML/skrip, panjang wajar.
- **FR-IMP-4** Ekspor: unit/aktivitas/soal ke XLSX/CSV dan rekap nilai siswa (guru) ke XLSX/CSV, dengan struktur yang sama dengan impor. Ekspor tidak memuat data siswa selain siswa milik guru.
- **FR-IMP-5** Setiap impor dicatat di `import_jobs`.
- AC 🧪: parser teks dan CSV memiliki tes dengan contoh benar dan salah; impor yang gagal tidak menulis sebagian data (transaksi).

### 5.11 Superadmin (FR-SADM)

- **FR-SADM-1** Membuat akun guru (undang lewat email atau ubah akun yang sudah mendaftar menjadi guru), membuat/mengganti kode guru, menonaktifkan guru, memindahkan siswa antar guru.
- **FR-SADM-2** Mengatur `app_settings` (ambang indikator, ukuran sesi, zona waktu, batas percobaan kode).
- **FR-SADM-3** Melihat kesehatan sistem: status heartbeat terakhir, jumlah pengguna, impor terakhir, galat terbaru (ringkas).
- **FR-SADM-4** Aksi superadmin yang menyentuh data siswa dicatat di `audit_log`.
- **FR-SADM-5** Menghapus atau menganonimisasi akun dan data pribadi siswa (`D-11`) berdasarkan permintaan yang diteruskan guru melalui dialog konfirmasi merusak di panel admin; wajib dicatat di `audit_log`.

---

## 6. Arsitektur

```
Browser (HP/tablet/laptop)
   │  HTTPS
   ▼
Vercel ── Next.js App Router
   ├─ Server Components  : baca data memakai sesi pengguna (RLS berlaku)
   ├─ Server Actions     : mutasi (redeem kode, mulai/jawab/selesai sesi, CRUD konten, rekomendasi)
   ├─ Route Handlers     : unduhan PDF, unggah/impor file, ekspor, /api/health
   └─ lib/server/*       : klien service-role (HANYA di server) untuk operasi yang butuh kunci
   ▼
Supabase
   ├─ Auth      : email+kata sandi, Google
   ├─ Postgres  : data + RLS + pg_cron (heartbeat)
   └─ Storage   : gambar/aset (lewat StorageProvider)
Cadangan: GitHub Actions terjadwal → dump terenkripsi → penyimpanan privat
```

Aturan arsitektur:

- **Batas klien/server tegas.** Modul di `lib/server/*` dan `lib/grading/*` diberi penanda `server-only` agar gagal dibangun bila diimpor komponen klien.
- **Runtime Vercel & portabilitas:** seluruh rute memakai runtime default **Node.js 24 LTS** pada Fluid Compute (jangan gunakan `export const runtime = 'edge'` yang sudah usang); perhatikan batas payload request/response 4,5 MB pada fungsi Vercel; header keamanan dipasang di `next.config.ts` agar portabel (`K-02`).
- **Dua klien Supabase:** (1) klien sesi pengguna (publishable/anon key + cookie SSR, RLS berlaku) untuk pembacaan; (2) klien service-role hanya di `lib/server/admin-client.ts` untuk operasi yang memang harus melewati RLS (grading, redeem kode, impor, laporan, hapus/anonimisasi siswa). Setiap fungsi yang memakai service-role **wajib memeriksa peran/kepemilikan sendiri** sebelum bertindak.
- **Validasi input** dengan skema (mis. zod) di setiap Server Action dan Route Handler. Jangan percaya `userId`/`role` dari klien; ambil dari sesi server.
- **Tidak ada penyimpanan sesi di `localStorage`.** Sesi lewat cookie Supabase SSR.
- **Konten tidak pernah dirender sebagai HTML mentah.** Blok konten dirender oleh komponen React; rumus oleh KaTeX.
- **StorageProvider:** antarmuka `put`, `getPublicUrl/getSignedUrl`, `remove`; implementasi awal Supabase Storage.
- **Mudah dipindah:** tidak memakai fitur eksklusif Vercel; tugas terjadwal berada di Supabase (`pg_cron`) atau GitHub Actions, sedangkan pengembangan dan tes otomatis RLS berjalan via Supabase CLI lokal di samping proyek cloud (`Dem Minerva`).

Alur "jawab soal" (contoh kontrak, tanpa kode):

1. Klien memanggil `answerQuestion(attemptId, questionId, response)`.
2. Server: ambil sesi → pastikan attempt milik pengguna dan `in_progress` → pastikan soal bagian dari attempt dan belum dijawab → ambil kunci dengan service-role → nilai di `lib/grading` → simpan `attempt_answers` → kembalikan `{ isCorrect, pointsAwarded, correct, explanation }` untuk soal itu saja.

---

## 7. Model data

Konvensi: `snake_case`, kunci utama `uuid` (default `gen_random_uuid()`), semua tabel punya `created_at timestamptz default now()` (dan `updated_at` bila dapat diubah), enum sebagai tipe enum Postgres atau `check` konstrain. **RLS diaktifkan di semua tabel di skema `public`.** Migrasi ditulis di `db/migrations` (SQL), dengan tes kebijakan di `db/tests`.

### 7.1 Pengguna dan akses

- `profiles`: `id` (= `auth.users.id`), `email`, `full_name`, `role` (`pending|student|teacher|superadmin`, default `pending`), `is_active` (default true).
- `teacher_settings`: `teacher_id` (pk, fk profiles), `invite_code` (unique, 8 karakter), `invite_enabled` (default true), `code_rotated_at`, `can_edit_content` (default `true` untuk guru pertama; `false` untuk guru baru berikutnya sesuai `D-06`).
- `teacher_students`: `id` (pk `uuid`), `student_id` (fk `profiles`), `teacher_id` (fk `profiles`), `status` (`active|removed`), `joined_at`, `removed_at`, `created_at`. Pasang **Partial Unique Index** `uq_teacher_students_active ON teacher_students (student_id) WHERE status = 'active'` sehingga setiap siswa hanya punya maksimal satu guru aktif, namun riwayat `removed` tetap utuh dan siswa bisa bergabung ke guru lain.
- `code_attempts`: `id`, `user_id`, `ip_hash`, `success` (bool), `created_at`. Indeks pada (`user_id`, `created_at`) dan (`ip_hash`, `created_at`).

### 7.2 Kurikulum dan konten

- `units`: `id`, `code` (unik, mis. `X-01`), `grade` (10|11|12), `track` (`REG|LANJUT|TKA|UTBK`, default `REG`), `title`, `summary`, `learning_objectives` (jsonb array teks), `est_minutes`, `sort_order`, `status` (`draft|verified|published`), `is_public` (default true), `year_label` (smallint, nullable), `legacy_ref` (text, nullable), `created_by`, `verified_by`, `verified_at`, `published_at`.
- `unit_prerequisites`: `unit_id`, `requires_unit_id` (pk gabungan). Hanya penanda lunak.
- `activities`: `id`, `unit_id`, `subunit_code` (nullable, mis. `X-01.01`), `kind` (`MAT|EX|VID|QUIZ|REF`), `level` (`FND|APP|ADV|MST`, wajib untuk QUIZ), `title`, `sort_order`, `est_minutes`, `content_json` (jsonb, untuk MAT/EX/REF), `content_schema_version` (int), `widget_key` (nullable), `video_url` (nullable), `status`, `verified_by`, `verified_at`, `legacy_ref`. Setiap unit memiliki tepat satu QUIZ per level (dibuat otomatis).
- `questions`: `id`, `unit_id`, `activity_id` (QUIZ), `level`, `type` (`mcq|mcq_complex|short_answer|essay`), `stem_json`, `max_points` (numeric, default 1), `partial_credit` (bool, default false), `shuffle_options` (bool, default true), `tags` (text[]), `status`, `sort_order`, `verified_by`, `verified_at`, `legacy_ref`.
- `question_options`: `id`, `question_id`, `sort_order`, `content_json`. **Tidak ada** penanda benar/salah atau label kesalahan di tabel ini.
- `question_keys` (**terkunci**): `question_id` (pk), `correct_option_ids` (uuid[] untuk mcq/mcq_complex), `answer_spec` (jsonb untuk short_answer: daftar `fields`, masing-masing `label`, `answer_type` (`number|text|expression`), `accepted` (array), `numeric_format`, `tolerance`), `option_meta` (jsonb: peta `option_id → { error_type, feedback }`), `explanation_json` (pembahasan), `hint_json` (opsional), `rubric_json` (untuk essay).
- `media_assets`: `id`, `provider`, `bucket`, `path`, `mime`, `size_bytes`, `alt_text`, `uploaded_by`.

Enum `error_type`: `concept`, `procedure`, `calculation`, `interpretation`, `strategy` (opsional di `option_meta`; pelabelan otomatis menyusul).

### 7.3 Aktivitas belajar

- `activity_progress`: `student_id`, `activity_id`, `status` (`completed`), `completed_at`; pk (`student_id`, `activity_id`).
- `attempts`: `id`, `student_id`, `activity_id`, `unit_id`, `level`, `status` (`in_progress|finished|abandoned`), `feedback_mode` (`immediate|deferred`, default `immediate`), `started_at`, `finished_at`, `score_points`, `max_points`, `score_pct`.
- `attempt_questions`: `attempt_id`, `question_id`, `position`, `option_order` (jsonb array id opsi); pk (`attempt_id`, `question_id`).
- `attempt_answers`: `id`, `attempt_id`, `question_id`, `response` (jsonb), `is_correct` (nullable), `points_awarded`, `error_type` (nullable), `answered_at`, `review_status` (`na|pending|reviewed`), `reviewer_id`, `review_score` (1..3), `review_comment`.
- `unit_level_progress`: `student_id`, `unit_id`, `level`, `best_score_pct`, `last_score_pct`, `attempts_count`, `status` (`not_started|in_progress|achieved`), `achieved_at`; pk gabungan.
- `level_unlocks`: `student_id`, `unit_id`, `level`, `unlocked_by`, `created_at`.
- `xp_events`: `id`, `student_id`, `kind`, `amount`, `ref_type`, `ref_id`, `created_at`, dengan kendala unik `UNIQUE (student_id, kind, ref_id)` agar pemberian poin idempoten.
- `study_days`: `student_id`, `day` (date), `activities_completed`; pk (`student_id`, `day`). Rangkaian dihitung dari tabel ini.

### 7.4 Bimbingan, laporan, operasional

- `recommendations`: `id`, `student_id`, `teacher_id`, `unit_id`, `level` (nullable), `note`, `done_at`.
- `teacher_notes`: `id`, `student_id`, `teacher_id`, `body`, `updated_at`. **Privat.**
- `report_comments`: `id`, `student_id`, `teacher_id`, `period_start`, `period_end`, `body`.
- `report_exports`: `id`, `student_id`, `teacher_id`, `period_start`, `period_end`, `generated_at`.
- `import_jobs`: `id`, `created_by`, `source` (`text|csv|xlsx`), `status`, `summary` (jsonb), `errors` (jsonb).
- `audit_log`: `id`, `actor_id`, `action`, `entity`, `entity_id`, `meta` (jsonb), `created_at`.
- `app_settings`: `key` (pk), `value` (jsonb). Kunci awal: `mastery_threshold` (70), `session_size` (8), `timezone` (`Asia/Makassar`), `code_attempt_limits`.
- `heartbeat`: `id` (pk, selalu 1), `beat_at`.

---

## 8. Keamanan dan kebijakan RLS

**Prinsip:** tolak secara default; berikan akses minimum; RLS diuji dengan dua akun siswa dan dua akun guru.

**Aturan penulisan kebijakan RLS Supabase (wajib):**

- Gunakan klausa `TO authenticated` atau `TO anon` dipasangkan dengan predikat kepemilikan `(select auth.uid()) = ...`; **jangan** memakai `auth.role()` yang sudah usang.
- **Jangan pernah** memakai `user_metadata` / `raw_user_meta_data` dalam keputusan otorisasi atau kebijakan RLS.
- Setiap kebijakan `UPDATE` wajib memiliki klausa `USING` **dan** `WITH CHECK`.
- Semua `VIEW` wajib menggunakan `WITH (security_invoker = true)`, dan fungsi `SECURITY DEFINER` tidak boleh terekspos bebas ke `PUBLIC` di skema `public`.

| Tabel                                                                                          | Tamu/anon                             | Siswa                                          | Guru                                            | Superadmin     |
| ---------------------------------------------------------------------------------------------- | ------------------------------------- | ---------------------------------------------- | ----------------------------------------------- | -------------- |
| `profiles`                                                                                     | —                                     | baca diri sendiri; ubah `full_name` saja       | baca siswa aktif miliknya                       | semua          |
| `teacher_settings`                                                                             | —                                     | —                                              | baca/ubah miliknya lewat server                 | semua          |
| `teacher_students`                                                                             | —                                     | baca baris sendiri                             | baca baris siswanya                             | semua          |
| `units`, `activities` (MAT/EX/REF/VID/QUIZ metadata)                                           | baca bila `published` dan `is_public` | baca bila `published`                          | baca semua; tulis bila `can_edit_content`       | semua          |
| `questions`, `question_options`                                                                | —                                     | **tidak ada akses langsung** (dilayani server) | baca/tulis bila `can_edit_content`              | semua          |
| `question_keys`                                                                                | —                                     | —                                              | baca/tulis bila `can_edit_content`              | semua          |
| `attempts`, `attempt_*`, `unit_level_progress`, `activity_progress`, `xp_events`, `study_days` | —                                     | baca milik sendiri; **tidak ada tulis**        | baca milik siswanya                             | semua          |
| `level_unlocks`                                                                                | —                                     | baca milik sendiri                             | tulis untuk siswanya                            | semua          |
| `recommendations`                                                                              | —                                     | baca milik sendiri                             | tulis untuk siswanya                            | semua          |
| `teacher_notes`                                                                                | —                                     | —                                              | CRUD milik sendiri                              | tidak lewat UI |
| `report_comments`, `report_exports`                                                            | —                                     | —                                              | milik sendiri                                   | semua          |
| `import_jobs`, `audit_log`, `app_settings`, `heartbeat`, `code_attempts`                       | —                                     | —                                              | `import_jobs` milik sendiri; sisanya via server | semua          |

Operasi **hanya di server (service-role)**: redeem kode, ganti kode, mulai/jawab/selesai sesi, penilaian esai, impor (commit), pembuatan PDF, perubahan peran, penghapusan/anonimisasi siswa (`FR-SADM-5`), pembaruan `unit_level_progress`/`xp_events`/`study_days`.

Checklist keamanan yang harus lolos:

- Tidak ada `SUPABASE_SERVICE_ROLE_KEY` di variabel `NEXT_PUBLIC_*`, bundle klien, repositori, atau log. Pindai bundle pada CI.
- Kolom `role` dan `is_active` tidak dapat diubah oleh pengguna biasa (RLS + trigger).
- Header keamanan: CSP ketat (script dari origin sendiri; izinkan font/gambar yang dipakai), `X-Content-Type-Options`, `Referrer-Policy`, dan **tanpa** izin embed (`frame-ancestors 'none'`).
- Parameter redirect (`next`) hanya path internal.
- Batas laju pada: redeem kode, jawab soal, impor, pembuatan PDF (tabel penghitung atau middleware).
- Unggahan gambar: batasi MIME (`png/jpg/webp/svg-yang-disanitasi`), ukuran maksimum 2 MB, nama file di-generate.
- Tidak ada `dangerouslySetInnerHTML` untuk konten pengguna; SVG yang diunggah disanitasi atau ditolak.
- Log tidak memuat kata sandi, token, jawaban siswa mentah, atau isi catatan pribadi.
- Privasi: data minimal (nama, email); halaman `/kebijakan-privasi` disusun developer dan disetujui guru sebelum siswa nyata memakai aplikasi; data anak di bawah 18 tahun diperlakukan hati-hati.

---

## 9. Format konten dan impor

### 9.1 Skema konten (`content_json`, `stem_json`, `explanation_json`)

Konten adalah **JSON berversi yang dimiliki aplikasi**, bukan format pustaka editor. Adaptor mengubah antara skema ini dan editor yang dipilih (spike S1).

Blok tingkat atas: `heading` (level 2–3), `paragraph`, `list` (ordered/bullet), `math_block` (LaTeX tampilan), `image` (`asset_id`, `alt`, `caption`), `callout` (jenis: `tip|important|warning`), `example` (judul, `steps[]` dengan alasan strategi), `table`, `widget` (`widget_key`, `params`), `divider`.
Inline: `text` (dengan tanda tebal/miring), `math` (LaTeX inline).

Aturan:

- Rumus disimpan sebagai LaTeX di node `math`/`math_block`, tetapi guru tidak pernah mengetiknya; editor visual dan impor yang menghasilkannya.
- `widget` hanya merujuk komponen yang terdaftar di kode (`components/widgets/registry`). Guru tidak dapat membuat widget baru.
- Tidak ada HTML mentah dan tidak ada gaya inline.
- Setiap skema memiliki `content_schema_version`; migrasi konten ditulis bila skema berubah.

### 9.2 Format impor

**(a) Teks baku "Nala-MD" (finalkan di milestone M3 dengan contoh keluaran AI nyata)**

Dirancang agar mudah dihasilkan Claude/Gemini dan mudah divalidasi. Matematika memakai `$...$` (inline) dan `$$...$$` (blok). Contoh:

```
# unit: X-03

## materi: Pola bilangan
Penjelasan dengan $a_n = a + (n-1)b$.

## soal | level: FND | tipe: pilihan_ganda | tag: barisan-aritmetika
Suku ke-5 dari 3, 7, 11, ... adalah ...
- [ ] 15
- [x] 19
- [ ] 23
> pembahasan: Beda $b=4$, maka $U_5 = 3 + 4\cdot 4 = 19$.

## soal | level: APP | tipe: isian | tag: sistem-persamaan
Tentukan $x$ dan $y$ dari ...
kotak: x | 2
kotak: y | 1/2 || 0,5
> pembahasan: ...
```

Aturan parser: blok dipisahkan baris `##`; `tipe` ∈ `pilihan_ganda | pilihan_ganda_kompleks | isian | uraian`; `[x]` menandai opsi benar (boleh lebih dari satu hanya untuk `pilihan_ganda_kompleks`); `kotak: label | jawaban || alternatif` mendefinisikan satu kotak isian berurutan; baris `> pembahasan:` wajib untuk soal non-uraian; `> rubrik:` untuk uraian. Parser mengembalikan galat dengan nomor blok dan kalimat yang mudah dipahami.

**(b) CSV/XLSX** dengan sheet `units`, `activities`, `questions`. `questions`: satu baris per soal; kolom `unit_code`, `level`, `type`, `stem`, `opt_a`…`opt_f`, `correct` (huruf, mis. `B` atau `A,C`), `fields` (untuk isian: `label=jawaban||alternatif;…`), `explanation`, `tags`. Teks matematika memakai `$...$`.

**(c) JSON** sesuai skema 9.1 untuk keperluan migrasi dan pengujian.

Pada semua jalur: hasil impor berstatus `draft`; kode unit yang tidak ada dibuat sebagai `draft`.

---

## 10. Penilaian (ringkasan algoritma)

1. Ambil `question_keys` untuk soal; muat `attempt_questions` untuk memetakan urutan opsi yang diacak ke `option_id` asli.
2. `mcq`: benar bila himpunan opsi terpilih sama dengan `correct_option_ids` (satu elemen).
3. `mcq_complex`: bandingkan himpunan; skor semua-atau-tidak, atau proporsional bila `partial_credit`.
4. `short_answer`: untuk setiap kotak (berurutan), normalisasi respons (FR-GRD-5) dan cocokkan dengan `accepted`; skor = `max_points` bila semua kotak benar (atau proporsional bila `partial_credit`).
5. `essay`: simpan, `review_status = 'pending'`, tanpa skor otomatis.
6. Kembalikan hasil per soal; jangan kembalikan kunci soal lain.

Modul `lib/grading` adalah fungsi murni (tanpa akses database) agar mudah diuji. Setiap perubahan aturan normalisasi wajib disertai kasus uji baru.

---

## 11. Spesifikasi laporan PDF

Layout rinci ada di `Design.md` bagian 11. Persyaratan teknis: dibuat di server pada runtime Node.js 24 LTS (Fluid Compute) dalam satu permintaan (target selesai jauh di bawah batas timeout default 300 detik), font yang disematkan harus mendukung aksara Latin Indonesia, tidak memerlukan peramban tanpa kepala (hindari Chromium di fungsi serverless; gunakan pustaka JS/Node murni — keputusan akhir di spike S2), ukuran berkas wajar (< 500 KB).

---

## 12. Struktur repo, rute, dan lingkungan

```
/                       AGENTS.md  CLAUDE.md  PRD.md  Design.md  Spec.md
/.agents/rules/         nalamatika.md (aturan permanen Antigravity)
/app                    rute (App Router)
/components             UI, widgets/, math/, editor/
/lib                    supabase/ (klien sesi), server/ (service-role), grading/, content/ (skema, renderer, import parser), config/
/db                     migrations/  tests/  seed/  README.md
/docs                   decisions/  ai-kit/  milestones.md
/scripts                legacy-migration/, backup/
/legacy                 berkas asli Apps Script (hanya baca, wajib di .gitignore — tidak di-push ke GitHub)
/e2e                    tes Playwright
```

Rute (bahasa Indonesia untuk jalur yang tampak oleh pengguna):

- Publik: `/`, `/unit` (katalog), `/unit/[code]` (materi), `/kebijakan-privasi`
- Auth: `/masuk`, `/daftar`, `/gabung` (masukkan kode guru)
- Siswa: `/belajar` (peta), `/belajar/[code]`, `/belajar/[code]/[activityId]` (sesi), `/kemajuan`, `/profil`
- Guru: `/guru`, `/guru/siswa`, `/guru/siswa/[id]`, `/guru/konten`, `/guru/konten/unit/[id]`, `/guru/impor`, `/guru/pengaturan` (kode guru)
- Superadmin: `/admin/guru`, `/admin/sistem`
- Teknis: `/api/health` (baca ringan dari database), `/api/laporan/[studentId]` (PDF), `/api/ekspor/*`, `/api/impor`

Variabel lingkungan: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (atau kunci publishable pada dashboard **[VERIFIKASI]**), `SUPABASE_SERVICE_ROLE_KEY` (hanya server), `NEXT_PUBLIC_SITE_URL`, `IP_HASH_SECRET` (hanya server untuk `code_attempts`), `BACKUP_*` (hanya CI). Sediakan `.env.example` tanpa nilai rahasia. Untuk menghemat kuota paket gratis (`Dem Minerva`) dan menghindari kerja ganda, Nalamatika memakai **1 proyek Supabase Cloud aktif (`nalamatika-prod`)** untuk `.env.local`, Vercel Preview, dan Vercel Production, sedangkan pengujian migrasi & RLS terisolasi berjalan otomatis di **GitHub Actions CI (`ubuntu-latest`)**.

---

## 13. Non-fungsional

- **Performa:** rilis pertama halaman publik dan peta harus terasa cepat di HP kelas menengah dengan jaringan seluler; gunakan Server Components, muat font lewat `next/font`, muat KaTeX dan editor rumus visual guru secara malas hanya di halaman yang membutuhkan. Target awal (diukur di spike dan M9): LCP < 2,5 s pada profil HP menengah, JS awal halaman publik < ~150 KB gzip.
- **Aksesibilitas:** target WCAG 2.2 AA; lihat `Design.md` bagian 12.
- **Peramban:** dua versi terbaru Chrome, Safari iOS/iPadOS, Samsung Internet, Firefox, Edge.
- **Bahasa:** semua teks UI di satu tempat (`lib/config/copy.ts`) agar mudah disunting.
- **Observabilitas:** galat server dicatat ringkas; opsi layanan pelacak galat tingkat gratis; `/api/health` dipantau pemantau ketersediaan eksternal.
- **Keandalan data:** lihat bagian 14.

---

## 14. Operasional

- **CI (GitHub Actions):** lint, typecheck, tes unit (Vitest), tes RLS (otomatis di Postgres lokal terisolasi pada `ubuntu-latest`, serta dijaga agar tidak menjalankan operasi destruktif ke DB produksi; Docker Desktop lokal tidak wajib), pemindaian rahasia di bundle, build. Tes e2e (Playwright) untuk alur kritis pada cabang utama.
- **Migrasi:** hanya lewat berkas di `db/migrations`; jangan mengubah skema manual di dashboard produksi.
- **Keep-alive:** cukup satu pemantau HTTP eksternal gratis (mis. UptimeRobot / Better Stack) yang memanggil `/api/health` (melakukan `SELECT` ringan ke tabel `heartbeat`) setiap beberapa hari agar Supabase paket gratis tidak terkena _auto-pause_ 7 hari (dipasang di M9); `pg_cron` tidak wajib diaktifkan agar operasional tetap sederhana.
- **Cadangan:** paket gratis Supabase tidak memiliki cadangan otomatis. Workflow terjadwal mingguan membuat dump database, mengenkripsinya, dan menyimpannya di tempat privat (mis. bucket privat) dengan retensi 8 minggu. **Latihan pemulihan** wajib dilakukan sebelum rilis dan setelah perubahan besar. Perhatikan bahwa workflow terjadwal GitHub Actions dinonaktifkan otomatis jika repo tidak memiliki commit selama 60 hari (tambahkan pengingat atau pemicu manual berkala).
- **Rilis:** `main` → produksi lewat Vercel; migrasi produksi dijalankan terpisah dan dicatat.
- **Ekspor data guru:** guru dapat meminta/mengunduh salinan data siswanya (XLSX/CSV) kapan saja (bagian dari FR-IMP-4).

---

## 15. Rencana kerja bertahap untuk Antigravity

Kerjakan berurutan; satu milestone = satu atau beberapa PR kecil. **Jangan melompat ke milestone berikutnya sebelum Definition of Done (DoD) terpenuhi.** Mulai setiap milestone dengan membaca bagian PRD/Spec/Design yang relevan dan menuliskan rencana singkat.

**Human Verification Gate (wajib tiap akhir milestone):** setelah seluruh tes otomatis dan DoD teknis lulus, agen wajib menyajikan **Checklist Verifikasi Manual** bagi developer (langkah uji/konfirmasi manusia di perangkat/dashboard nyata) dan memperbarui status progres di `docs/milestones.md` sebelum lanjut ke milestone berikutnya.

**M0 — Fondasi dan spike**

- Setup otomatis CLI lokal (`pnpm` via `corepack`, `gh` via `winget`, serta `supabase` dan `vercel` CLI di proyek), inisialisasi repo GitHub **public** (`K-14` Opsi B; pastikan `legacy/`, `.env*`, dan dump masuk `.gitignore` sebelum commit pertama), lalu hubungkan ke Vercel (`Git-push deploy` otomatis). Siapkan Next.js (Node.js 24 LTS, TypeScript strict), Tailwind, lint/format, Vitest, Playwright, CI, `.env.example`, dan pengisian perintah nyata di `.agents/rules/nalamatika.md` / `AGENTS.md`.
- Konsolidasi ke **1 proyek Supabase Cloud aktif (`nalamatika-prod` di `Dem Minerva`)**, matikan sementara _Confirm email_ selama pengembangan (tanpa setup Custom SMTP dan tanpa Docker Desktop lokal wajib), serta siapkan Google OAuth (1 callback URL) untuk kemudahan login.
- Pastikan folder `/legacy` (sudah lengkap terverifikasi: `ImportX.js` 221 soal & 27 materi, `EkspoLog.html`, `Kode.js`, `Index.html`) masuk `.gitignore` dan dikecualikan dari kompilasi/lint Next.js.
- Spike S1–S5 (bagian 16) dengan catatan keputusan di `docs/decisions/`.
- DoD: CI hijau; keputusan spike tertulis; aplikasi kosong terdeploy di Vercel dari GitHub; `docs/milestones.md` dibuat & Checklist Verifikasi Manual diselesaikan.

**M1 — Database dan autentikasi**

- Migrasi seluruh tabel (termasuk `teacher_students` dengan `uq_teacher_students_active` dan `xp_events` unik idempoten), enum, trigger profil, RLS (`TO authenticated` + `(select auth.uid())`), seed pengaturan (`app_settings`), seed awal 28 unit Reguler (`X-01` s.d. `XII-10`) berstatus `draft` beserta `unit_prerequisites` lunak sesuai `Spec.md` 5.3, dan dokumentasi bootstrap superadmin.
- Tes RLS otomatis terisolasi untuk tabel sensitif di CI GitHub Actions (tanpa merusak database produksi).
- DoD: dua akun siswa tidak dapat membaca data satu sama lain; anon tidak dapat membaca soal/kunci; kolom `role` tidak dapat diubah klien.

**M2 — Kode guru dan hubungan guru–siswa**

- FR-AUTH (integrasi penuh login email+sandi & Google OAuth yang telah siap sejak M0), FR-INV, layar `/gabung`, `/guru/pengaturan`, `/admin/guru` (termasuk `FR-SADM-5` hapus/anonimisasi akun siswa).
- DoD: seluruh AC FR-INV lolos; batas percobaan gagal per akun dan per IP teruji; siswa yang dikeluarkan tetap tercatat pada riwayat guru namun bisa bergabung ke guru lain.

**M3 — Inti konten, format Nala-MD, dan halaman publik**

- Skema konten, renderer (KaTeX dengan dukungan `{}^{b}\log(x)`), CRUD unit/aktivitas, status draft/verified/published (wajib ≥ 1 soal otomatis untuk kuis), pratinjau, katalog dan materi publik.
- Finalisasi spesifikasi format teks _Nala-MD_ memakai contoh keluaran AI nyata dan susun "kit petunjuk AI" di `docs/ai-kit/` agar guru bisa mulai menyusun draf konten lebih awal.
- DoD: unit contoh dari `legacy` tampil benar di HP dan tablet; tamu tidak menerima data soal; kit _Nala-MD_ tersedia di `docs/ai-kit/`.

**M4 — Mesin soal dan penilaian**

- `lib/grading` + tes (≥ 40 kasus), alur sesi (mulai, lanjutkan sesi `in_progress`, jawab satu per satu, selesai), UI sesi interaktif dengan input kotak terpisah, **keypad rumus visual kanonik ringan kustom (`< 5 KB`)**, dan _micro-interactions_ umpan balik.
- DoD: semua AC FR-GRD; kunci tidak ada di payload sebelum jawaban; tes e2e satu sesi penuh.

**M5 — Indikator, progres, poin**

- Empat indikator (`Foundation · Dasar` s.d. `Mastery · Penguasaan`), aturan buka level, XP idempoten, hari belajar (`Asia/Makassar`), **peta belajar kurva interaktif** + animasi perayaan indikator Tercapai, halaman kemajuan.
- DoD: AC FR-MST; peta menampilkan tanda prasyarat dan rekomendasi.

**M6 — Area guru**

- Daftar/detail siswa, rekomendasi, catatan pribadi, buka level, penilaian esai, laporan PDF.
- DoD: AC FR-TCH dan FR-RPT; guru lain tidak dapat mengakses siswa atau PDF.

**M7 — Penyusunan dan impor konten**

- Editor blok visual (**TipTap**) dengan papan ketik rumus visual guru (**MathLive**, lazy-loaded khusus di `/guru/konten/*`), impor teks _Nala-MD_/CSV/XLSX dengan validasi dua langkah, ekspor.
- DoD: guru dapat membuat, memeriksa, dan menerbitkan satu unit lengkap hanya dari HP.

**M8 — Migrasi konten lama**

- Skrip di `scripts/legacy-migration`: dekode blob `ImportX.js`, ubah ke skema konten, terapkan aturan pembersihan (Spec.md bagian 11), petakan ke kode unit baru, impor sebagai `draft` dengan `legacy_ref`.
- Konversi `EkspoLog.html` menjadi aktivitas dan widget interaktif.
- DoD: 221 soal dan 27 materi ada di database sebagai `draft`; laporan migrasi mencantumkan yang diubah dan yang butuh tinjauan manual.

**M9 — Pengerasan dan peluncuran**

- Audit aksesibilitas, performa, checklist keamanan (bagian 8), halaman `/kebijakan-privasi` (ditinjau guru), verifikasi final/publikasi Google OAuth Production (bila masih Testing), evaluasi Custom SMTP (bila diperlukan untuk pendaftaran email+password publik), pasang pemantau eksternal `/api/health`, latihan pemulihan cadangan, uji coba dengan guru dan beberapa siswa.
- DoD: semua gerbang di bagian 15.1 lolos.

### 15.1 Gerbang rilis (harus lolos sebelum siswa nyata memakai)

1. Dua siswa berbeda tidak dapat membaca data satu sama lain (tes otomatis).
2. Kunci jawaban tidak dapat diambil lewat browser dengan cara apa pun (tes otomatis dan pemeriksaan manual).
3. Guru dapat membuat, memeriksa, dan menerbitkan satu unit lengkap hanya dari HP.
4. Kode guru salah, ditutup, atau sudah diganti ditolak dengan pesan jelas; percobaan dibatasi.
5. Soal isian jamak dan PG kompleks dinilai benar pada seluruh kasus uji.
6. Empat indikator berfungsi pada setidaknya satu unit lengkap, termasuk esai Mastery.
7. Laporan PDF dapat dibuat dan tidak memuat kunci atau catatan pribadi.
8. Cadangan berhasil dipulihkan pada latihan.
9. Kebijakan privasi tampil dan disetujui guru.

---

## 16. Spike dan risiko teknis

**Spike (selesaikan di M0, tulis keputusan):**

- **S1 Keypad rumus visual siswa vs editor rumus & blok guru:** pisahkan evaluasi antara (a) komponen keypad kanonik visual ringan kustom (`< 5 KB`) untuk siswa (`S3`) beserta konversi `log_b(x)` → `{}^{b}\log(x)` di KaTeX, dan (b) editor blok (TipTap) + editor rumus visual (MathLive) khusus guru di `/guru/konten/*` (lazy-loaded) pada HP/tablet iOS/Android. Output: pilihan + adaptor ke skema 9.1.
- **S2 Pustaka PDF:** bandingkan opsi murni JS/Node pada runtime Node.js 24 LTS (mis. `@react-pdf/renderer`, `pdf-lib`); uji font Latin Indonesia tersemat, jeda baris, ukuran (< 500 KB), dan waktu generasi.
- **S3 Konsolidasi 1 proyek Supabase & alur tes RLS:** gunakan 1 proyek cloud `nalamatika-prod` di `Dem Minerva` agar hemat kuota & setup 1×, jalankan tes RLS terisolasi di CI GitHub Actions (tanpa Docker Desktop wajib di Windows), serta pakai keep-alive HTTP eksternal `/api/health` di M9 (tanpa wajib `pg_cron`).
- **S4 Storage vs R2:** konfirmasi bahwa Supabase Storage cukup untuk rilis 1; rancang `StorageProvider`.
- **S5 Google OAuth (1 proyek) & bebas SMTP di dev:** konfigurasi 1 callback URI Google OAuth pada `nalamatika-prod` (cakupan dasar email/profil), matikan _Confirm email_ di `nalamatika-prod` selama `M0`–`M8`, dan evaluasi Custom SMTP baru di `M9` **[VERIFIKASI]**.

**Risiko:**

| Risiko                                          | Mitigasi                                                          |
| ----------------------------------------------- | ----------------------------------------------------------------- |
| Syarat Vercel gratis untuk penggunaan komersial | Kode portabel; siapkan rencana pindah hosting                     |
| Proyek Supabase gratis dijeda / data hilang     | Heartbeat, health check, cadangan mingguan, latihan pemulihan     |
| Editor rumus tidak nyaman di HP                 | Spike S1 lebih awal; cadangan: papan ketik rumus kustom sederhana |
| Konten Mastery (esai) belum ada sama sekali     | Prioritaskan satu unit contoh lengkap sebelum produksi massal     |
| AI menghasilkan kesalahan matematika            | Status `draft` wajib, pemeriksaan guru, jejak audit               |
| Lingkup meluas                                  | Daftar tunggu; bagian 4 dijaga                                    |

---

## 17. Catatan dari audit aplikasi lama (jangan diulang)

Aplikasi Apps Script lama (`/legacy`) tidak aman dan tidak boleh dijadikan acuan arsitektur:

- Semua fungsi server dapat dipanggil dari browser, termasuk pembacaan seluruh sheet (kunci jawaban dan hash kata sandi).
- Identitas hanya `userId` dari klien; tidak ada token sesi; admin pertama ditentukan siapa yang mendaftar duluan.
- Kata sandi memakai SHA-256 dengan satu salt statis.
- Soal isian jamak dinilai salah (koma dibaca sebagai alternatif); PG kompleks disamarkan sebagai isian dan peka urutan.
- Konten dirender sebagai HTML mentah.
- Distribusi kunci pilihan ganda tidak seimbang (B 61 dari 156, D 7).

Data konten lama dipakai ulang lewat migrasi (M8), bukan kodenya.
