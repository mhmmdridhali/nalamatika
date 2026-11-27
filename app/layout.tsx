import type { Metadata } from 'next';
import { Bricolage_Grotesque } from 'next/font/google';
import localFont from 'next/font/local';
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

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${bricolageGrotesque.variable} ${atkinsonHyperlegibleNext.variable}`}
    >
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
