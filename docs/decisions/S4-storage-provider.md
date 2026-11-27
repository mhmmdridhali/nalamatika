# ADR-S4: Penyimpanan Aset (`StorageProvider`) — Supabase Storage vs Cloudflare R2

- **Status:** Diputuskan (M0 Spike S4)
- **Rujukan:** `PRD.md` bagian 2 (`K-03`), bagian 6, bagian 8, bagian 16 (`S4`).

## Konteks

Nalamatika membutuhkan penyimpanan gambar pendukung materi dan soal (diagram, grafik, foto soal). Sesuai keputusan terkunci `K-03`, Rilis 1 memakai Supabase Storage terlebih dahulu, namun kode aplikasi tidak boleh terikat erat pada SDK penyimpanan agar dapat dipindah ke Cloudflare R2 bila batas paket gratis Supabase Storage (1 GB total organisasi, egress 5 GB) mulai terasa.

## Keputusan

1. **Supabase Storage cukup untuk Rilis 1:**
   - Konten Rilis 1 berupa teks terstruktur, rumus KaTeX, dan SVG inline; hanya gambar tambahan yang diunggah ke bucket Storage (batas 2 MB per berkas). Dengan estimasi rata-rata 150 KB per gambar, kuota 1 GB mampu menampung ribuan gambar jauh melampaui kebutuhan Kelas X–XII.

2. **Abstraksi `StorageProvider` (`lib/storage/provider.ts`):**
   - Seluruh operasi unggah, baca URL, dan hapus aset wajib melalui antarmuka `StorageProvider`:
     - `put({ bucket, path, data, contentType, upsert })`
     - `getPublicUrl(bucket, path)`
     - `getSignedUrl(bucket, path, expiresInSeconds)`
     - `remove(bucket, paths)`
   - Implementasi awal `SupabaseStorageProvider` berada di `lib/storage/provider.ts` (`server-only`), menggunakan klien admin setelah Route Handler/Server Action memvalidasi sesi, peran (`can_edit_content`), MIME (`image/png`, `image/jpeg`, `image/webp`, tanpa SVG mentah yang tidak disanitasi), dan ukuran `<= 2 MB`.
   - Metadata aset dicatat di tabel `media_assets` dengan kolom `provider` (`'supabase' | 'r2'`), sehingga aset lama dan baru dapat berdampingan bila suatu saat bermigrasi ke `R2StorageProvider`.
