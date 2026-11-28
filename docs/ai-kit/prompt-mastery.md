# Petunjuk C — Menyusun Tantangan Mastery (`MST`)

Setiap unit pada level **Mastery** wajib memuat minimal **1 soal otomatis** (`isian` multilangkah atau `pilihan_ganda_kompleks`) dan disarankan **1–2 tugas `uraian`** dengan rubrik 3 tingkat.

```text
Buat tantangan level Mastery (MST) untuk unit {KODE} "{JUDUL}" yang mencakup subtopik: {SUBTOPIK}.

Komposisi soal yang wajib dibuat:
1. Buat 2 soal otomatis (`isian` multilangkah atau `pilihan_ganda_kompleks`) yang menguji pemodelan masalah nyata, generalisasi pola, atau keterkaitan lintas konsep.
2. Buat 1-2 tugas `uraian` berupa masalah terbuka atau evaluasi argumen matematis, dilengkapi rubrik 3 tingkat:
   - `1:` Belum tepat
   - `2:` Memadai
   - `3:` Baik

Ketentuan format Nala-MD:
- Awali dokumen dengan `# unit: {KODE}`.
- Setiap soal otomatis memakai `## soal | level: MST | tipe: isian` atau `pilihan_ganda_kompleks`, lengkap dengan `tag:`, opsi/kotak, dan `> pembahasan:`.
- Setiap soal uraian memakai `## soal | level: MST | tipe: uraian | tag: ...`, lalu akhiri dengan:
  > rubrik:
  > 1: (ciri jawaban belum tepat)
  > 2: (ciri jawaban memadai)
  > 3: (ciri jawaban baik)
- Rumus memakai `$...$` atau `$$...$$`, pecahan `\frac{a}{b}`, logaritma `{}^{b}\log(x)`, tanpa tag HTML.

Keluarkan HANYA teks format Nala-MD yang siap divalidasi.
```
