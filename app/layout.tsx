import type { Metadata } from 'next';
import { Bricolage_Grotesque } from 'next/font/google';
import localFont from 'next/font/local';
import { cookies } from 'next/headers';
import { parseThemePreference, THEME_COOKIE_NAME } from '@/lib/theme/preference';
import './globals.css';

const bricolageGrotesque = Bricolage_Grotesque({
  subsets: ['latin'],
  weight: ['600', '700', '800'],
  variable: '--font-heading',
  display: 'swap',
});

const atkinsonHyperlegibleNext = localFont({
  src: [
    {
      path: './fonts/atkinson-hyperlegible-next-400.woff2',
      weight: '400',
      style: 'normal',
    },
    {
      path: './fonts/atkinson-hyperlegible-next-600.woff2',
      weight: '600',
      style: 'normal',
    },
    {
      path: './fonts/atkinson-hyperlegible-next-700.woff2',
      weight: '700',
      style: 'normal',
    },
  ],
  variable: '--font-body',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Nalamatika — Belajar matematika SMA selangkah demi selangkah',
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
      data-theme={themePref === 'system' ? undefined : themePref}
      className={`${bricolageGrotesque.variable} ${atkinsonHyperlegibleNext.variable}`}
    >
      <body className="min-h-dvh antialiased">
        <a
          href="#konten-utama"
          className="pointer-events-none fixed top-3 left-3 z-50 inline-flex min-h-[44px] -translate-y-24 items-center rounded-[12px] bg-[var(--forest)] px-4 py-2 text-sm font-semibold text-[var(--on-forest)] opacity-0 focus:pointer-events-auto focus:translate-y-0 focus:opacity-100"
        >
          Lewati ke konten utama
        </a>
        {children}
      </body>
    </html>
  );
}
