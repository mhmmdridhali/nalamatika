# ADR-S1: Pemisahan Keypad Rumus Visual Siswa dan Editor Konten Guru

- **Status:** Diputuskan (M0 Spike S1)
- **Rujukan:** `PRD.md` bagian 5.5 (`FR-GRD-6`), bagian 5.9 (`FR-CMS-4`), bagian 9.1, bagian 16 (`S1`); `Design.md` bagian 4 & 4.1; `Spec.md` bagian 8.2.

## Konteks

Nalamatika menjaga Design System tetap ramping, namun menginginkan UI/UX yang lengkap, interaktif, dan nyaman dengan dua kebutuhan input matematika yang berbeda:

1. **Siswa pada sesi soal (`S3`, HP/tablet):** membutuhkan keypad matematika visual yang ringan, cepat dimuat di jaringan seluler, bebas konflik keyboard bawaan HP (`inputmode="none"` dengan tombol alih ke keyboard sistem), kaya _micro-interactions_, dan menghasilkan string kanonik deterministik untuk penilai server (`lib/grading`).
2. **Guru pada editor materi & soal (`G6`/`G7`, rute `/guru/konten/*`):** tidak boleh melihat atau mengetik LaTeX mentah, namun harus dapat menyusun blok materi terstruktur (skema 9.1) dan mengetik rumus visual (pecahan bertumpuk, akar, pangkat, logaritma berbasis superskrip depan).

## Keputusan

1. **Keypad rumus visual siswa (`S3`) — Komponen kanonik ringan kustom (`< 5 KB`) + KaTeX:**
   - Dibangun sebagai komponen React kustom tanpa dependensi editor pihak ketiga (bebas overhead MathLive pada halaman sesi siswa), muncul sebagai _sheet bawah_ interaktif (±40% layar HP, `inputmode="none"`, dengan tombol **"Papan ketik"** untuk beralih ke keyboard sistem bila dibutuhkan) dan transisi halus yang menghormati `prefers-reduced-motion`.
   - Kisi 5 kolom tombol sentuh 48px menyesuaikan tipe kotak (`number` vs `expression`): `0–9`, `,`, `−`, `+`, `×`, `÷`, `( )`, pecahan bertumpuk, akar, pangkat, `π`, `log`, panah kiri/kanan antar-slot, hapus, dan **Cek**.
   - Output keypad adalah format kanonik: `a/b`, `sqrt(x)`, `nthroot(n, x)`, `x^n`, `pi`, `log(x)`, `log_b(x)` (`FR-GRD-6`).
   - Konverter deterministik `canonicalToLatex()` di `lib/math/canonical.ts` (~4,3 KB, teruji di M0) mengubah string kanonik ke LaTeX baku untuk pratinjau KaTeX siswa, khususnya memaksa grup kosong `{}^{b}\log(x)` (termasuk basis majemuk seperti `log_(2^2)(8)` → `{}^{2^{2}}\log(8)`) sesuai `Spec.md` 8.2.

2. **Editor konten & rumus guru (`/guru/konten/*`) — TipTap + MathLive (lazy-loaded):**
   - Dimuat hanya secara dinamis (`next/dynamic`, `ssr: false`) di rute `/guru/konten/*` sehingga JS awal halaman publik dan siswa tetap ringan (`< ~150 KB gzip`).
   - **Editor blok:** TipTap (ProseMirror) dikonfigurasi ketat hanya untuk node skema 9.1 (`heading` H2/H3, `paragraph`, `list`, `math_block`, `image`, `callout`, `example`, `table`, `widget`, `divider`, inline `text` dan `math`) dengan adaptor dua arah antara dokumen editor dan JSON berversi `content_schema_version = 1`. Tidak ada node HTML mentah.
   - **Editor rumus visual:** MathLive `<math-field>` dipakai khusus di modal/sheet sisip rumus guru dengan tata letak virtual keyboard kustom yang menyisipkan template visual (`\frac{#@}{#?}`, `\sqrt{#0}`, `#@^{#?}`, `{}^{#?}\log(#0)`) sehingga guru menyunting secara visual tanpa melihat kode LaTeX.

## Audit Pola Notasi Abstrak Arsip Legacy (`K-14` Aman)

Audit pola notasi terhadap `legacy/ImportX.js` (27 materi, 221 soal) dan `legacy/EkspoLog.html` (48 soal) memastikan:

1. Seluruh konstruksi notasi lama (`\frac`, `\sqrt`, `\sqrt[n]{...}`, `{}^{b}\log(x)`, `\begin{cases}`, trigonometri, pertidaksamaan, nilai mutlak, huruf Yunani) terdukung langsung oleh KaTeX.
2. 28 soal isian lama bernilai koma dimigrasikan ke `short_answer` multi-kotak berurutan (`fields[]`) sehingga tanda `,` pada keypad tetap murni sebagai pemisah desimal Indonesia; 25 soal kombinasi huruf a–e dimigrasikan ke `mcq_complex`.
3. Karena pangkat pecahan (`2^(1/2)`) dan pecahan dengan akar sering muncul, keypad 5-kolom siswa pada M4 mendukung tombol panah kiri/kanan untuk melompat antar-slot template serta tombol alih **"Papan ketik"** untuk huruf variabel (`x`, `y`) atau simbol lain.

## Konsekuensi

- Halaman publik dan sesi siswa tetap cepat dan tidak mengunduh bundel TipTap maupun MathLive.
- Format simpan konten di database tetap 100% milik aplikasi (JSON skema 9.1 + LaTeX baku di node `math`/`math_block`), sehingga UI/UX interaktif kaya fitur tanpa mengorbankan portabilitas data.
