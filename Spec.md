# Spec.md — Nalamatika

Spesifikasi produk **non-teknis**: definisi, kurikulum, glosarium, standar bahan ajar, aturan asesmen, dan keputusan. Dokumen ini adalah sumber kebenaran untuk **makna** istilah dan isi pembelajaran. Perilaku sistem ada di `PRD.md`, tampilan di `Design.md`.

Sumber: Dokumen Induk Kurikulum Nalamatika (November 2026), PRD awal, audit aplikasi lama, dan keputusan developer serta klien selama diskusi perancangan. Keputusan domain `D-01` s.d. `D-15` telah ditetapkan di bagian 14. Bagian bertanda **[VALIDASI]** harus dicocokkan dengan dokumen resmi sebelum dianggap final.

---

## 1. Cara memakai dokumen ini

- **Agen pengembang (Antigravity):** gunakan bagian 3 (glosarium) untuk menamai hal dengan konsisten, bagian 5–8 untuk isi dan struktur konten, bagian 11 untuk migrasi konten lama. Jangan mengarang istilah baru; tambahkan ke glosarium bila perlu.
- **Guru dan penyusun konten:** bagian 6–8 dan 12 menjelaskan standar yang harus dipenuhi isi pelajaran, termasuk yang dibuat dengan bantuan AI.
- Bila ada konflik antara dokumen ini dan dokumen sumber resmi (CP, kerangka TKA, informasi SNPMB), **dokumen resmi menang**. Catat perbedaan di bagian 14.

---

## 2. Definisi produk

**Nalamatika** adalah platform pembelajaran matematika SMA/MA (Kelas X, XI, XII) untuk **belajar mandiri dan bimbingan belajar individu**. Aplikasi adalah media ajar bagi guru; pendapatan bimbel berasal dari jasa pengajar.

**Visi.** Platform pembelajaran Matematika SMA/MA yang terstruktur, mudah digunakan, dan mendukung perkembangan kemampuan matematis peserta didik.

**Misi.**

1. Menyajikan materi Matematika kelas X–XII secara runtut dan saling terhubung.
2. Membantu siswa menguasai konsep melalui penjelasan, contoh, latihan, dan refleksi.
3. Menyediakan jalur pendalaman Matematika Tingkat Lanjut.
4. Mengintegrasikan latihan yang relevan dengan kerangka TKA dan komponen matematika UTBK-SNBT.
5. Memberikan umpan balik dan rekomendasi belajar berdasarkan hasil pengerjaan siswa.

**Kompetensi matematis yang dikembangkan:** pemahaman konsep; kelancaran prosedural; penalaran; pemecahan masalah; komunikasi dan representasi; literasi matematis.

**Prinsip pembelajaran.**

1. Diawali asesmen diagnostik untuk memetakan kemampuan awal (**menyusul**, bukan rilis 1).
2. Materi disusun dari konsep dasar menuju penerapan dan penalaran yang lebih kompleks.
3. Konteks dipakai secara bermakna tanpa mengurangi ketepatan matematis.
4. Siswa diberi kesempatan mencoba, menerima umpan balik, memperbaiki, dan mengulang.
5. Penguasaan materi inti dibedakan dari latihan khusus asesmen.
6. Tidak ada label permanen terhadap kemampuan siswa; level menunjukkan kedalaman penguasaan, bukan kelas siswa.

**Jalur pembelajaran.**

| Jalur                     | Kode   | Fokus                                                                       | Status      |
| ------------------------- | ------ | --------------------------------------------------------------------------- | ----------- |
| Matematika Reguler        | REG    | Fondasi dan materi sesuai fase serta CP; jalur utama semua siswa            | **Rilis 1** |
| Matematika Tingkat Lanjut | LANJUT | Pendalaman konsep, generalisasi, representasi, penalaran kompleks           | Menyusul    |
| Persiapan TKA             | TKA    | Latihan berdasarkan kerangka asesmen TKA Matematika dan/atau Tingkat Lanjut | Menyusul    |
| Persiapan UTBK-SNBT       | UTBK   | Pengetahuan Kuantitatif dan Penalaran Matematika                            | Menyusul    |

Urutan pengembangan konten: **Kelas X → XI → XII → TKA → UTBK**. Rilis 1 menargetkan Kelas X–XII jalur REG, dengan unit diterbitkan satu per satu begitu diperiksa guru.

---

## 3. Glosarium

