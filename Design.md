# Design.md — Nalamatika

Spesifikasi UI/UX untuk dibangun di Google Antigravity. Perilaku dan data ada di `PRD.md`; istilah dan standar konten ada di `Spec.md`. Token di bagian 2 adalah **sumber kebenaran**: implementasikan sebagai CSS variables dan tema Tailwind, jangan menulis warna atau ukuran lepas di komponen.

---

## 1. Arah desain

**Pengguna dan tugas utama.**

- Siswa SMA (±15–18 tahun) yang belajar mandiri di HP atau tablet. Tugas UI: membuat belajar terasa bertahap, jelas, dan tidak menghukum.
- Guru (dewasa, bekerja dari HP/tablet). Tugas UI: memantau siswa, menyusun dan memeriksa konten, dan mengunduh laporan dengan sedikit ketukan.

**Konsep visual: kertas berpetak dan kurva belajar.** Matematika punya bahasa visualnya sendiri: kertas milimeter, sumbu, titik, dan kurva. Nalamatika memakainya sebagai satu gagasan yang konsisten:

- Latar halaman beranda dan peta memakai **kisi sangat samar** seperti kertas berpetak. Halaman baca materi dan sesi soal memakai latar polos agar teks dan rumus jelas.
- **Satu elemen yang diingat: peta belajar digambar sebagai kurva fungsi interaktif** yang melewati titik-titik langkah. Empat indikator penguasaan sebuah unit adalah empat titik pada kurva itu.
- Selain itu semua tenang dan disiplin: sedikit dekorasi, tipografi yang terbaca, ruang yang lega.

**Referensi interaksi: Duolingo.** Yang diadopsi adalah _pola_: jalur langkah, sesi pendek, tombol Cek lalu Lanjut, umpan balik langsung, poin dan hari belajar. Yang **tidak** ditiru: karakter/maskot, palet hijau neon, bentuk tombol khasnya, ikon, suara, sistem nyawa (hearts), dan papan peringkat. Nalamatika harus tidak tertukar dengan aplikasi lain.

**Prinsip:**

1. **Satu tindakan utama per layar.** Tombol utama selalu jelas dan berada di jangkauan ibu jari.
2. **Umpan balik langsung dan berguna.** Menjelaskan letak kesalahan, bukan hanya benar/salah.
3. **Tidak menghukum.** Mengulang itu normal. Tidak ada nyawa, tidak ada pesan rasa bersalah.
4. **Rumus selalu terbaca.** Notasi baku, ukuran cukup, tidak terpotong.
5. **Guru bekerja cepat.** Aksi utama terlihat tanpa menu bersarang; simpan otomatis.
6. **Warna bukan satu-satunya penanda.** Setiap status punya bentuk/ikon dan teks.
7. **Design System sederhana, UI/UX kaya & interaktif.** Fondasi token dan komponen dasar dijaga ramping, konsisten, dan mudah diakses (tanpa overengineering lapisan desain), sementara antarmuka tetap kaya, responsif, dan hidup lewat _micro-interactions_ yang terukur (`prefers-reduced-motion` tetap dihormati).

---

## 2. Token desain

### 2.1 Warna

Rasio kontras sudah dihitung (WCAG). Pasangan di bawah ini boleh dipakai persis seperti ditulis.

