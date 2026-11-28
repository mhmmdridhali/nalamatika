# Spesifikasi Format Nala-MD (v1)

**Nala-MD** adalah format teks terstruktur untuk menuliskan satu unit belajar beserta aktivitas dan soal dalam satu berkas teks biasa.

## 1. Kepala unit

Setiap dokumen diawali dengan kode unit dan metadata singkat (opsional):

```markdown
# unit: X-02

judul: Logaritma
kelas: 10
ringkasan: Pengertian logaritma, hubungan eksponen-logaritma, sifat dasar, dan penerapannya.
menit: 45
tujuan:

- Menjelaskan hubungan antara bentuk pangkat dan logaritma.
- Menggunakan sifat logaritma untuk menyederhanakan operasi.
```

## 2. Blok aktivitas materi (`## materi:`, `## contoh:`, `## refleksi:`)

Setiap bagian aktivitas diawali baris `##` dan dapat menyertakan atribut opsional setelah tanda `|`:

- `## materi: Judul Bagian | subtopik: X-02.01 | menit: 12`
- `## contoh: Judul Contoh | menit: 10`
- `## refleksi: Judul Refleksi | menit: 5`

Elemen isi yang didukung di dalam blok aktivitas:

- **Subjudul:** `### Judul Bagian`
- **Teks inline:** `**tebal**`, `*miring*`, dan rumus `$...$`
- **Rumus blok:** baris `$$ ... $$` (satu baris atau beberapa baris yang dibuka dan ditutup dengan `$$`)
- **Daftar:** `- butir` (tidak berurut) atau `1. butir` (berurut)
- **Catatan khusus:** `:::tip [Judul]`, `:::penting [Judul]`, atau `:::peringatan [Judul]`, ditutup dengan `:::`
- **Contoh terbimbing:**
  ```markdown
  :::contoh Menyederhanakan logaritma
  masalah: Hitung nilai ${}^{2}\log(32)$.
  langkah: Ubah $32$ menjadi bentuk pangkat basis $2$, yaitu $2^5$.
  alasan: Basis logaritma adalah $2$, sehingga bilangan pokok yang sama memudahkan penggunaan sifat dasar.
  langkah: Terapkan sifat ${}^{a}\log(a^n) = n$, sehingga ${}^{2}\log(2^5) = 5$.
  kesalahan: Mengalikan basis $2$ dengan $32$ atau membagi $32 \div 2 = 16$.
  perbaikan: Ingat bahwa ${}^{2}\log(32)$ menanyakan pangkat berapa yang membuat $2^p = 32$.
  :::
  ```
- **Tabel Markdown:** kolom dipisah `|` dengan baris pemisah `| --- | --- |`
- **Pemisah bagian:** `---`

## 3. Blok soal (`## soal | ...`)

Header soal wajib menyebutkan `level`, `tipe`, dan disarankan menyertakan `tag`:

```markdown
## soal | level: FND | tipe: pilihan_ganda | tag: definisi-logaritma
```

Atribut yang didukung:

- `level`: `FND`, `APP`, `ADV`, atau `MST`
- `tipe`:
  - `pilihan_ganda` (tepat satu opsi `[x]`)
  - `pilihan_ganda_kompleks` (satu atau lebih opsi `[x]`, opsional `parsial: ya`)
  - `isian` (memakai baris `kotak:`)
  - `uraian` (khusus `MST`, wajib menyertakan `> rubrik:`)
- `tag`: 1 sampai 3 tag huruf kecil dengan tanda hubung, dipisah koma
- `acak`: `ya` (default) atau `tidak`

### Pilihan ganda & pilihan ganda kompleks

```markdown
- [ ] Pilihan salah pertama
- [x] Pilihan benar
- [ ] Pilihan salah kedua

> pembahasan: Penjelasan langkah penyelesaian dan alasan mengapa pilihan benar tepat.
```

### Isian singkat (satu atau beberapa kotak berurutan)

Jangan menggabungkan dua nilai berbeda ke satu kotak dengan koma. Pisahkan ke beberapa baris `kotak:`. Alternatif jawaban yang setara dipisah dengan `||`.

```markdown
kotak: x | 3
kotak: y | 1/2 || 0,5

> pembahasan: Penjelasan langkah penyelesaian.
```

Untuk kotak isian berupa ekspresi atau teks, tambahkan penanda di ujung baris:
`kotak: bentuk | 2^5 | tipe: ekspresi` (`angka`, `teks`, atau `ekspresi`).

### Uraian (`MST`)

```markdown
> rubrik:
> 1: Belum tepat — jawaban belum menggunakan sifat logaritma atau kesimpulan keliru.
> 2: Memadai — langkah perhitungan benar, namun alasan pemilihan strategi belum ditulis lengkap.
> 3: Baik — seluruh langkah runtut, notasi benar, dan interpretasi hasil jelas.
```

## 4. Aturan notasi matematika

1. Pecahan selalu bertumpuk: `\frac{a}{b}`.
2. Akar memakai `\sqrt{x}` atau `\sqrt[n]{x}`.
3. Logaritma berbasis superskrip depan wajib memakai grup kosong `{}` di depan: `{}^{2}\log(8)` atau `{}^{b}\log(x)`.
4. Perkalian memakai `\times` atau `\cdot`, bukan huruf `x`.
5. Dilarang menulis tag HTML mentah seperti `<br>`, `<div>`, atau `<script>`.