| Istilah (UI)                 | Istilah di kode                           | Definisi                                                                                                   |
| ---------------------------- | ----------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Unit                         | `unit`                                    | Satu bab pembelajaran dengan kode, mis. `X-01`. Berisi aktivitas materi dan soal.                          |
| Subunit                      | `subunit_code`                            | Pengelompokan subtopik dalam unit, mis. `X-01.01`.                                                         |
| Aktivitas                    | `activity`                                | Satu langkah dalam unit: materi, contoh, video, soal, atau refleksi.                                       |
| Jenis aktivitas              | `kind`: `MAT`, `EX`, `VID`, `QUIZ`, `REF` | MAT materi inti; EX contoh terbimbing/eksplorasi; VID video; QUIZ sesi soal; REF refleksi.                 |
| Level / indikator penguasaan | `level`: `FND`, `APP`, `ADV`, `MST`       | Empat tingkat kedalaman penguasaan sebuah unit (bagian 6). Ditampilkan sebagai empat indikator.            |
| Foundation (Dasar)           | `FND`                                     | Membangun pemahaman awal dan prasyarat.                                                                    |
| Application (Penerapan)      | `APP`                                     | Menggunakan konsep pada variasi soal dan konteks.                                                          |
| Advanced (Lanjutan)          | `ADV`                                     | Mengembangkan penalaran dan strategi yang lebih kompleks.                                                  |
| Mastery (Penguasaan terpadu) | `MST`                                     | Penguasaan terpadu dan mandiri: masalah terbuka, pemodelan, lintas topik.                                  |
| Sesi                         | `attempt`                                 | Satu kali pengerjaan soal pada satu level sebuah unit.                                                     |
| Tercapai                     | `achieved`                                | Status indikator bila skor terbaik di level itu mencapai ambang (default 70%).                             |
| Ambang                       | `mastery_threshold`                       | Persentase minimum agar indikator Tercapai.                                                                |
| Konsep                       | `draft`                                   | Status konten yang belum diperiksa guru; tidak terlihat siswa.                                             |
| Sudah diperiksa              | `verified`                                | Guru telah memeriksa kebenaran matematisnya; tercatat siapa dan kapan.                                     |
| Terbit                       | `published`                               | Konten tampil untuk siswa (dan publik bila unit terbuka).                                                  |
| Unit terbuka                 | `is_public`                               | Unit yang materinya dapat dibaca tanpa akun.                                                               |
| Kode guru                    | `invite_code`                             | Satu kode tetap per guru; siswa memasukkannya untuk bergabung dengan guru itu.                             |
| Pending                      | `pending`                                 | Akun yang sudah mendaftar tetapi belum memasukkan kode guru.                                               |
| Siswa                        | `student`                                 | Pengguna yang terhubung ke tepat satu guru.                                                                |
| Guru                         | `teacher`                                 | Pemilik data siswa-siswanya; mengelola dan memeriksa konten.                                               |
| Pengelola utama              | `superadmin`                              | Developer; membuat akun guru, memelihara sistem.                                                           |
| Pilihan ganda kompleks       | `mcq_complex`                             | Memilih semua pernyataan yang benar dari beberapa pilihan.                                                 |
| Isian singkat                | `short_answer`                            | Jawaban singkat dalam satu atau beberapa kotak berurutan.                                                  |
| Uraian                       | `essay`                                   | Jawaban teks singkat yang dibaca dan dinilai guru (Mastery).                                               |
| Pembahasan                   | `explanation`                             | Penjelasan langkah penyelesaian dan alasan, tampil setelah soal dijawab.                                   |
| Tag topik                    | `tags`                                    | Penanda subtopik pada soal; dipakai untuk "perlu diperkuat" di laporan.                                    |
| Rekomendasi unit             | `recommendation`                          | Penanda dari guru: unit (dan level) yang sebaiknya dipelajari siswa berikutnya.                            |
| Catatan pribadi              | `teacher_note`                            | Catatan guru per siswa; hanya terlihat guru penulisnya.                                                    |
| Komentar untuk orang tua     | `report_comment`                          | Teks yang ditulis guru untuk laporan PDF; terpisah dari catatan pribadi.                                   |
| Laporan belajar              | `report`                                  | PDF ringkasan perkembangan siswa untuk dilaporkan kepada orang tua atau wali.                              |
| Poin belajar                 | XP                                        | Poin yang diperoleh dari aktivitas belajar (bagian 10).                                                    |
| Hari belajar                 | `study_day`                               | Hari kalender di mana siswa menyelesaikan minimal satu aktivitas.                                          |
| Rangkaian                    | streak                                    | Jumlah hari belajar berurutan.                                                                             |
| Prasyarat                    | `prerequisite`                            | Unit yang sebaiknya dipelajari lebih dulu; **penanda lunak, bukan kunci**.                                 |
| Label tahun                  | `year_label`                              | Tahun acuan untuk konten TKA/UTBK, karena formatnya dapat berubah.                                         |
| Kit petunjuk AI              | —                                         | Kumpulan petunjuk siap pakai agar AI menghasilkan konten dalam format baku (bagian 12).                    |
| Konten tambahan              | —                                         | Konten yang tidak ada di peta kurikulum tetapi dipertahankan (mis. PtLDV), dapat diedit atau dihapus guru. |

---

## 4. Peran dan kebijakan

**Guru** (klien) adalah pemilik data siswa-siswanya dan pemeriksa kebenaran konten. **Siswa** hanya melihat datanya sendiri. **Pengelola utama** (developer) memelihara sistem dan dapat mengakses data seperlunya untuk pemeliharaan; akses itu dicatat.

**Kepemilikan data.** Data siswa milik guru yang bersangkutan. Disepakati secara prinsip (klien setuju): guru dapat meminta salinan seluruh datanya kapan saja dalam format yang dapat dibuka; bila kerja sama berakhir, data dan pengelolaan diserahkan dalam waktu yang disepakati; tampilan aplikasi tanpa data pribadi boleh dipakai developer sebagai contoh karya. **[VALIDASI]** perlu dituangkan dalam kesepakatan tertulis.

**Privasi dan penghapusan data.** Data yang dikumpulkan seminimal mungkin (nama dan email). Sebagian siswa berusia di bawah 18 tahun, sehingga kebijakan privasi sederhana wajib tersedia dan disetujui guru sebelum siswa memakai aplikasi (klien setuju meninjau isinya). Laporan PDF memuat data pribadi anak; guru yang membagikannya bertanggung jawab agar hanya sampai kepada orang tua atau wali. Permintaan penghapusan akun atau data pribadi siswa (`D-11`) diajukan melalui guru dan dieksekusi oleh pengelola utama (superadmin) lewat fitur hapus/anonimisasi akun di panel admin.

**Hubungan guru–siswa.** Satu siswa terhubung ke satu guru. Siswa bergabung langsung setelah memasukkan kode guru. Guru dapat menutup atau mengganti kode, dan mengeluarkan siswa. Perpindahan guru diatur pengelola utama.

**Konten dan AI.** Guru menyusun konten dengan bantuan AI (Claude, Gemini) **di luar aplikasi**. AI hanya menyusun draf. Semua konten masuk sebagai Konsep; hanya guru yang memeriksa dan menerbitkan. AI tidak menilai siswa, tidak melihat data siswa, dan tidak terhubung ke aplikasi pada rilis 1.

**Pemeriksaan guru (wajib sebelum "Sudah diperiksa"):** hitung ulang jawaban dan kunci; pastikan pembahasan benar dan runtut; cocokkan dengan tujuan pembelajaran dan tingkat; periksa notasi lewat pratinjau.

**Kecepatan pemeriksaan:** minimal 5 unit per minggu dan dapat dipercepat sesuai kebutuhan (`D-15`).

