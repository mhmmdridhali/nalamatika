# ADR-S5: Google OAuth Aktif (1 Proyek) dan Bebas Setup SMTP di Pengembangan

- **Status:** Diputuskan (M0 Spike S5)
- **Rujukan:** `PRD.md` bagian 2 (`K-04`), bagian 5.1 (`FR-AUTH-1`), bagian 16 (`S5`).

## Konteks

- `FR-AUTH-1` mendukung login **Google OAuth** (kemudahan akses 1-ketukan siswa & guru) dan login email+kata sandi melalui Supabase Auth.
- Setup Custom SMTP (Resend/Brevo + verifikasi DNS/domain) sering menjadi hambatan tidak perlu di fase awal pengembangan (`M0`–`M8`), sedangkan dengan konsolidasi ke **1 proyek Supabase (`nalamatika-prod`)**, Google OAuth cukup dikonfigurasi **1 kali** saja dengan 1 callback URI.

## Keputusan

1. **Google OAuth aktif sejak awal (1 Proyek `nalamatika-prod`):**
   - Di Google Auth Platform, cukup daftarkan **1 callback URI cloud**:
     `https://kjdzpyntiwvuslwtfwyp.supabase.co/auth/v1/callback`
     _(plus `http://127.0.0.1:54321/auth/v1/callback` bila sewaktu-waktu menguji lokal dengan CLI)_.
   - **Cakupan (Scopes) minimal:** hanya non-sensitif `openid`, `.../auth/userinfo.email`, dan `.../auth/userinfo.profile` (tanpa verifikasi keamanan berbayar Google).
   - Pada `M0`/`M2`, status audiens boleh _Testing_ (email developer & guru) atau langsung _External / Production_ setelah `/kebijakan-privasi` siap di `M9`.
   - Alur SSR Next.js memakai `@supabase/ssr` PKCE (`app/auth/callback/route.ts` di `M2`) dengan validasi parameter `next` hanya path internal.

2. **Email+kata sandi tanpa blocker Custom SMTP (`M0`–`M8`):**
   - Pada Dashboard Supabase `nalamatika-prod` (_Authentication → Providers → Email_), matikan sementara opsi **Confirm email** selama fase pembangunan `M0`–`M8` agar pengujian akun email+password di `M2`–`M8` berjalan instan tanpa setup SMTP/domain.
   - Evaluasi **Custom SMTP** baru dilakukan di **`M9`** sebelum peluncuran ke siswa nyata (hanya jika pendaftaran email+kata sandi publik dibuka dengan verifikasi email).
