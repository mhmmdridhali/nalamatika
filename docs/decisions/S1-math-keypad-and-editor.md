# ADR-S1: Pemisahan Keypad Rumus Siswa dan Editor Konten Guru

- **Status:** Diputuskan (M0 Spike S1)
- **Rujukan:** `PRD.md` bagian 5.5 (`FR-GRD-6`), bagian 5.9 (`FR-CMS-4`), bagian 9.1, bagian 16 (`S1`); `Design.md` bagian 4 & 4.1; `Spec.md` bagian 8.2.

## Konteks

Nalamatika memiliki dua kebutuhan input matematika yang bertolak belakang:

1. **Siswa pada sesi soal (`S3`, HP/tablet):** membutuhkan papan ketik matematika ringan, cepat dimuat pada jaringan seluler, tidak memunculkan keyboard bawaan HP (`inputmode="none"`), dan menghasilkan string kanonik deterministik yang langsung cocok dengan mesin penilai server (`lib/grading`).
2. **Guru pada editor materi & soal (`G6`/`G7`, rute `/guru/konten/*`):** tidak boleh melihat atau mengetik LaTeX mentah, namun harus dapat menyusun blok materi terstruktur (skema 9.1) dan mengetik rumus visual (pecahan bertumpuk, akar, pangkat, logaritma berbasis superskrip depan).

## Keputusan

1. **Keypad siswa (`S3`) — Komponen kanonik ringan kustom (`< 5 KB`) + KaTeX:**
   - Dibangun sebagai komponen React kustom tanpa dependensi editor pihak ketiga (bebas overhead MathLive pada halaman sesi siswa).
   - Output keypad adalah format kanonik: `a/b`, `sqrt(x)`, `nthroot(n, x)`, `x^n`, `pi`, `log(x)`, `log_b(x)` (`FR-GRD-6`).
   - Konverter deterministik `canonicalToLatex()` di `lib/math/canonical.ts` mengubah string kanonik ke LaTeX baku untuk pratinjau KaTeX siswa, khususnya memaksa grup kosong `{}^{b}\log(x)` (termasuk basis majemuk seperti `log_(2^2)(8)` → `{}^{2^{2}}\log(8)`) sesuai `Spec.md` 8.2 agar KaTeX selalu merender basis logaritma di depan.
   - **Verifikasi M0:** PoC `lib/math/canonical.ts` berukuran ~4,3 KB (< 5 KB), dan seluruh kasus uji pada `lib/math/__tests__/canonical.test.ts` (termasuk `log(100)`, `log_2(8)`, `log_(2^2)(8)`, `log_(a+1)(x/2)`, `2^(1/2)`, `nthroot(3, 27)`, `(1+sqrt(5))/2`) terender bersih oleh `katex.renderToString(..., { throwOnError: true })`.

2. **Editor konten & rumus guru (`/guru/konten/*`) — TipTap + MathLive (lazy-loaded):**
   - Dimuat hanya secara dinamis (`next/dynamic`, `ssr: false`) di rute `/guru/konten/*` sehingga JS awal halaman publik dan siswa tetap ringan (`< ~150 KB gzip`).
   - **Editor blok:** TipTap (ProseMirror) dikonfigurasi ketat hanya untuk node skema 9.1 (`heading` H2/H3, `paragraph`, `list`, `math_block`, `image`, `callout`, `example`, `table`, `widget`, `divider`, inline `text` dan `math`) dengan adaptor dua arah antara dokumen editor dan JSON berversi `content_schema_version = 1`. Tidak ada node HTML mentah.
   - **Editor rumus visual:** MathLive `<math-field>` dipakai khusus di modal/sheet sisip rumus guru dengan tata letak virtual keyboard kustom yang menyisipkan template visual (`\frac{#@}{#?}`, `\sqrt{#0}`, `#@^{#?}`, `{}^{#?}\log(#0)`) sehingga guru menyunting secara visual tanpa melihat kode LaTeX.
   - **Rencana cadangan (mitigasi risiko PRD §16):** bila pada uji coba HP di M7 virtual keyboard MathLive kurang nyaman pada perangkat tertentu, tombol sisip template kanonik dapat langsung mengisi `<math-field>` atau fallback ke keypad kanonik yang sama dengan mode ekstensi LaTeX.

## Audit Pola Notasi Abstrak Arsip Legacy (`K-14` Aman)

Audit pola notasi dilakukan terhadap konstruksi abstrak pada arsip lokal `legacy/ImportX.js` (27 materi, 221 soal) dan `legacy/EkspoLog.html` (modul eksponen-logaritma, 48 soal) tanpa menyalin teks soal, opsi, atau kunci jawaban apa pun:

1. **Kompatibilitas KaTeX penuh:** seluruh konstruksi notasi yang ditemukan—pecahan & pecahan bersarang (`\frac`), akar kuadrat & akar pangkat-n (`\sqrt`, `\sqrt[n]{...}`), pangkat negatif/pecahan/majemuk, logaritma berbasis superskrip depan & basis majemuk, sistem persamaan `\begin{cases}`, enam fungsi trigonometri + derajat `^\circ`, operator pertidaksamaan (`\le`, `\ge`, `\neq`, `\infty`), nilai mutlak, serta huruf Yunani (`\alpha`, `\theta`, `\pi`)—terdukung langsung oleh KaTeX tanpa ekstensi tambahan.
2. **Keputusan multi-kotak untuk 28 soal tupel lama:** 28 soal isian lama menyimpan beberapa nilai terpisah koma; pada Nalamatika seluruhnya wajib dimigrasikan menjadi `short_answer` multi-kotak berurutan (`fields[]`) sehingga tanda `,` pada keypad tetap murni sebagai pemisah desimal Indonesia. (25 soal lain berformat kombinasi huruf a–e dimigrasikan ke `mcq_complex`).
3. **Navigasi kursor bersarang & tombol "Papan ketik" sistem:** karena pangkat pecahan (`2^(1/2)`) dan pecahan dengan akar sering muncul, keypad 5-kolom siswa pada M4 wajib mendukung tombol panah kiri/kanan untuk melompat antar-slot template (`a/b`, `x^n`, `sqrt`, `log_b`), sementara huruf variabel (`x`, `y`, `a`), trigonometri (`sin`, `cos`, `tan`), simbol pertidaksamaan, dan `nthroot(n, x)` tidak membebani kisi utama 5-kolom dan diakses melalui tombol alih **"Papan ketik"** ke keyboard sistem (atau disisipkan lewat perluasan kanonik di fase berikutnya bila dibutuhkan).

## Konsekuensi

- Halaman publik dan sesi siswa tidak pernah mengunduh bundel TipTap maupun MathLive.
- Format simpan konten di database tetap 100% milik aplikasi (JSON skema 9.1 + LaTeX baku di node `math`/`math_block`), sehingga pustaka editor dapat diganti di masa depan tanpa migrasi database.