---

## 5. Kurikulum

### 5.1 Status dan batasan

Peta unit di bawah adalah **rancangan organisasi konten**, bukan penetapan resmi alokasi materi per kelas. Urutan dan penempatan harus diverifikasi terhadap Capaian Pembelajaran (CP) yang berlaku, struktur mata pelajaran, dan kebijakan asesmen **[VALIDASI]**. Karena itu **kode unit, urutan, prasyarat, dan jalur disimpan sebagai data yang dapat diubah**, bukan kode program. Sumber acuan resmi: portal kurikulum Kemendikdasmen (`kurikulum.kemendikdasmen.go.id`), Pusat Asesmen Pendidikan untuk TKA (`tka.kemendikdasmen.go.id`), dan SNPMB untuk UTBK-SNBT (`snpmb.id`).

### 5.2 Konvensi kode

- Unit REG: `X-01` … `X-10`, `XI-01` … `XI-08`, `XII-01` … `XII-10`. Subunit: `X-01.01`. Aktivitas bertingkat memakai level `FND/APP/ADV/MST` dan jenis `MAT/EX/VID/QUIZ/REF`.
- Jalur lain (`D-12`): `LJT-X-01` (Tingkat Lanjut), `TKA-01`, `UTBK-PK-01` (Pengetahuan Kuantitatif), `UTBK-PM-01` (Penalaran Matematika).

### 5.3 Peta unit Matematika Reguler

Ke-28 unit Reguler dan relasi **Prasyarat** di bawah dimasukkan sebagai _seed_ awal berstatus Konsep (`draft`) yang dapat diubah dan divalidasi guru langsung dari UI (`D-13`, `D-14`). Prasyarat hanya menjadi penanda lunak, tidak mengunci. Kolom **Konten** menunjukkan status inventaris saat ini (lihat bagian 11).

**Kelas X: fondasi dan penguatan aljabar**

| Kode | Topik                               | Subtopik                                                                                           | Prasyarat  | Konten                           |
| ---- | ----------------------------------- | -------------------------------------------------------------------------------------------------- | ---------- | -------------------------------- |
| X-01 | Bilangan berpangkat dan bentuk akar | sifat eksponen; pangkat bulat dan rasional; bentuk akar; operasi dan penyederhanaan; penerapan     | —          | Sebagian (seed + EkspoLog)       |
| X-02 | Logaritma                           | pengertian; hubungan eksponen–logaritma; sifat; persamaan sederhana; konteks pertumbuhan           | X-01       | Sebagian (EkspoLog)              |
| X-03 | Barisan dan deret                   | pola bilangan; aritmetika dan geometri; suku ke-n; jumlah n suku; masalah kontekstual              | X-01       | Ada                              |
| X-04 | Persamaan dan pertidaksamaan        | persamaan linear dan kuadrat; pertidaksamaan; nilai mutlak dasar; interval dan representasi solusi | —          | Sebagian (linear; kuadrat belum) |
| X-05 | Sistem persamaan                    | sistem persamaan linear; pemodelan; metode penyelesaian; interpretasi solusi                       | X-04       | Ada (SPLDV, SPLTV)               |
| X-06 | Relasi, fungsi, dan grafik          | relasi dan fungsi; domain, kodomain, range; notasi; representasi tabel, grafik, persamaan          | X-04       | Belum ada                        |
| X-07 | Fungsi kuadrat                      | bentuk fungsi; grafik parabola; titik puncak; sumbu simetri; akar; hubungan koefisien dan grafik   | X-04, X-06 | Belum ada                        |
| X-08 | Trigonometri dasar                  | perbandingan trigonometri; sudut istimewa; identitas dasar; penerapan pada segitiga dan konteks    | X-04       | Ada                              |
| X-09 | Statistika                          | pengumpulan dan penyajian data; ukuran pemusatan dan penyebaran; interpretasi diagram dan tabel    | —          | Belum ada                        |
| X-10 | Peluang dasar                       | ruang sampel; kejadian; peluang kejadian; frekuensi relatif; interpretasi peluang                  | —          | Belum ada                        |

**Kelas XI: pengembangan fungsi, aljabar, dan geometri**

| Kode  | Topik                           | Subtopik                                                                                    | Prasyarat        |
| ----- | ------------------------------- | ------------------------------------------------------------------------------------------- | ---------------- |
| XI-01 | Komposisi dan invers fungsi     | komposisi; menentukan fungsi komposisi; fungsi invers; syarat keberadaan invers; penerapan  | X-06             |
| XI-02 | Fungsi eksponen dan logaritma   | grafik dan sifat; transformasi sederhana; persamaan dan pertidaksamaan; pemodelan           | X-01, X-02, X-06 |
| XI-03 | Polinomial                      | operasi; nilai polinomial; faktor dan akar; pembagian; hubungan koefisien dan akar          | X-04, X-07       |
| XI-04 | Trigonometri lanjutan           | identitas; persamaan trigonometri; grafik fungsi trigonometri; hubungan sudut dan penerapan | X-06, X-08       |
| XI-05 | Matriks                         | notasi dan ordo; kesamaan; operasi; determinan dan invers sesuai kedalaman; pemodelan       | X-05             |
| XI-06 | Vektor                          | representasi; operasi; panjang; arah; penerapan geometri dan konteks                        | X-08             |
| XI-07 | Transformasi geometri           | translasi; refleksi; rotasi; dilatasi; komposisi dan representasi koordinat                 | XI-05            |
| XI-08 | Statistika dan peluang lanjutan | analisis data; ukuran penyebaran; peluang gabungan; kejadian majemuk; interpretasi hasil    | X-09, X-10       |

**Kelas XII: pengintegrasian konsep dan pengayaan**

