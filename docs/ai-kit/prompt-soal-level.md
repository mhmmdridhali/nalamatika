# Petunjuk B — Menyusun Soal Latihan (`FND`, `APP`, `ADV`)

Salin teks di bawah ini ke AI, lalu ganti nilai dalam tanda kurung kurawal.

```text
Buat {JUMLAH} soal latihan level {FND / APP / ADV} untuk unit {KODE} "{JUDUL}", subtopik: {SUBTOPIK}.
Tipe soal yang diminta: {pilihan_ganda / pilihan_ganda_kompleks / isian}.

Ketentuan penyusunan soal:
1. Satu soal menguji satu gagasan utama dan tidak bergantung pada soal lain.
2. Tingkat kesulitan mengikuti penalaran levelnya:
   - FND (Foundation): definisi, simbol, prosedur langsung satu langkah.
   - APP (Application): soal rutin bervariasi dan soal konteks sederhana.
   - ADV (Advanced): penalaran multilangkah, perbandingan strategi, atau analisis kesalahan.
3. Untuk `pilihan_ganda`: buat 4-5 opsi (`- [ ]` dan tepat satu `- [x]`), pengecoh harus mencerminkan kesalahan konsep atau hitung yang umum terjadi, panjang opsi seimbang, hindari "semua benar/salah", dan acak letak kunci jawaban.
4. Untuk `pilihan_ganda_kompleks`: buat 4-5 pernyataan yang tegas benar/salah (`- [x]` bisa lebih dari satu), cantumkan petunjuk "Pilih semua pernyataan yang benar." pada soal.
5. Untuk `isian`: nyatakan bentuk jawaban yang diminta (bilangan bulat, desimal, pecahan, atau bentuk pangkat/akar). Jika ada lebih dari satu nilai yang dicari, pisahkan ke baris `kotak:` berurutan; pisahkan jawaban alternatif setara dengan `||` (mis. `1/2 || 0,5`).
6. Setiap soal wajib memiliki `> pembahasan:` langkah demi langkah yang menjelaskan alasan tiap langkah, serta 1-3 `tag` huruf kecil bertanda hubung.

Ketentuan notasi:
- Rumus memakai `$...$` atau `$$...$$`, pecahan `\frac{a}{b}`, logaritma `{}^{b}\log(x)`, tanpa tag HTML.

Keluarkan HANYA dalam format Nala-MD berikut (mulai dari `# unit: {KODE}`):
## soal | level: {LEVEL} | tipe: {TIPE} | tag: tag-satu, tag-dua
```