| Token                  | Terang                | Gelap                 | Pemakaian                                                  |
| ---------------------- | --------------------- | --------------------- | ---------------------------------------------------------- |
| `--paper`              | `#F4F6F1`             | `#121C17`             | latar halaman                                              |
| `--surface`            | `#FFFFFF`             | `#1B2A22`             | kartu, sheet, input                                        |
| `--ink`                | `#1B2620`             | `#EAF3EE`             | teks utama (14,4:1 di paper terang; 15,4:1 di paper gelap) |
| `--ink-muted`          | `#55635A`             | `#A9B9AF`             | teks pendukung (5,8:1 / 8,5:1)                             |
| `--line`               | `#DCE3DC`             | `#2C4337`             | garis dekoratif, pemisah                                   |
| `--line-strong`        | `#76847B`             | `#7C9788`             | **batas kontrol** (input, tombol outline), ≥ 3:1           |
| `--forest`             | `#2F6F57`             | `#4FB98A`             | tombol utama, tab aktif, progres, tautan                   |
| `--on-forest`          | `#FFFFFF`             | `#121C17`             | teks di atas forest (5,95:1 / 7,2:1)                       |
| `--forest-soft`        | `#E3EEE7`             | `#1F3A2D`             | latar lembut, kotak konsep                                 |
| `--berry`              | `#B23F6C`             | `#FF8AB8`             | aksen: poin belajar, rekomendasi guru                      |
| `--on-berry`           | `#FFFFFF`             | `#121C17`             | teks di atas berry (5,5:1 / 8,0:1)                         |
| `--berry-soft`         | `#F8E3EC`             | `#3A2230`             | latar banner rekomendasi                                   |
| `--mustard`            | `#E8B83A`             | `#E8B83A`             | hari belajar, sorotan; **hanya sebagai isian**             |
| `--mustard-soft`       | `#F7EDCF`             | `#3A3512`             | catatan penting                                            |
| `--ok` / `--ok-soft`   | `#1F6B43` / `#E3F3EA` | `#6FD6A0` / `#1E3A2C` | benar (5,6:1 / 7,0:1)                                      |
| `--bad` / `--bad-soft` | `#A8231B` / `#FBE5E3` | `#FF9A92` / `#3A2020` | belum tepat (6,0:1 / 7,3:1)                                |

Aturan:

- Teks isi hanya `--ink` atau `--ink-muted`. **`--mustard` jangan dipakai sebagai teks, garis, atau ikon tunggal di mode terang** (hanya 1,7:1 terhadap paper); selalu sebagai isian dengan teks `--ink` di atasnya (8,4:1).
- Kisi latar: garis `--forest` dengan opasitas 6–8%, jarak 24px, hanya di beranda, peta, dan hasil sesi.
- Mode terang/gelap mengikuti sistem, dengan pilihan manual (terang/gelap/ikut sistem) di Profil. Simpan pilihan di cookie atau profil, bukan hanya di memori.

### 2.2 Tipografi

- **Judul:** _Bricolage Grotesque_ (variabel; bobot 600–800), dimuat lewat `next/font/google` (subset Latin).
- **Teks dan UI:** _Atkinson Hyperlegible Next_ (di-_self-host_ lewat `next/font/local` dalam format `.woff2` subset Latin; fallback _Atkinson Hyperlegible_, lalu `system-ui`). Dipilih karena dirancang untuk keterbacaan tinggi dan membedakan karakter mirip (1, l, I, 0, O), penting untuk angka dan variabel.
- **Rumus:** font bawaan KaTeX (self-host).
- Angka skor, poin, dan tanggal memakai `font-variant-numeric: tabular-nums`.
- Sentence case di seluruh UI. Jangan memakai huruf kapital semua untuk label, dan jangan menambah label kecil di atas judul tanpa fungsi.

| Peran          | Ukuran (HP / tablet+) | Tinggi baris | Bobot                                      |
| -------------- | --------------------- | ------------ | ------------------------------------------ |
| Display (hero) | 32 / 44               | 1,1          | 800                                        |
| H1             | 28 / 34               | 1,15         | 700                                        |
| H2             | 22 / 26               | 1,2          | 700                                        |
| H3             | 18 / 20               | 1,25         | 600                                        |
| Isi materi     | 17 / 18               | 1,6          | 400                                        |
| Isi UI         | 16                    | 1,5          | 400                                        |
| Kecil          | 14                    | 1,45         | 400                                        |
| Keterangan     | 13                    | 1,4          | 400 (jarang, hanya bila kontras terpenuhi) |

Panjang baris materi maksimum ±64 karakter. Input minimal 16px (mencegah zoom otomatis di iOS).

### 2.3 Spasi, radius, elevasi, gerak, ikon