| Kode   | Topik                        | Subtopik                                                                                        | Prasyarat                     |
| ------ | ---------------------------- | ----------------------------------------------------------------------------------------------- | ----------------------------- |
| XII-01 | Limit fungsi                 | gagasan limit; limit aljabar; limit di titik; interpretasi grafik dan pendekatan                | XI-01                         |
| XII-02 | Turunan fungsi               | laju perubahan; aturan turunan; turunan fungsi aljabar; interpretasi gradien                    | XII-01                        |
| XII-03 | Aplikasi turunan             | kemonotonan; titik stasioner; nilai maksimum dan minimum; optimasi dan pemodelan                | XII-02, X-07                  |
| XII-04 | Integral                     | antiturunan; integral tak tentu dan tentu; luas daerah sederhana; hubungan turunan dan integral | XII-02                        |
| XII-05 | Geometri analitik            | koordinat; garis dan kurva; jarak; hubungan aljabar dan geometri; pemecahan masalah             | X-07, XI-06                   |
| XII-06 | Geometri ruang               | kedudukan dan hubungan unsur ruang; jarak; sudut; representasi dan visualisasi                  | XI-06, X-08                   |
| XII-07 | Kombinatorika dan peluang    | aturan pencacahan; permutasi; kombinasi; peluang; strategi penyelesaian                         | X-10, XI-08                   |
| XII-08 | Pemodelan matematika         | menerjemahkan konteks ke model; memilih asumsi; menyelesaikan; menafsirkan dan mengevaluasi     | (lintas unit, tidak ditandai) |
| XII-09 | Integrasi aljabar dan fungsi | keterkaitan persamaan, fungsi, grafik, parameter, representasi                                  | XI-01, XI-02, XI-03           |
| XII-10 | Pemecahan masalah terpadu    | soal lintas topik; penalaran; strategi; komunikasi solusi; evaluasi jawaban                     | (lintas unit, tidak ditandai) |

Catatan dari dokumen induk: unit seperti limit, turunan, integral, matriks, dan vektor perlu ditempatkan sesuai CP dan struktur mata pelajaran yang benar-benar digunakan; daftar ini bukan pernyataan bahwa seluruh topik wajib berada pada kelas yang sama di setiap sekolah.

### 5.4 Jalur Tingkat Lanjut, TKA, UTBK (menyusul)

- **Tingkat Lanjut:** kelas X penguatan struktur aljabar, fungsi, trigonometri; kelas XI pendalaman fungsi, polinomial, struktur geometri (termasuk fungsi rasional/irasional, matriks, vektor, geometri analitik, transformasi fungsi); kelas XII kalkulus dan pemodelan tingkat lanjut. Prinsip: tidak sekadar menambah jumlah soal tetapi menaikkan kedalaman penalaran; memuat pembuktian atau justifikasi sederhana bila sesuai; memakai masalah nonrutin dan beberapa representasi; menjelaskan prasyarat; pengayaan bukan syarat mengikuti materi reguler.
- **TKA:** latihan sesuai format resmi (pilihan ganda dan pilihan ganda kompleks bila relevan), pembahasan menjelaskan alasan dan strategi. TKA tidak boleh diposisikan sebagai satu-satunya tujuan belajar atau penentu kelulusan. Rincian indikator mengacu kerangka asesmen resmi terbaru **[VALIDASI]**.
- **UTBK-SNBT:** hanya komponen matematika: **Pengetahuan Kuantitatif** (bilangan; aljabar; persamaan dan fungsi; rasio dan proporsi; geometri; statistika; peluang; tabel dan grafik) dan **Penalaran Matematika** (masalah kontekstual; pemodelan; data; hubungan kuantitatif; estimasi; penalaran multilangkah; evaluasi kesimpulan). Harus disebut sebagai _persiapan komponen matematika UTBK-SNBT_, **bukan** persiapan lengkap UTBK. Setiap modul diberi **label tahun** dan diperbarui mengikuti informasi resmi SNPMB; format tahun lalu tidak otomatis berlaku.

---

## 6. Empat level penguasaan (definisi operasional)

Level menunjukkan **kedalaman penguasaan**, bukan label tetap kemampuan siswa. Siswa boleh mengulang level sebelumnya kapan saja. Keempat level **tersedia di rilis 1** untuk setiap unit yang terbit. Di antarmuka (`D-07`), level memakai **label utama Inggris** disertai **sub-label Indonesia**: `Foundation · Dasar`, `Application · Penerapan`, `Advanced · Lanjutan`, dan `Mastery · Penguasaan`.

|                                          | Foundation (FND)                                                                                      | Application (APP)                                                                            | Advanced (ADV)                                                                            | Mastery (MST)                                                                              |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| **Tujuan**                               | Membangun pemahaman awal dan prasyarat                                                                | Menggunakan konsep pada variasi soal dan konteks                                             | Mengembangkan penalaran dan strategi lebih kompleks                                       | Menunjukkan penguasaan terpadu dan mandiri                                                 |
| **Karakter soal**                        | Mengenali istilah dan simbol; definisi; contoh sederhana; latihan prosedural dasar; satu representasi | Soal rutin dan kontekstual; memilih prosedur; membaca tabel/grafik; menghubungkan dua konsep | Nonrutin; beberapa langkah; multi-representasi; analisis kesalahan; perbandingan strategi | Masalah terbuka; pemodelan; generalisasi; evaluasi solusi; tantangan lintas topik          |
| **Bukti penguasaan**                     | Dapat menjelaskan ide dasar dan menyelesaikan soal langsung dengan tepat                              | Dapat memilih strategi sesuai dan menerapkan konsep pada situasi bervariasi                  | Dapat memberi alasan, menghubungkan konsep, menyelesaikan masalah kompleks                | Dapat menyusun strategi mandiri, mempertahankan alasan, mentransfer konsep ke situasi baru |
| **Tipe soal yang dipakai**               | `mcq`, `short_answer`                                                                                 | `mcq`, `mcq_complex`, `short_answer`                                                         | `mcq_complex`, `short_answer` (multi-kotak), `mcq` bertahap                               | `short_answer` multilangkah, `mcq_complex`, **`essay`**                                    |
| **Target jumlah soal per unit (`D-05`)** | 10–12                                                                                                 | 10–12                                                                                        | 6–8                                                                                       | 3–5 tugas (1–2 di antaranya uraian)                                                        |

Aturan:

