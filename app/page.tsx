import Link from 'next/link';
import { ArrowRight, BookOpen, Layers, MessageSquare, TrendingUp } from 'lucide-react';
import { HeroNalaMascot } from '@/components/public/hero-nala-mascot';
import { InteractiveCatalog } from '@/components/public/interactive-catalog';
import { InteractiveLevels } from '@/components/public/interactive-levels';
import { PublicFooter } from '@/components/public/public-footer';
import { PublicHeader } from '@/components/public/public-header';
import { PublicWidgetTeaser } from '@/components/public/public-widget-teaser';
import { TeacherParentShowcase } from '@/components/public/teacher-parent-showcase';
import { BabDivider } from '@/components/ui/bab-divider';
import { getDefaultRouteForRole } from '@/lib/auth/redirect';
import { APP_COPY } from '@/lib/config/copy';
import { getCurrentUserContext } from '@/lib/server/auth';
import { listPublicPublishedUnits } from '@/lib/server/public-content-service';
import { getSupabasePublicConfig } from '@/lib/supabase/env';

const LEARNING_STEPS = [
  {
    num: '01',
    title: 'Baca ringkasan bab',
    body: 'Mulai dari konsep inti dan contoh soal dengan langkah yang urut.',
    icon: BookOpen,
  },
  {
    num: '02',
    title: 'Latihan dari Level 1',
    body: 'Kerjakan soal singkat sesuai tingkat kemampuan, lalu buka level berikutnya.',
    icon: Layers,
  },
  {
    num: '03',
    title: 'Cek pembahasan soal',
    body: 'Setiap jawaban salah langsung diikuti cara penyelesaian yang bisa dipelajari.',
    icon: MessageSquare,
  },
  {
    num: '04',
    title: 'Pantau bareng guru',
    body: 'Guru menilai jawaban uraian dan mencatat topik yang masih perlu diulang.',
    icon: TrendingUp,
  },
] as const;

function HeroDriftBand() {
  return (
    <div className="relative flex h-full w-1/2 items-start justify-around select-none">
      {/* Awan lembut 1 */}
      <svg
        width="136"
        height="58"
        viewBox="0 0 136 58"
        fill="none"
        className="mt-8 opacity-70"
        aria-hidden="true"
      >
        <path
          d="M24 48H110C121 48 128 40 128 31C128 22 121 15 111 15C108 6 98 2 88 4C81 5 75 9 71 14C65 9 54 9 47 15C38 14 29 20 27 29C18 30 12 36 12 42C12 45.5 17 48 24 48Z"
          fill="var(--surface)"
        />
      </svg>

      {/* Simbol matematika pudar */}
      <span className="font-display mt-20 text-3xl font-bold text-[var(--forest)] opacity-15">
        π
      </span>

      {/* Awan lembut 2 */}
      <svg
        width="104"
        height="46"
        viewBox="0 0 104 46"
        fill="none"
        className="mt-24 opacity-60"
        aria-hidden="true"
      >
        <path
          d="M18 38H84C92 38 98 32 98 25C98 18 92 13 84 13C80 5 70 2 61 5C55 2 45 4 41 10C33 10 26 15 24 22C16 23 11 28 11 33C11 36 14 38 18 38Z"
          fill="var(--surface)"
        />
      </svg>

      <span className="font-display mt-14 text-2xl font-bold text-[var(--forest)] opacity-15">
        ∑
      </span>

      <span className="font-display mt-28 text-3xl font-bold text-[var(--forest)] opacity-15">
        √x
      </span>

      {/* Awan lembut 3 */}
      <svg
        width="120"
        height="52"
        viewBox="0 0 120 52"
        fill="none"
        className="mt-10 opacity-65"
        aria-hidden="true"
      >
        <path
          d="M20 43H98C107 43 113 37 113 29C113 21 107 15 98 15C94 7 84 3 74 5C68 6 63 10 60 15C53 10 43 11 38 17C30 17 23 22 21 29C14 30 10 34 10 38C10 41 14 43 20 43Z"
          fill="var(--surface)"
        />
      </svg>

      <span className="font-display mt-18 text-2xl font-bold text-[var(--forest)] opacity-15">
        Δ
      </span>
    </div>
  );
}