- **Spasi:** basis 4px; skala 4, 8, 12, 16, 20, 24, 32, 40, 56, 72. Margin halaman 16 (HP), 24 (tablet). Lebar konten baca maks 720; dasbor maks 1080.
- **Radius (bervariasi menurut hierarki):** kontrol 12, kartu 16, sheet atas 24, chip penuh (pill), simpul peta bulat.
- **Elevasi:** datar secara default dengan batas `--line`. Satu bayangan khusus untuk elemen melayang (sheet, dialog, keypad): `0 8px 24px rgba(0,0,0,.12)`. Tombol utama punya **tepi bawah 2px lebih gelap** untuk kesan dapat ditekan; saat ditekan bergeser 1px.
- **Gerak & _micro-interactions_:** durasi 120 / 200 / 320 ms, easing standar. Fokus pada _micro-interactions_ yang responsif terhadap aksi pengguna (tekanan tombol 1px, seleksi opsi, transisi progres, sheet umpan balik, keypad, dan perubahan status indikator), ditambah **satu momen terorkestrasi** (bagian 9). `prefers-reduced-motion`: ganti dengan fade singkat atau tanpa gerak. Tidak ada animasi masuk berulang yang mengganggu atau hover berlebihan.
- **Ikon:** set garis konsisten (mis. Lucide), tebal 1,75, ukuran 20/24. Ikon selalu disertai label teks, kecuali ikon yang universal (tutup, kembali). Empat ikon level dibuat khusus (bagian 3).
- **Breakpoint:** 360 (minimum yang didukung), 768 (tablet potret), 1024 (tablet lanskap/laptop), 1280.
- **Target sentuh:** minimal 44×44; tombol utama 48 tinggi; jarak antar target ≥ 8.

---

## 3. Indikator penguasaan (komponen khas)

Empat level per unit ditampilkan sebagai **empat titik pada kurva**, dengan bentuk berbeda agar tidak bergantung pada warna (`D-07`: label utama istilah Inggris disertai sub-label Indonesia):

| Level | Label                   | Bentuk              |
| ----- | ----------------------- | ------------------- |
| FND   | Foundation (Dasar)      | lingkaran           |
| APP   | Application (Penerapan) | belah ketupat       |
| ADV   | Advanced (Lanjutan)     | segitiga            |
| MST   | Mastery (Penguasaan)    | bintang empat sudut |

Status (selalu disertai teks aksesibel, mis. "Foundation: tercapai"):

- **Belum dimulai:** garis tepi saja.
- **Sedang dikerjakan:** setengah terisi (`--forest`).
- **Tercapai:** terisi penuh `--forest` dengan tanda centang kecil.
- **Terkunci:** garis tepi putus-putus dengan ikon gembok kecil; sentuhan menampilkan alasan ("Selesaikan Foundation dulu" atau "Dibuka oleh guru").

Varian: **mini** (kartu unit, daftar siswa guru, PDF), **penuh** (detail unit, Kemajuan) dengan label utama Inggris dan sub-label Indonesia di bawah titik (Dasar, Penerapan, Lanjutan, Penguasaan) sebagai keterangan.

---

## 4. Notasi matematika di UI

- Render dengan KaTeX. Ukuran rumus 1,05–1,1× teks sekitar.
- **Notasi baku:** pecahan bertumpuk (bukan garis miring), akar dengan garis atas, logaritma dengan basis sebagai superskrip di depan (`{}^{b}\log(x)`, berasal dari kanonik `log_b(x)`).
- Rumus tampilan (blok) dipusatkan; rumus yang terlalu lebar **bergulir horizontal di wadahnya sendiri** dengan bayangan pudar di tepi, tidak pernah membuat halaman bergulir menyamping.
- Hindari pemotongan baris di dalam rumus. Di jawaban siswa, ukuran minimum 16px.
- Aksesibilitas: keluaran MathML KaTeX tersedia untuk pembaca layar; blok rumus penting boleh memiliki teks alternatif dari konten.

### 4.1 Keypad rumus visual (input jawaban siswa `S3`)

- Diimplementasikan sebagai **komponen keypad kanonik ringan kustom (`< 5 KB`)** khusus halaman sesi siswa, terpisah dari pustaka editor blok/rumus visual guru di `G6`/`G7`.
- Muncul sebagai **sheet bawah** interaktif (±40% tinggi layar di HP) saat kotak jawaban numerik/ekspresi difokuskan; keyboard bawaan ditekan dengan `inputmode="none"`, dengan tombol **"Papan ketik"** untuk beralih bebas ke keyboard sistem.
- Kisi 5 kolom, tombol sentuh 48px dengan umpan balik tekan halus: angka 0–9, `,` (desimal), `−`, `+`, `×`, `÷`, `( )`, **pecahan** (menyisipkan templat pecahan bertumpuk), **akar**, **pangkat**, `π`, `log`, panah kiri/kanan antar-slot, hapus, dan **Cek**.
- Hanya tombol yang relevan dengan tipe kotak yang tampil (kotak `number`: angka, minus, koma, pecahan; kotak `expression`: semua).
- Keluaran tersimpan dalam **bentuk kanonik** (`a/b`, `sqrt(x)`, `x^n`, `pi`, `log_b(x)`) yang sama dengan yang dibaca penilai (`PRD.md` FR-GRD-6); tampilan di kotak adalah rumus terformat KaTeX (termasuk `log_b(x)` → `{}^{b}\log(x)`).