- **Foundation dan Application adalah jalur inti** untuk memastikan fondasi terbentuk. **Advanced** memperluas penalaran, bukan sekadar membuat angka atau hitungan lebih rumit. **Mastery** memuat tugas integratif dan masalah autentik yang mendorong kemandirian.
- **Tercapai (`D-01`):** bila skor terbaik di level itu ≥ ambang (default **70%**). Skor otomatis hanya dari soal yang dinilai sistem. Setiap kuis level (termasuk `MST`) wajib memiliki minimal 1 soal otomatis agar skor dapat dihitung tanpa pembagian nol.
- **Pembukaan level (`D-03`):** FND selalu terbuka; level berikutnya terbuka setelah level sebelumnya Tercapai; guru dapat membukanya lebih awal untuk siswa tertentu. Level terkunci tetap terlihat dengan alasan.
- **Mastery dan uraian (`D-04`):** tugas uraian singkat dibaca dan dinilai guru dengan rubrik tiga tingkat (1 belum tepat, 2 memadai, 3 baik) serta komentar. Penilaian tampil di riwayat siswa dan laporan, tetapi **tidak menahan** status Tercapai.
- **Ukuran sesi (`D-02`):** 8 soal per sesi, dipilih acak dari bank level itu bila bank lebih besar; urutan soal dan opsi diacak.

Jenis umpan balik per level: Foundation menekankan konsep dan prosedur dasar; Application menekankan pemilihan strategi; Advanced menekankan alasan dan hubungan antar konsep; Mastery menekankan kualitas penalaran dan asumsi.

---

## 7. Standar unit pembelajaran

Setiap unit terbit memuat minimal:

| Bagian              | Isi minimum                                                                                            |
| ------------------- | ------------------------------------------------------------------------------------------------------ |
| Identitas           | Kode unit, kelas/fase, jalur, topik, subtopik, prasyarat, estimasi waktu                               |
| Tujuan pembelajaran | Pernyataan kemampuan yang dapat diamati dan diukur                                                     |
| Peta konsep         | Hubungan topik dengan prasyarat dan materi lanjutan                                                    |
| Materi inti         | Penjelasan konsep, definisi, sifat, notasi, contoh representasi                                        |
| Contoh terbimbing   | Penyelesaian bertahap dengan alasan pemilihan strategi                                                 |
| Latihan bertingkat  | Soal Foundation, Application, Advanced, dan Mastery                                                    |
| Umpan balik         | Penjelasan kesalahan umum, petunjuk perbaikan, pembahasan                                              |
| Evaluasi/refleksi   | Refleksi di akhir unit; kuis formatif adalah sesi level                                                |
| Rekomendasi         | Pengulangan prasyarat, remedial, pengayaan, atau unit berikutnya (lewat rekomendasi guru pada rilis 1) |

**Urutan aktivitas dalam unit:** materi (MAT) → contoh (EX) → video (VID, opsional) → sesi Foundation → Application → Advanced → Mastery → refleksi (REF).

**Jenis asesmen dan statusnya:**

1. Diagnostik: menyusul.
2. Formatif: sesi soal per level (rilis 1).
3. Sumatif unit: menyusul; pada rilis 1 diwakili level Mastery dan Advanced.
4. Remedial: lewat rekomendasi guru (rilis 1).
5. Pengayaan: lewat rekomendasi guru dan level Advanced/Mastery (rilis 1).
6. Simulasi asesmen TKA/UTBK dengan label tahun: menyusul.

---

## 8. Standar bahan ajar

### 8.1 Materi (MAT, EX, REF)

- Bahasa Indonesia jelas dan setara tingkat SMA/MA; satu gagasan per paragraf; kalimat pendek.
- Mulai dari tujuan pembelajaran, lalu intuisi atau konteks, lalu definisi dan sifat, lalu contoh. Konteks bermakna tanpa mengurangi ketepatan matematis.
- **Contoh terbimbing:** tulis langkah demi langkah **disertai alasan** pemilihan strategi, bukan hanya hitungan. Sertakan satu contoh kesalahan umum dan cara memperbaikinya.
- Sertakan ringkasan rumus inti dan "tips cepat" secukupnya; tandai catatan penting dengan blok khusus.
- Refleksi (REF): 2–4 pertanyaan pemantik yang memeriksa pemahaman, bukan hafalan.
- Panjang bacaan per aktivitas dibuat singkat agar muat dalam sesi pendek; pecah materi panjang menjadi beberapa aktivitas.

### 8.2 Notasi matematika baku

- **Pecahan:** selalu bertumpuk (`\frac{a}{b}`), tidak memakai garis miring pada tampilan.
- **Akar:** dengan garis atas (`\sqrt{a+b}`).
- **Logaritma:** basis sebagai superskrip di depan; dalam LaTeX **wajib** memakai grup kosong di depan superskrip (`{}^{2}\log 8 = 3` atau `{}^{b}\log(x)`) agar selalu aman dirender oleh KaTeX di posisi awal maupun tengah ekspresi.
- **Perkalian:** `\times` atau titik tengah, bukan huruf `x`. **Pangkat dan indeks:** superskrip/subskrip, bukan `^` atau `_` yang tampil mentah.
- Variabel dan simbol matematika di dalam kalimat ditulis sebagai rumus, bukan teks biasa.
- Guru tidak mengetik notasi ini; editor visual dan impor yang menghasilkannya (`PRD.md` bagian 9).

### 8.3 Soal

Setiap soal memiliki: unit, level, tipe, isi soal, pilihan atau kotak jawaban, kunci, pembahasan langkah demi langkah, dan tag topik.

