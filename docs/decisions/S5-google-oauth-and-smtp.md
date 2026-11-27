# ADR-S5: Google OAuth Consent Screen dan Konfigurasi Custom SMTP

- **Status:** Diputuskan (M0 Spike S5)
- **Rujukan:** `PRD.md` bagian 2 (`K-04`), bagian 5.1 (`FR-AUTH-1`), bagian 16 (`S5`).

## Konteks

- `FR-AUTH-1` mewajibkan login email+kata sandi (dengan verifikasi email aktif) dan opsi Google OAuth melalui Supabase Auth.
- SMTP bawaan Supabase hanya mengirim ke anggota organisasi `Dem Minerva` dengan batas sangat rendah, sehingga gagal saat diuji atau dipakai siswa/guru nyata.
- Google OAuth dalam status _Testing_ hanya mengizinkan maksimal 100 email uji yang didaftarkan manual dan memunculkan layar peringatan "Google hasn't verified this app".

## Keputusan

1. **Google OAuth (Google Auth Platform + Supabase Auth PKCE):**
   - **Tipe audiens:** _External_ dengan status publikasi **Production** (bukan _Testing_) agar siswa di luar organisasi dapat masuk tanpa daftar putih manual.
   - **Cakupan (Scopes) minimal:** hanya non-sensitif `openid`, `.../auth/userinfo.email`, dan `.../auth/userinfo.profile`. Karena hanya meminta scope dasar (tanpa Drive/Classroom/Gmail), aplikasi **tidak memerlukan verifikasi keamanan berbayar Google** dan terhindar dari peringatan akses sensitif.
   - **Branding:** isi nama aplikasi ("Nalamatika"), logo resmi, tautan beranda, dan tautan `/kebijakan-privasi` (disiapkan sebelum peluncuran M9) agar verifikasi merek Google berjalan cepat dan layar persetujuan dipercaya siswa/orang tua.
   - **Authorized Redirect URIs:**
     - Dev lokal: `http://127.0.0.1:54321/auth/v1/callback`
     - Dev cloud (`nalamatika-dev`): `https://uuvhppodbsdwdqgcdqew.supabase.co/auth/v1/callback`
     - Prod cloud (`nalamatika-prod`): `https://kjdzpyntiwvuslwtfwyp.supabase.co/auth/v1/callback`
   - **Alur SSR Next.js:** memakai `@supabase/ssr` PKCE (`app/auth/callback/route.ts` di M2) yang memvalidasi parameter `next` hanya untuk path internal (mencegah open redirect).

2. **Email Verifikasi & Custom SMTP:**
   - **Pengembangan lokal (`supabase start`):** memakai **Mailpit** bawaan Supabase CLI (`http://127.0.0.1:54324`) tanpa batas pengiriman per jam dan tanpa keluar jaringan.
   - **Cloud (`nalamatika-dev` & `nalamatika-prod`):** mengaktifkan **Custom SMTP** menggunakan layanan tingkat gratis **Resend** (`smtp.resend.com`, port `465` atau `587`, username `resend`, password API key Resend) pada domain pengirim terverifikasi (DKIM/SPF) dengan tingkat batas aman (`rate_limits`). Konfigurasi kredensial SMTP dilakukan developer melalui Dashboard Supabase → Authentication → SMTP Settings (tidak disimpan di Git).