---

## 5. Katalog komponen

Setiap komponen memiliki status: normal, fokus, ditekan, nonaktif (dengan alasan tertulis bila relevan), memuat, dan galat.

**Tombol.** Utama (isi `--forest`, teks `--on-forest`, tinggi 48, tepi bawah 2px), sekunder (garis `--line-strong`, teks `--ink`), tersier (teks tautan), bahaya (isi `--bad`, hanya di dialog konfirmasi). Status memuat menampilkan indikator dan menjaga lebar tombol. Tombol nonaktif menampilkan alasan di dekatnya, bukan hanya warna pudar.

**Kolom isian.** Label selalu terlihat di atas kolom (bukan hanya placeholder), bantuan di bawah, galat menggantikan bantuan dengan ikon + teks. Atribut `autocomplete` benar.

**Kontrol segmen.** Untuk pilihan kelas (X / XI / XII) dan periode laporan.

**Kartu unit.** Kode (X-01), judul, ringkasan dua baris, estimasi menit, indikator mini, penanda "Terbuka" untuk publik, dan penanda "Disarankan guru" (`--berry-soft`) bila ada rekomendasi.

**Simpul peta.** Titik besar pada kurva interaktif dengan ikon jenis aktivitas (materi, contoh, video, soal, refleksi). Status: terkunci, tersedia, selesai, direkomendasikan.

**Opsi jawaban (pilihan ganda).** Baris selebar penuh, tinggi ≥ 56, huruf pilihan di kiri. Terpilih: batas `--forest` 2px + latar `--forest-soft`. Setelah dicek: benar (`--ok`) dan salah (`--bad`) ditandai dengan **ikon dan teks** ("Jawabanmu", "Jawaban benar"), tidak hanya warna.

**Opsi centang (PG kompleks).** Seperti opsi jawaban dengan kotak centang di kiri; petunjuk "Pilih semua yang benar" di atas.

**Isian multi-kotak.** Tiap kotak berlabel (mis. `x =`, `y =`); fokus berpindah berurutan; Enter di kotak terakhir = Cek. Tidak ada kolom tunggal yang dipisah koma.

**Bilah umpan balik.** Sheet bawah setelah Cek: judul (**Benar**, **Belum tepat**, **Sebagian benar**), jawaban benar, penjelasan ringkas, tautan "Lihat langkah" yang membuka pembahasan lengkap, dan tombol **Lanjut**. Fokus pindah ke judul dan pembaca layar mengumumkannya (live region).

**Header sesi.** Tombol tutup, bilah progres, penghitung "3 dari 8". Menutup meminta konfirmasi: "Keluar dari sesi? Jawaban yang sudah kamu cek tetap tersimpan."

**Lencana poin (berry) dan hari belajar (mustard).** Poin tampil sebagai pil dengan angka tabular; hari belajar sebagai strip tujuh titik minggu ini ditambah teks "Rangkaian 4 hari". Tanpa ikon api.

**Status konten (guru).** Chip dengan ikon dan teks: Konsep (garis), Sudah diperiksa (centang), Terbit (dunia/siaran). Tidak hanya warna.

**Kartu kode guru.** Kode 8 karakter dikelompokkan 4-4, font tabular besar; tombol Salin, Bagikan, Tutup/Buka kode, Ganti kode (dengan konfirmasi).

**Daftar data (guru).** Tabel di layar lebar; **berubah menjadi daftar kartu** di HP (tidak ada tabel yang menggulir menyamping untuk data utama).

**Dialog dan sheet.** Aksi merusak memakai dialog konfirmasi dengan tombol berlabel aksi ("Ganti kode", "Keluarkan siswa") dan "Batal". Sheet bawah dipakai untuk pilihan di HP.

**Toast.** Singkat, menyebut hasil dengan kata kerja yang sama dengan tombolnya ("Konten terbit.").

**Keadaan kosong.** Selalu memberi arah tindakan (bagian 10). **Skeleton** untuk daftar dan kartu saat memuat; hindari spinner layar penuh.

---

## 6. Navigasi dan tata letak