- **Satu soal menguji satu gagasan utama.** Hindari soal yang bergantung pada soal sebelumnya.
- **Pilihan ganda:** satu jawaban benar; **pengecoh mewakili kesalahan umum** (salah konsep, salah prosedur, salah hitung); panjang opsi seimbang; hindari "semua benar/semua salah". Letak kunci **diacak dan seimbang** (lihat temuan audit di bagian 11).
- **Pilihan ganda kompleks:** pernyataan jelas dan dapat dinilai benar/salah secara tegas; petunjuk "pilih semua yang benar".
- **Isian singkat:** pertanyaan menyatakan bentuk jawaban (bilangan bulat, pecahan, desimal, bentuk akar). Setiap nilai diminta di **kotak terpisah dan berurutan**. Daftarkan jawaban setara yang sah sebagai alternatif (mis. `1/2` dan `0,5`).
- **Uraian (Mastery):** masalah terbuka atau pemodelan, dengan rubrik tiga tingkat yang menjelaskan ciri "memadai" dan "baik".
- **Pembahasan:** menjelaskan _mengapa_, bukan hanya jawaban akhir; untuk soal pilihan ganda, jelaskan juga mengapa pengecoh keliru bila bermanfaat.
- **Tag topik:** 1–3 tag subtopik huruf kecil dengan tanda hubung (mis. `barisan-aritmetika`).
- **Kesulitan menurut level**, bukan menurut besar angka: level naik karena penalaran, bukan karena hitungan lebih rumit.

### 8.4 Kontrol mutu dan kebijakan AI

- Status konten: Konsep → Sudah diperiksa → Terbit. Perubahan isi pada konten yang sudah diperiksa mengembalikannya ke Konsep (kecuali perubahan urutan/judul).
- Konten buatan AI **tidak boleh terbit** sebelum guru memeriksanya. AI bisa membuat kesalahan matematika yang tampak meyakinkan; pemeriksaan wajib mencakup menghitung ulang.
- Konten TKA/UTBK diberi label tahun dan ditinjau sebelum dipakai; jangan menganggap format tahun lalu otomatis berlaku.
- Jangan memasukkan data pribadi siswa ke AI.

---

## 9. Asesmen dan umpan balik

- **Prinsip:** umpan balik menjelaskan letak kesalahan dan langkah perbaikan; hindari hanya label benar/salah. Idealnya kesalahan dikelompokkan menjadi **konsep, prosedur, perhitungan, interpretasi, atau pemilihan strategi**. Pelabelan jenis kesalahan per opsi pengecoh disiapkan sebagai data opsional; analisis otomatis menyusul.
- **Umpan balik instan** pada sesi latihan: setelah Cek, siswa melihat benar/salah, jawaban benar, dan pembahasan soal itu.
- **Penilaian:** semua dihitung di server. Pilihan ganda kompleks semua-atau-tidak sama sekali secara default (proporsional bila soal ditandai). Isian jamak benar bila **semua kotak** benar secara berurutan (atau proporsional bila ditandai). Uraian tidak dinilai otomatis.
- **Rekomendasi:** pada rilis 1 berasal dari guru. Saran otomatis menyusul.
- **Simulasi TKA/UTBK** (menyusul) memakai umpan balik tertunda dan label tahun.

---

## 10. Poin belajar, hari belajar, dan rangkaian

Nilai awal yang dapat diubah oleh pengelola utama di pengaturan sistem:

| Kejadian                                    | Poin |
| ------------------------------------------- | ---- |
| Jawaban benar penuh                         | +10  |
| Materi selesai (pertama kali per aktivitas) | +5   |
| Menyelesaikan sesi                          | +20  |
| Indikator pertama kali Tercapai             | +50  |

- **Hari belajar (`D-08`):** hari kalender (zona waktu default `Asia/Makassar`, dapat diubah) di mana siswa menyelesaikan minimal satu aktivitas.
- **Rangkaian:** jumlah hari belajar berurutan. Terputus bila satu hari terlewat. Tidak ada hukuman, pesan rasa bersalah, atau pemberitahuan kehilangan rangkaian. Tampilkan rangkaian saat ini dan terbaik.
- Poin tidak menjadi dasar penilaian siswa; penilaian akademik hanya dari skor dan indikator.
- Papan peringkat **tidak ada** pada rilis 1 (alasan: dapat menurunkan motivasi dan menyangkut data anak).

---

## 11. Inventaris konten lama dan pemetaan

Sumber arsip aplikasi lama (`/legacy`): **seluruh berkas sudah lengkap dan terverifikasi di lokal** (`ImportX.js`, `EkspoLog.html`, `Kode.js`, `Index.html`, `Kode_gs_siap_pakai.txt`, `nalarmatika_v3_auth.html`, `nalarmatika_v3_setup.md`, dan `PRD NalarMatika v3 (Final Terpadu).pdf`). Folder `/legacy` bersifat hanya-baca dan **wajib masuk `.gitignore`** agar tidak pernah ter-push ke repositori GitHub publik.

### 11.1 Isi yang ada

- **Soal (`ImportX.js`):** 221 soal terverifikasi (Foundation 91, Application 90, Advanced 40, **Mastery 0**; pilihan ganda 156, isian 65; belum ada uraian).
- **Materi (`ImportX.js`):** 27 materi terverifikasi dalam bentuk HTML dengan gaya tertanam (rata-rata ±630 karakter) pada 4 unit (`U10-02` s.d. `U10-05`).
- **Unit awal & seed (`Kode.js` / `Kode_gs_siap_pakai.txt`):** Unit `U10-01` Eksponen dan Logaritma (2 materi, 3 soal) beserta kerangka unit Kelas XI dan XII.
- **EkspoLog.html:** modul interaktif mandiri untuk Eksponen dan Logaritma (5 tujuan pembelajaran, sumatif, kuis teori, refleksi, 48 soal, visualisasi SVG interaktif, notasi pecahan/akar/log baku) sebagai **acuan kualitas** unit lain.
- **Arsip pendukung:** `Index.html`, `nalarmatika_v3_auth.html`, `nalarmatika_v3_setup.md`, dan `PRD NalarMatika v3 (Final Terpadu).pdf`.

### 11.2 Pemetaan ke kode unit baru

