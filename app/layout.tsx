import type { Metadata } from 'next';
import { Bricolage_Grotesque, Plus_Jakarta_Sans } from 'next/font/google';
import { cookies } from 'next/headers';
import { MotionProvider } from '@/components/ui/motion-provider';
import { ToastProvider } from '@/components/ui/toast-provider';
import { parseThemePreference, THEME_COOKIE_NAME } from '@/lib/theme/preference';
import './globals.css';

const bricolageGrotesque = Bricolage_Grotesque({
  subsets: ['latin'],
  weight: ['600', '700', '800'],
  variable: '--font-heading',
  display: 'swap',
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-body',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'NalaMatika — Bernalar dengan Matematika',
  description:
    'Platform pembelajaran matematika SMA/MA (Kelas X–XII) untuk belajar mandiri dan bimbingan belajar individu.',
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const cookieStore = await cookies();
  const themePref = parseThemePreference(cookieStore.get(THEME_COOKIE_NAME)?.value);

  return (
    <html
      lang="id"
      data-theme={themePref}
      className={`${bricolageGrotesque.variable} ${plusJakartaSans.variable}`}
    >
      <body className="min-h-dvh antialiased">
        <a
          href="#konten-utama"
          className="pointer-events-none fixed top-3 left-3 z-50 inline-flex min-h-[44px] -translate-y-24 items-center rounded-[12px] bg-[var(--forest)] px-4 py-2 text-sm font-semibold text-[var(--on-forest)] opacity-0 focus:pointer-events-auto focus:translate-y-0 focus:opacity-100"
        >
          Lewati ke konten utama
        </a>
        <MotionProvider>
          <ToastProvider>{children}</ToastProvider>
        </MotionProvider>
      </body>
    </html>
  );
}