- **Tamu:** bilah atas dengan logo dan "Masuk". Katalog dan materi tanpa navigasi bawah.
- **Siswa:** navigasi bawah 3 item: **Belajar**, **Kemajuan**, **Profil**. Di tablet lanskap/laptop menjadi rel kiri.
- **Guru:** navigasi bawah 4 item: **Beranda**, **Siswa**, **Konten**, **Pengaturan**. Laporan dibuka dari detail siswa.
- **Superadmin:** item tambahan **Guru** dan **Sistem**; dapat berpindah ke tampilan guru.
- **Tablet lanskap:** tampilan dua panel untuk daftar-detail (Siswa, Konten) dan peta + detail unit.
- Navigasi bawah disembunyikan saat sesi belajar berlangsung dan saat editor terbuka; diganti kontrol sesi/editor.
- Area aman perangkat (notch, bilah gestur) dihormati; tombol utama tidak boleh tertutup keyboard atau keypad.

---

## 7. Layar

Sketsa menunjukkan susunan HP. Semua layar punya keadaan memuat, kosong, dan galat sesuai bagian 5 dan 10.

### L1 Landing (publik) `/`

```
┌───────────────────────────┐
│ Nalamatika        [Masuk] │
│                           │
│ Belajar matematika SMA    │
│ selangkah demi selangkah  │
│   ●────◆─────▲────✦       │  ← kurva + empat titik (hero)
│ [ Mulai belajar ]         │
│ Kelas  [X] [XI] [XII]     │
│ ┌ unit ┐ ┌ unit ┐         │
└───────────────────────────┘
```

Hero: kurva dengan empat titik (elemen khas), bukan angka statistik atau gradien. Tombol utama "Mulai belajar" menuju katalog; "Masuk" sekunder.

### L2 Katalog unit `/unit`

Kontrol segmen kelas, daftar kartu unit terbit. Tamu dapat membuka unit publik. Keadaan kosong: "Materi sedang disiapkan oleh guru."

### L3 Materi (baca) `/unit/[code]`

Judul, tujuan pembelajaran, isi blok (rumus, contoh bertahap, tips). Bilah bawah melekat: **Lanjut**. Bagian soal menampilkan kartu "Masuk untuk mengerjakan soal dan menyimpan nilaimu."

### A1 Masuk dan daftar `/masuk`

Tab Masuk | Daftar; tombol "Lanjut dengan Google"; email dan kata sandi; "Lupa kata sandi". Galat spesifik dan tidak menyalahkan ("Email atau kata sandi belum cocok. Periksa lagi, atau atur ulang kata sandi."). Setelah masuk, kembali ke halaman asal.

### A2 Gabung dengan kode `/gabung`

```
┌───────────────────────────┐
│ Masukkan kode dari gurumu │
│  [ ABCD - 2345 ]          │
│ [ Gabung ]                │
└───────────────────────────┘
```

Huruf otomatis kapital, dikelompokkan 4-4, tempel didukung. Sukses: "Kamu sekarang murid {nama guru}." dengan tombol ke Peta. Galat: "Kode belum dikenali. Periksa kodenya, lalu coba lagi." (tidak membedakan salah atau ditutup). Setelah batas percobaan: "Terlalu banyak percobaan. Coba lagi beberapa menit lagi."

### S1 Peta belajar (beranda siswa) `/belajar`

```
┌───────────────────────────┐
│ Halo, Rina     ★ 120  ●●○ │  ← poin, hari belajar
│ ┌ Disarankan guru ───────┐│  ← banner berry-soft
│ │ X-03 · Barisan  [Buka] ││
│ └────────────────────────┘│
│ [Lanjutkan: X-01 Sesi 2]  │
│ Kelas [Semua][X][XI][XII] │
│    ◉ X-01 ╮               │
│          ╰──◉ X-02 ╮      │  ← kurva interaktif menghubungkan unit
│                   ╰─ ◉    │
│ [Belajar][Kemajuan][Profil]
└───────────────────────────┘
```

Latar berkisi. Unit tampil sebagai simpul pada kurva interaktif dengan _micro-interactions_ halus saat dipilih; sentuh membuka S2. Prasyarat belum terpenuhi ditandai "Sebaiknya pelajari X-01 dulu" (tidak mengunci). Keadaan kosong: "Belum ada unit terbit. Guru sedang menyiapkan materi."

### S2 Detail unit `/belajar/[code]`