| Sumber lama               | Unit baru                                                        | Catatan                                                                                                                |
| ------------------------- | ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| U10-01 + EkspoLog         | **X-01** (pangkat dan akar), **X-02** (logaritma)                | Dipecah dua; konten EkspoLog dipecah menjadi aktivitas MAT/EX/QUIZ/REF dan widget interaktif; seed 3 soal lama dibuang |
| U10-02 Barisan dan Deret  | **X-03**                                                         |                                                                                                                        |
| U10-03 SPLTV dan PtLDV    | **X-05** (SPLTV); **PtLDV = konten tambahan**                    | Keputusan klien: dipertahankan, dapat diedit/dihapus guru setelah diperiksa                                            |
| U10-04 Trigonometri Dasar | **X-08**                                                         |                                                                                                                        |
| U10-05 PLSV, PtLSV, SPLDV | **X-04** (persamaan dan pertidaksamaan linear); **SPLDV → X-05** | Tumpang tindih dengan U10-03; persamaan kuadrat X-04 belum tercakup                                                    |
| —                         | X-06, X-07, X-09, X-10, seluruh XI dan XII                       | Belum ada konten                                                                                                       |
| —                         | **Level MST untuk semua unit**                                   | Belum ada sama sekali                                                                                                  |

Pemetaan tingkat: `foundation → FND`, `application → APP`, `advanced → ADV`.

### 11.3 Aturan pembersihan saat migrasi

1. **Isian dengan beberapa nilai berurutan** (28 soal, mis. kunci `2, 8`): ubah menjadi `short_answer` dengan beberapa kotak berlabel; koma pada kunci lama **bukan** alternatif.
2. **Pilihan ganda kompleks yang disamarkan sebagai isian** (25 soal, kunci seperti `ABC`): ubah menjadi `mcq_complex` dengan opsi A–E sebagai pernyataan yang dapat dipilih; urutan tidak lagi berpengaruh.
3. **Letak kunci pilihan ganda tidak seimbang** (B 61 dari 156, D 7): opsi diacak saat tampil; kunci diseimbangkan saat soal ditinjau ulang.
4. **Notasi:** ubah `x` sebagai tanda kali dan `^a log b` bentuk ASCII menjadi notasi baku (bagian 8.2); tandai hasil konversi untuk ditinjau.
5. **HTML dengan gaya tertanam:** ubah menjadi blok konten terstruktur; buang gaya inline dan skrip; pertahankan rumus `$...$`.
6. **Tag topik:** soal lama belum memiliki tag; isi lewat konversi berbantuan dan tinjauan guru.
7. **Semua konten hasil migrasi berstatus Konsep**, dengan rujukan ke ID lama (`legacy_ref`). Kebenaran jawaban soal lama **belum diperiksa**; guru yang memeriksa.
8. Buat **laporan migrasi**: jumlah item yang diubah, yang butuh tinjauan manual, dan yang dibuang.

---

## 12. Kit petunjuk AI untuk guru

Tujuan: guru menyalin petunjuk, memberi detail unit, lalu menempelkan hasil AI ke aplikasi. Petunjuk dan format impor teks _Nala-MD_ disempurnakan dan dibekukan lebih awal di **milestone M3 (`PRD.md`)** bersamaan dengan skema konten JSON (lalu disimpan di `docs/ai-kit/`), sehingga guru dapat mulai menyusun draf materi dan soal _Mastery_ sambil menunggu UI impor (`M7`) selesai. Kerangka berikut menjadi dasar penyusunannya:

**A. Materi unit**

```
Kamu adalah penulis bahan ajar matematika SMA/MA untuk platform Nalamatika.
Tulis materi untuk unit {KODE} "{JUDUL}", kelas {KELAS}, subtopik: {SUBTOPIK}.
Tujuan pembelajaran: {TUJUAN}.
Ketentuan: bahasa Indonesia jelas; satu gagasan per paragraf; mulai dari intuisi,
lalu definisi dan sifat, lalu 2–3 contoh terbimbing lengkap dengan alasan memilih strategi;
sertakan satu kesalahan umum beserta perbaikannya dan 2–3 tips cepat.
Notasi: pecahan bertumpuk, akar dengan garis atas, logaritma dengan basis di depan;
tulis rumus dengan tanda dolar ($...$ atau $$...$$). Jangan pakai huruf x sebagai tanda kali.
Keluarkan hanya dalam format impor Nalamatika berikut: {FORMAT IMPOR}.
```

**B. Soal per level**

```
Buat {JUMLAH} soal level {FND/APP/ADV} untuk unit {KODE} subtopik {SUBTOPIK}.
Tipe: {pilihan_ganda / pilihan_ganda_kompleks / isian}.
Ketentuan: satu soal satu gagasan; pengecoh mewakili kesalahan umum;
letak jawaban benar diacak dan seimbang; isian meminta tiap nilai di kotak terpisah dan
sebutkan bentuk jawabannya; setiap soal punya pembahasan langkah demi langkah
dan 1–3 tag topik. Keluarkan hanya dalam format impor Nalamatika.
```

**C. Tantangan Mastery**

```
Buat {JUMLAH} tugas level Mastery untuk unit {KODE}: masalah terbuka, pemodelan,
atau lintas topik. Sertakan jawaban otomatis (isian multilangkah atau pilihan ganda kompleks)
dan 1–2 tugas uraian dengan rubrik tiga tingkat
(1 belum tepat, 2 memadai, 3 baik) beserta ciri tiap tingkat.
Keluarkan hanya dalam format impor Nalamatika.
```

**D. Pemeriksa kedua (opsional, tidak menggantikan pemeriksaan guru)**

```
Periksa soal berikut: hitung ulang jawaban, tunjukkan langkahnya, dan beri tahu
bila kunci, pembahasan, atau notasi keliru atau ambigu. Jangan mengubah soal.
```

Catatan: guru memakai akun AI sendiri; AI lain boleh dipakai selama keluarannya mengikuti format baku. Hasil selalu diperiksa guru sebelum diterbitkan.

---

## 13. Laporan belajar

Laporan belajar adalah ringkasan perkembangan siswa untuk **orang tua atau wali**, dibuat guru dalam bentuk PDF.

