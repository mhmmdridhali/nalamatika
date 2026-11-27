# ADR-S2: Pemilihan Pustaka Generasi Laporan PDF

- **Status:** Diputuskan (M0 Spike S2)
- **Rujukan:** `PRD.md` bagian 5.8 (`FR-RPT`), bagian 11, bagian 16 (`S2`); `Design.md` bagian 11.

## Konteks

Laporan belajar siswa (`FR-RPT`) harus dibuat sesuai permintaan di server Vercel pada runtime **Node.js 24 LTS** (Route Handler `/api/laporan/[studentId]`), berformat **A4 portrait** dengan margin 18 mm, mendukung aksara Latin Indonesia, menampilkan **empat ikon vektor indikator penguasaan** yang identik dengan UI (`● ◆ ▲ ✦`) sehingga tetap terbaca hitam-putih, tanpa peramban tanpa kepala (Chromium), selesai jauh di bawah batas timeout default 300 detik, dan berukuran `< 500 KB`.

## Evaluasi Kandidat

| Kriteria                          | `@react-pdf/renderer` (v4.9.2)                                                  | `pdf-lib` (+ `@pdf-lib/fontkit`)                                                    |
| --------------------------------- | ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Pendekatan layout                 | Deklaratif JSX (`View`, `Text`, `Svg`), pembungkusan teks & pagination otomatis | Koordinat absolut manual (`drawText`, hitung tinggi baris dan jeda halaman sendiri) |
| Dukungan font TTF Latin Indonesia | `Font.register()` bawaan, mendukung subset TTF lokal di Node.js                 | Butuh `@pdf-lib/fontkit` terpisah dan kalkulasi lebar teks manual                   |
| Ikon SVG indikator                | Komponen `<Svg>`, `<Path>`, `<Circle>` bawaan                                   | Harus gambar jalur SVG per koordinat secara manual                                  |
| Kompatibilitas Next.js 16         | Sudah masuk daftar bawaan `serverExternalPackages` Next.js 16                   | Murni JS, namun butuh lebih banyak kode tata letak                                  |

## Hasil Benchmark Empiris (`scripts/spikes/bench-pdf.mjs`)

Diuji pada **Node.js `v24.13.0`** dengan dokumen A4 portrait lengkap (header, metadata siswa/guru, tabel 2 unit dengan 4 ikon SVG vektor indikator, daftar "Perlu diperkuat", rekomendasi unit, komentar orang tua, footer kerahasiaan, dan dua bobot font TTF tersemat `AtkinsonHyperlegibleNext-Regular.ttf` + `AtkinsonHyperlegibleNext-Bold.ttf`):

- **Waktu generasi (setelah warmup):** `51.1 ms`
- **Ukuran berkas PDF:** `18.1 KB` (`18,560 bytes`, jauh di bawah batas `< 500 KB`)
- **Penyematan font kustom:** `true` (aksara Latin Indonesia dan tanda baca seperti `–`, `·` tersemat penuh)

## Keputusan

Memilih **`@react-pdf/renderer`** sebagai pustaka pembangkit PDF laporan belajar di server (hanya diimpor pada Route Handler `/api/laporan/[studentId]` di M6, 0 KB di bundle klien). `pdf-lib` dicatat sebagai cadangan bila suatu saat diperlukan penggabungan PDF.