Judul dan tujuan, **indikator penuh** (bagian 3), lalu jalur langkah vertikal: materi → contoh → Foundation → Application → Advanced → Mastery → refleksi. Level terkunci menampilkan alasan. Langkah berikutnya diberi tombol utama "Lanjutkan".

### S3 Sesi belajar `/belajar/[code]/[activityId]`

```
┌───────────────────────────┐
│ ✕   ▓▓▓▓▓░░░░░   3 / 8   │
│                           │
│ Suku ke-5 dari 3, 7, 11,… │
│ ( ) 15   (✓) 19   ( ) 23  │
│                           │
│ [        Cek        ]     │
└───────────────────────────┘
```

- **Langkah materi:** konten dan tombol Lanjut. **Langkah soal:** soal dan area jawaban sesuai tipe; **Cek** nonaktif sampai ada jawaban.
- **Setelah Cek:** bilah umpan balik naik dari bawah (bagian 5); tidak pernah maju otomatis.
- **Uraian (Mastery):** kolom teks (±600 karakter) dengan keterangan "Guru akan membaca jawaban ini"; tombol **Kirim**. Status "Menunggu penilaian guru" ditampilkan setelahnya.
- Papan ketik/keypad tidak boleh menutup tombol Cek.

### S4 Hasil sesi

Skor persen dan ringkasan ("6 dari 8 benar"), poin yang didapat, perubahan indikator (bila ada), daftar "Soal untuk diulang". Tombol utama "Langkah berikutnya", sekunder "Ulangi sesi". Bila indikator baru Tercapai, tampilkan momen perayaan (bagian 9).

### S5 Kemajuan `/kemajuan`

Strip hari belajar (7 hari), poin total, daftar unit dengan indikator penuh, riwayat sesi, rekomendasi guru, dan uraian yang sudah dinilai beserta komentar guru.

### S6 Profil `/profil`

Nama, nama guru, tema (terang, gelap, ikut sistem), keluar. Tidak menampilkan data sensitif lain.

### G1 Beranda guru `/guru`

Kartu kode guru (bagian 5), ringkasan minggu ini (siswa aktif), "Uraian menunggu penilaian" (jumlah dan tautan), dan "Belum belajar 7 hari terakhir" dengan bahasa netral. Keadaan kosong: "Belum ada siswa. Bagikan kode Anda agar siswa bisa bergabung." dengan kartu kode.

### G2 Daftar siswa `/guru/siswa`

Pencarian; baris: nama, unit aktif, indikator mini, terakhir belajar. Tablet: dua panel (daftar + detail).

### G3 Detail siswa `/guru/siswa/[id]`

Header dan aksi: **Rekomendasikan unit**, **Buka level**, **Laporan PDF**, **Catatan**. Tab: Ringkasan, Unit, Riwayat, Catatan. Banner "N uraian menunggu penilaian". Soal yang sering salah ditampilkan dengan tag topik. Catatan pribadi ditandai ikon gembok dan teks "Hanya Anda yang melihat ini".

### G4 Laporan PDF (dialog/sheet)

Pilih periode (satu bulan, satu semester, atau rentang), tulis **komentar untuk orang tua** (penghitung karakter), ringkasan isi laporan, tombol **Unduh PDF**. Keterangan: "Laporan berisi data pribadi anak. Bagikan hanya kepada orang tua atau wali."

### G5 Konten `/guru/konten`

Daftar unit per kelas dengan chip status, tombol **Tambah unit** dan **Impor**. Detail unit: daftar aktivitas dan soal dengan urutan dapat diubah (drag atau tombol naik/turun yang dapat diakses).

### G6 Editor aktivitas

Bilah alat visual melekat di bawah (Tebal, Miring, Daftar, **Rumus**, Gambar, Contoh, Tip, Tabel), indikator "Tersimpan otomatis", tombol **Pratinjau**. Aksi status di menu: **Tandai sudah diperiksa**, **Terbitkan** (dengan konfirmasi). Rumus dibuat lewat editor visual (MathLive): sentuh **Rumus**, gunakan keypad visual, selesai tanpa melihat LaTeX.

### G7 Editor soal

Pilih tipe → editor soal → daftar opsi dengan penanda "benar" (atau pembangun kotak isian: label, jawaban, alternatif) → pembahasan → tag topik dan level. Tipe uraian: rubrik tiga tingkat. Peringatan inline bila kunci tidak cocok dengan opsi.

### G8 Impor `/guru/impor`