- **Periode:** dipilih guru (satu bulan, satu semester, atau rentang tanggal).
- **Isi:** identitas (siswa, guru, periode, tanggal cetak); ringkasan (jumlah sesi, hari belajar, unit dipelajari); status empat indikator per unit beserta skor terbaik dan jumlah percobaan; "perlu diperkuat" (topik dengan kesalahan terbanyak, maksimal 5); unit yang disarankan berikutnya; hasil uraian yang sudah dinilai; komentar guru untuk orang tua.
- **Tidak memuat:** kunci jawaban, isi soal, catatan pribadi guru, data siswa lain.
- **Bahasa:** netral dan menghargai usaha siswa; tidak membandingkan dengan siswa lain; tidak menyebut kemampuan sebagai label permanen.
- **Siapa yang membuat (`D-10`):** hanya guru dari siswa itu (dan pengelola utama) pada Rilis 1. Orang tua belum memiliki akun; siswa belum mengunduh sendiri.

---

## 14. Daftar keputusan domain yang telah ditetapkan (D-01 s.d. D-15)

| ID   | Hal                                     | Keputusan final                                                                                                                                 | Status     |
| ---- | --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| D-01 | Ambang indikator Tercapai               | 70% skor terbaik per level (dapat diubah di `app_settings`)                                                                                     | Ditetapkan |
| D-02 | Ukuran sesi                             | 8 soal per sesi (dapat diubah di `app_settings`)                                                                                                | Ditetapkan |
| D-03 | Aturan pembukaan level                  | Berurutan (`FND` selalu terbuka), guru dapat membuka lebih awal (`level_unlocks`)                                                               | Ditetapkan |
| D-04 | Mastery: uraian & penilaian             | Uraian dinilai guru (rubrik 1–3) dan **tidak menahan** indikator MST; setiap kuis wajib punya ≥ 1 soal otomatis                                 | Ditetapkan |
| D-05 | Target jumlah soal per level            | FND 10–12, APP 10–12, ADV 6–8, MST 3–5 (1–2 uraian + minimal 1 soal otomatis)                                                                   | Ditetapkan |
| D-06 | Hak mengubah konten bila guru bertambah | Guru pertama `can_edit_content = true`; guru baru berikutnya default `false` sampai diaktifkan superadmin                                       | Ditetapkan |
| D-07 | Nama level di UI                        | Label utama Inggris dengan sub-label Indonesia (`Foundation · Dasar`, `Application · Penerapan`, `Advanced · Lanjutan`, `Mastery · Penguasaan`) | Ditetapkan |
| D-08 | Zona waktu hari belajar                 | `Asia/Makassar` (WITA), dapat diubah di `app_settings`                                                                                          | Ditetapkan |
| D-09 | Kebijakan privasi (isi dan pemilik)     | Draf `/kebijakan-privasi` disusun developer, ditinjau dan disetujui guru sebelum siswa nyata memakai                                            | Ditetapkan |
| D-10 | Siswa mengunduh laporan sendiri         | Tidak pada Rilis 1 (hanya guru dan pengelola utama)                                                                                             | Ditetapkan |
| D-11 | Prosedur penghapusan akun/data siswa    | Diajukan melalui guru dan dieksekusi fitur Hapus/Anonimisasi Siswa di panel pengelola utama (`superadmin`)                                      | Ditetapkan |
| D-12 | Kode unit untuk jalur selain REG        | Dikunci: `LJT-X-01`, `TKA-01`, `UTBK-PK-01`, `UTBK-PM-01`                                                                                       | Ditetapkan |
| D-13 | Peta awal 28 unit & validasi CP         | 28 unit Reguler di bagian 5.3 di-seed sebagai Konsep (`draft`), dapat diedit/divalidasi guru langsung dari UI                                   | Ditetapkan |
| D-14 | Prasyarat antar unit (bagian 5.3)       | Di-seed sebagai penanda lunak (tidak mengunci) dan dapat diubah guru dari UI                                                                    | Ditetapkan |
| D-15 | Laju pemeriksaan konten                 | Minimal 5 unit per minggu dan dapat dipercepat sesuai kebutuhan                                                                                 | Ditetapkan |

---

## 15. Log keputusan (ringkas)

- Aplikasi lama (Apps Script + Sheets) tidak dilanjutkan; dibangun ulang dengan Next.js + Supabase di Google Antigravity.
- Nama produk: **Nalamatika**.
- Hosting Vercel gratis (akun `mhmmdridhali`, paket Hobby; risiko kebijakan non-komersial diterima developer); penyimpanan Supabase Storage dulu, Cloudflare R2 bila perlu; Google Drive tidak dipakai untuk konten tampil; Google Sheets hanya impor/ekspor.
- Keep-alive eksternal ke `/api/health` dan cadangan berkala untuk mengurangi risiko paket gratis.
- Akses lewat **kode guru tetap per guru**; peran `superadmin` (developer), `teacher` (klien), `student`. Satu siswa satu guru aktif; langsung bergabung.
- Fokus: belajar mandiri dan bimbingan individu.
- Materi terbuka untuk semua dulu; soal dan nilai butuh akun siswa.
- Konten disusun guru dengan bantuan AI di luar aplikasi; wajib diperiksa guru. Format _Nala-MD_ & Kit AI dibekukan di `M3` agar penyusunan konten dapat dimulai lebih awal.
- Rekomendasi unit, catatan pribadi guru, dan **laporan belajar PDF** masuk rilis 1.
- **Empat level penguasaan lengkap di rilis 1**; Mastery memakai soal otomatis plus uraian yang dinilai guru dan tidak menahan indikator.
- PtLDV dipertahankan sebagai konten tambahan yang dapat diedit atau dihapus.
- Target klien: Kelas X–XII lengkap secepatnya; praktiknya unit terbit bertahap setelah diperiksa guru, dengan laju pemeriksaan minimal 5 unit per minggu (dapat dipercepat sesuai kebutuhan).
- Referensi UI/UX: pola interaksi Duolingo, tanpa meniru aset atau sistem nyawa dan peringkat.
- Klien menyetujui kesepakatan data (salinan data kapan saja, serah terima, tampilan sebagai portofolio) dan meninjau kebijakan privasi sebelum dipakai siswa.
