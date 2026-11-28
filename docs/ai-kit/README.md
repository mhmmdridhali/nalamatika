# Kit Petunjuk AI Nalamatika (Format Nala-MD)

Kit ini membantu guru menyusun draf materi ajar, contoh terbimbing, dan soal latihan menggunakan AI di luar aplikasi (seperti Claude atau Gemini). Semua hasil AI ditulis dalam format teks baku bernama **Nala-MD**, lalu masuk ke Nalamatika sebagai **Konsep** (`draft`).

> [!IMPORTANT]
> AI hanya menyusun draf awal. Konten tidak pernah terbit otomatis dan wajib diperiksa oleh guru sebelum statusnya diubah menjadi **Sudah diperiksa** dan **Terbit**.

## Alur kerja untuk guru

1. Pilih templat petunjuk sesuai kebutuhan:
   - [Petunjuk Materi Unit](prompt-materi.md)
   - [Petunjuk Soal per Level (`FND`, `APP`, `ADV`)](prompt-soal-level.md)
   - [Petunjuk Tantangan `Mastery`](prompt-mastery.md)
2. Salin petunjuk dan isi bagian dalam tanda kurung kurawal (kode unit, judul, kelas, subtopik, dan tujuan pembelajaran).
3. Jalankan pemeriksaan kedua bila perlu menggunakan [Petunjuk Pemeriksa Kedua](prompt-pemeriksa.md).
4. Periksa sendiri hasil AI memakai daftar cek di bawah sebelum memasukkan konten ke Nalamatika.

## Daftar cek wajib sebelum menandai "Sudah diperiksa"

- **Hitung ulang jawaban dan kunci:** kerjakan ulang setiap soal tanpa melihat kunci AI. AI sering keliru menghitung pecahan, pangkat negatif, atau tanda pertidaksamaan.
- **Periksa pembahasan:** pastikan langkah penyelesaian masuk akal dan menjelaskan alasan pemilihan strategi, bukan sekadar menuliskan hasil akhir.
- **Cocokkan dengan tujuan dan level:** pastikan soal `Foundation` menguji konsep dasar, `Application` melatih variasi kontekstual, `Advanced` menguji penalaran multilangkah, dan `Mastery` memuat soal otomatis plus uraian terbuka.
- **Cek notasi matematika:** pecahan memakai `\frac{a}{b}`, akar memakai `\sqrt{...}`, perkalian memakai `\times` atau `\cdot`, dan logaritma memakai `{}^{b}\log(x)`.
- **Jaga privasi siswa:** jangan pernah memasukkan nama siswa, nilai, catatan pribadi, atau data sekolah ke dalam percakapan AI.

## Daftar berkas di folder ini

- [Spesifikasi Format Nala-MD v1](spesifikasi-nala-md.md)
- [Petunjuk A — Materi, Contoh Terbimbing, dan Refleksi](prompt-materi.md)
- [Petunjuk B — Soal Latihan (`FND`, `APP`, `ADV`)](prompt-soal-level.md)
- [Petunjuk C — Tantangan `Mastery` (`MST`)](prompt-mastery.md)
- [Petunjuk D — Pemeriksa Kedua](prompt-pemeriksa.md)
- [Contoh Keluaran AI Nyata (`X-02`)](contoh-keluaran-ai.nala.md)