Langkah 1: tempel teks atau unggah berkas, dengan tombol **Salin petunjuk AI**. Langkah 2: hasil pemeriksaan per blok (Siap, Perlu perhatian, Gagal) dalam bahasa awam dengan nomor blok dan cara memperbaiki. Langkah 3: **Simpan sebagai konsep**. Tidak ada yang tersimpan sebelum langkah 3.

### G9 Pengaturan guru `/guru/pengaturan`

Kartu kode guru lengkap (Salin, Bagikan, Tutup/Buka, Ganti), nama tampilan, daftar siswa dikeluarkan, **Unduh data siswa** (XLSX/CSV).

### SA1 Admin `/admin/guru`, `/admin/sistem`

Daftar guru (tambah, ganti kode, nonaktifkan, pindahkan siswa) serta aksi **Hapus / Anonimisasi akun siswa** (berdasarkan permintaan lewat guru sesuai `D-11`, menggunakan dialog konfirmasi merusak sesuai bagian 5 dan 10). Sistem: waktu heartbeat terakhir, pengaturan (ambang indikator, ukuran sesi, zona waktu), impor terakhir.

---

## 8. Alur sesi soal (mesin keadaan)

```
mulai → menjawab ──(isi jawaban)──▶ siap dicek ──(Cek)──▶ hasil: benar | belum tepat | sebagian
   ▲                                                         │
   └─────────────── (Lanjut) ◀───────────────────────────────┘   → soal berikutnya atau selesai
```

- Cek nonaktif sampai ada jawaban; Enter = Cek/Lanjut. Setelah dicek, jawaban terkunci.
- **Belum tepat:** tampilkan jawaban benar dan penjelasan; bila opsi salah memiliki petunjuk kesalahan, tampilkan sebagai kalimat bantuan ("Sepertinya kamu menghitung beda barisan dengan terbalik.").
- Tidak ada animasi getar. Perubahan keadaan cukup dengan perubahan warna, ikon, dan teks, serta transisi 120 ms.
- Jangan pernah maju otomatis; siswa menekan Lanjut.

---

## 9. Poin, hari belajar, dan perayaan

- **Poin** (berry) bertambah dan ditampilkan **setelah sesi selesai** di S4, bukan per soal, agar fokus tetap pada belajar.
- **Hari belajar:** strip tujuh titik minggu berjalan; hari yang ada aktivitas terisi `--mustard` (dengan teks ink bila berisi tanggal). Teks "Rangkaian N hari". Bila terputus, tampilkan "Mulai rangkaian baru hari ini" tanpa nada menyalahkan. Tidak ada pemberitahuan peringatan kehilangan rangkaian.
- **Momen terorkestrasi (satu-satunya animasi besar):** saat indikator baru Tercapai, sheet perayaan menampilkan kurva yang digambar dan titik baru terisi (±800 ms), dengan teks "Foundation tercapai." Tombol "Lanjut" selalu tersedia. `prefers-reduced-motion`: tampilan statis.
- Tanpa suara, tanpa maskot, tanpa papan peringkat pada rilis pertama.

---

## 10. Gaya bahasa (microcopy)

- **Suara:** ramah, jelas, tidak menggurui. Siswa disapa "kamu"; guru dengan bahasa netral/hormat ("Anda"). Kalimat aktif, kata kerja sederhana, huruf kapital hanya awal kalimat.
- **Nama aksi konsisten di seluruh alur:** Cek, Lanjut, Ulangi sesi, Simpan sebagai konsep, Tandai sudah diperiksa, Terbitkan, Salin kode, Ganti kode, Keluarkan siswa, Unduh PDF.
- **Status konten:** Konsep, Sudah diperiksa, Terbit. **Status indikator:** Belum dimulai, Sedang dikerjakan, Tercapai.
- **Galat:** katakan apa yang terjadi dan cara memperbaikinya; jangan meminta maaf berlebihan dan jangan samar. Contoh: "Rumus belum bisa ditampilkan. Periksa tanda kurung pada rumus ini."
- **Kosong:** ajakan bertindak, bukan suasana hati (lihat G1, S1).
- **Konfirmasi merusak:** sebutkan akibatnya. Contoh: "Ganti kode guru? Kode lama langsung tidak berlaku. Siswa yang sudah bergabung tidak terpengaruh." Tombol: **Ganti kode** / **Batal**.
- **Umpan balik soal:** judul "Benar", "Belum tepat", "Sebagian benar"; tidak ada sarkasme atau perbandingan antar siswa. Hindari pujian generik berulang; boleh 3 variasi singkat yang dirotasi.