function parseGradeParam(raw?: string): 10 | 11 | 12 | undefined {
  if (raw === '10' || raw?.toUpperCase() === 'X') return 10;
  if (raw === '11' || raw?.toUpperCase() === 'XI') return 11;
  if (raw === '12' || raw?.toUpperCase() === 'XII') return 12;
  return undefined;
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ kelas?: string }>;
}) {
  const [{ kelas }, user, publicUnits] = await Promise.all([
    searchParams,
    getSupabasePublicConfig() ? getCurrentUserContext().catch(() => null) : Promise.resolve(null),
    listPublicPublishedUnits().catch(() => []),
  ]);

  const initialGrade = parseGradeParam(kelas);
  const isSignedIn = Boolean(user && user.isActive);
  const authHref = isSignedIn && user ? getDefaultRouteForRole(user.role) : '/masuk';
  const authLabel = isSignedIn ? APP_COPY.nav.goToWorkspace : 'Masuk dengan Akun';

  return (
    <div className="min-h-dvh bg-[var(--paper)] text-[var(--ink)]">
      <PublicHeader />

      <main id="konten-utama">
        {/* 1. Hero Section terbuka (inspirasi deepalipathe.com/landing/) */}
        <section
          id="beranda"
          aria-labelledby="hero-title"
          className="nala-hero-atmosphere relative scroll-mt-16 overflow-hidden border-b border-[var(--line)]"
        >
          {/* Lapisan kisi berpetak pudar */}
          <div className="nala-hero-grid pointer-events-none absolute inset-0" aria-hidden="true" />

          {/* Lapisan awan & simbol matematika mengalir pelan */}
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-[260px] overflow-hidden"
            aria-hidden="true"
          >
            <div className="animate-nala-drift flex h-full w-[200%]">
              <HeroDriftBand />
              <HeroDriftBand />
            </div>
          </div>

          <div className="relative z-10 mx-auto grid w-full max-w-[1152px] grid-cols-1 items-center gap-8 px-4 pt-24 pb-12 sm:px-6 sm:pt-28 lg:grid-cols-12 lg:pt-32 lg:pb-18">
            {/* Kolom Kiri: Judul Hero Dual-Tone + Tagline Ringkas */}
            <div className="space-y-6 lg:col-span-7">
              <span className="inline-flex items-center gap-2 rounded-full border border-[var(--forest-soft)] bg-[var(--surface)]/90 px-3.5 py-1.5 text-xs font-bold tracking-wide text-[var(--forest)] uppercase shadow-[var(--shadow-sm)] backdrop-blur-xs">
                Matematika SMA · Kelas X, XI, XII
              </span>

              <h1
                id="hero-title"
                className="font-display text-[42px] leading-[1.04] font-extrabold tracking-tight sm:text-[58px]"
              >
                <span className="text-[var(--ink)]">Nala</span>
                <span className="text-[var(--forest)]">Matika</span>
                <span className="mt-2 block text-[26px] leading-[1.18] font-bold text-[var(--ink)] sm:text-[34px]">
                  {APP_COPY.tagline}
                </span>
              </h1>

              <p className="max-w-[52ch] text-base leading-[1.65] text-[var(--ink-muted)] sm:text-lg">
                Baca ringkasan materi, latih pemahamanmu bertahap per bab, dan pelajari
                pembahasannya langkah demi langkah.
              </p>

              <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center">
                <Link
                  href="#katalog"
                  className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-[12px] border border-transparent border-b-2 border-b-[var(--forest-press)] bg-[var(--forest)] px-6 py-3 text-base font-semibold whitespace-nowrap text-[var(--on-forest)] transition-all duration-150 hover:brightness-95 active:translate-y-[1px]"
                >
                  <span>Lihat Katalog Bab</span>
                  <ArrowRight size={18} strokeWidth={2} aria-hidden="true" />
                </Link>

                <Link
                  href={authHref}
                  className="inline-flex min-h-[48px] shrink-0 items-center justify-center rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-5 py-3 text-base font-semibold whitespace-nowrap text-[var(--ink)] transition-colors duration-150 hover:bg-[var(--forest-soft)] active:translate-y-[1px]"
                >
                  {authLabel}
                </Link>
              </div>

              <p className="text-xs font-medium text-[var(--ink-muted)]">
                Materi terbuka gratis · Latihan soal terhubung ke guru pembimbing
              </p>
            </div>

            {/* Kolom Kanan: Maskot Nala Desktop Interaktif (tersembunyi di mobile) */}
            <div className="lg:col-span-5">
              <HeroNalaMascot />
            </div>
          </div>
        </section>

        {/* 2. Cara Belajar */}
        <section
          id="cara-belajar"
          aria-labelledby="cara-belajar-heading"
          className="scroll-mt-24 border-b border-[var(--line)] bg-[var(--surface)]"
        >
          <div className="mx-auto w-full max-w-[1152px] space-y-6 px-4 py-12 sm:px-6 lg:py-14">
            <BabDivider
              headingId="cara-belajar-heading"
              label="Cara Belajar"
              title="Alur belajar yang jelas di tiap bab"
              subtitle="Kamu tahu harus mulai dari mana dan apa yang perlu dilatih berikutnya."
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {LEARNING_STEPS.map((step) => {
                const Icon = step.icon;
                return (
                  <article
                    key={step.num}
                    className="flex flex-col gap-3 rounded-[20px] border border-[var(--line)] bg-[var(--paper)] p-5 transition-all duration-200 ease-[var(--ease-out)] hover:-translate-y-0.5 hover:border-[var(--forest)]"
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-[12px] bg-[var(--forest-soft)] text-[var(--forest)]">
                        <Icon size={20} strokeWidth={1.85} aria-hidden="true" />
                      </span>
                      <span className="tabular-nums font-display text-sm font-extrabold text-[var(--ink-muted)]">
                        {step.num}
                      </span>
                    </div>
                    <h3 className="font-display text-base font-bold text-[var(--ink)]">
                      {step.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-[var(--ink-muted)]">{step.body}</p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* 3. Empat Level Penguasaan (Tinggi Kiri & Kanan Simetris Statis) */}
        <section
          id="level-penguasaan"
          aria-labelledby="levels-heading"
          className="scroll-mt-24 border-b border-[var(--line)] bg-[var(--paper)]"
        >
          <div className="mx-auto w-full max-w-[1152px] space-y-6 px-4 py-12 sm:px-6 lg:py-14">
            <BabDivider
              headingId="levels-heading"
              label="4 Level Penguasaan"
              title="Naik tingkat pelan-pelan, tidak langsung susah"
              subtitle="Setiap bab punya empat level. Capai skor minimal 70% untuk membuka level berikutnya."
            />

            <InteractiveLevels />
          </div>
        </section>

        {/* 4. Katalog Bab Interaktif */}
        <section
          id="katalog"
          aria-labelledby="catalog-heading"
          className="scroll-mt-24 border-b border-[var(--line)] bg-[var(--surface)]"
        >
          <div className="mx-auto w-full max-w-[1152px] space-y-6 px-4 py-12 sm:px-6 lg:py-14">
            <BabDivider
              headingId="catalog-heading"
              label="Katalog Bab"
              title="Pilih kelas dan langsung baca materinya"
              subtitle="Materi dan contoh soal di bawah ini bisa dibaca gratis tanpa login."
            />

            <InteractiveCatalog units={publicUnits} initialGrade={initialGrade} />
          </div>
        </section>

        {/* 5. Teaser Pustaka Widget Interaktif */}
        <section
          id="widget-unggulan"
          aria-labelledby="widget-teaser-heading"
          className="scroll-mt-24 border-b border-[var(--line)] bg-[var(--paper)]"
        >
          <div className="mx-auto w-full max-w-[1152px] space-y-6 px-4 py-12 sm:px-6 lg:py-14">
            <BabDivider
              headingId="widget-teaser-heading"
              label={APP_COPY.publicWidgets.teaserLabel}
              title={APP_COPY.publicWidgets.teaserTitle}
              subtitle={APP_COPY.publicWidgets.teaserSubtitle}
            />

            <PublicWidgetTeaser />
          </div>
        </section>

        {/* 6. Untuk Guru & Orang Tua (Product Preview 2-Tab Anti-Slop) */}
        <section
          aria-labelledby="guru-ortu-heading"
          className="border-b border-[var(--line)] bg-[var(--surface)]"
        >
          <div className="mx-auto w-full max-w-[1152px] space-y-7 px-4 py-12 sm:px-6 lg:py-14">
            <BabDivider
              headingId="guru-ortu-heading"
              label="Untuk Guru & Orang Tua"
              title="Pantau perkembangan belajar tanpa ribet"
              subtitle="Satu tempat untuk memberi kode kelas, menilai uraian, dan membagikan laporan PDF."
            />

            <TeacherParentShowcase />
          </div>
        </section>

        {/* 7. CTA Penutup */}
        <section className="bg-[var(--forest)] text-[var(--on-forest)]">
          <div className="mx-auto flex w-full max-w-[1152px] flex-col items-start justify-between gap-6 px-4 py-12 sm:px-6 lg:flex-row lg:items-center">
            <div className="space-y-1.5">
              <h2 className="font-display text-2xl font-extrabold sm:text-3xl">
                Siap mulai belajar hari ini?
              </h2>
              <p className="max-w-[54ch] text-sm opacity-90 sm:text-base">
                Baca materi terbuka dari katalog atau masuk dengan akun siswa untuk mengerjakan kuis
                bertahap.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                href={authHref}
                className="inline-flex min-h-[48px] items-center justify-center rounded-[12px] bg-[var(--gold)] px-6 py-3 text-base font-bold text-[var(--on-gold)] transition-transform duration-150 hover:brightness-95 active:scale-[0.98]"
              >
                {isSignedIn ? APP_COPY.nav.goToWorkspace : 'Masuk / Daftar'}
              </Link>
              <Link
                href="#katalog"
                className="inline-flex min-h-[48px] items-center justify-center rounded-[12px] border border-current/35 px-5 py-3 text-base font-semibold text-[var(--on-forest)] transition-colors hover:bg-black/10"
              >
                Lihat Katalog Bab
              </Link>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