---

## 11. Laporan belajar PDF

A4 potret, margin 18 mm, dapat dicetak hitam-putih (jangan bergantung pada warna).

```
┌─────────────────────────────────────────┐
│ Nalamatika                Laporan belajar│
│─────────────────────────────────────────│
│ Siswa: Rina A.      Guru: ...           │
│ Periode: 1 Nov – 30 Nov 2026            │
│ Dicetak: 27 Nov 2026                    │
│                                         │
│ Ringkasan: 6 sesi · 9 hari belajar ·    │
│            3 unit dipelajari            │
│                                         │
│ Unit        ● ◆ ▲ ✦   Skor   Percobaan │
│ X-01 Pangkat ● ● ◐ ○    82%     5       │
│ ...                                     │
│ Perlu diperkuat: • ... • ...            │
│ Disarankan berikutnya: X-03             │
│ Komentar guru: ...                      │
│─────────────────────────────────────────│
│ Berisi data pribadi siswa. Bagikan hanya│
│ kepada orang tua atau wali.   Hal. 1/1  │
└─────────────────────────────────────────┘
```

- Indikator memakai bentuk yang sama dengan UI (terisi penuh, setengah, kosong) dan **legenda** di bawah tabel.
- Ringkasan memakai daftar teks biasa (bukan kartu angka besar). Judul bagian memakai font judul; isi memakai font teks. Font disematkan.
- Tidak ada kunci jawaban, isi soal, catatan pribadi, atau data siswa lain. Periode tanpa aktivitas: "Belum ada aktivitas belajar pada periode ini."

---

## 12. Aksesibilitas (target WCAG 2.2 AA)

- Kontras sesuai tabel 2.1. Setiap status memiliki bentuk atau ikon dan teks selain warna.
- **Fokus terlihat:** cincin 3px `--forest` (terang) atau `--forest` gelap dengan jarak 2px; tidak pernah dihilangkan.
- **Target sentuh** ≥ 44px (utama 48). Keypad dan opsi jawaban memenuhi ini.
- **Papan ketik:** semua alur dapat dijalankan dengan keyboard; urutan fokus logis; Enter dan Esc berperilaku konsisten (Esc menutup sheet/dialog).
- **Pembaca layar:** `lang="id"`; hasil Cek diumumkan lewat live region; indikator memiliki nama aksesibel lengkap; rumus memakai MathML KaTeX.
- **Gerak:** `prefers-reduced-motion` dihormati; tidak ada kedipan; tidak ada batas waktu pada soal.
- **Perbesar 200%** dan teks panjang berbahasa Indonesia tidak merusak tata letak.
- **Formulir:** label, petunjuk, dan galat terhubung dengan kolomnya; galat tidak hanya berwarna.

---

## 13. Aset dan identitas

- **Nama dan logo:** wordmark "Nalamatika" dalam font judul; tanda kecil berupa titik di ujung kurva pendek (dipakai juga sebagai favicon). Tidak ada maskot pada rilis pertama.
- **Ilustrasi:** bentuk geometris sederhana (kisi, sumbu, kurva, titik), dibuat sebagai SVG inline; tidak memakai foto stok. Keadaan kosong memakai sumbu dengan satu titik.
- **Ikon level** dibuat khusus (bagian 3) dengan varian mini dan penuh, disediakan sebagai komponen SVG yang dipakai juga untuk PDF.

---

## 14. Daftar periksa QA visual

- Uji pada lebar 360, 390, 768, 1024 dan 1280; potret dan lanskap tablet.
- Mode terang dan gelap, termasuk bilah umpan balik, indikator, dan PDF (PDF hanya terang).
- Zoom 200%, teks sistem diperbesar, dan teks Indonesia yang panjang.
- Rumus panjang (pecahan bersarang, akar, log): tidak terpotong dan tidak membuat halaman bergulir menyamping.
- Keypad dan keyboard sistem tidak menutup tombol Cek dan kolom aktif.
- Semua status tombol, kolom, indikator, dan opsi jawaban terlihat sesuai bagian 5.
- Navigasi hanya dengan keyboard dan dengan pembaca layar pada alur utama: masuk, gabung, sesi soal, laporan.
- Pengurangan gerak aktif: tidak ada animasi besar yang tersisa.
