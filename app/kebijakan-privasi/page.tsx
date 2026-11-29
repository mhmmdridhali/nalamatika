import { cookies } from 'next/headers';
import { AuthHeader } from '@/components/auth/auth-header';
import { PublicFooter } from '@/components/public/public-footer';
import { BabDivider } from '@/components/ui/bab-divider';
import { APP_COPY } from '@/lib/config/copy';
import { parseThemePreference, THEME_COOKIE_NAME } from '@/lib/theme/preference';

const PRIVACY_TOC = [
  { id: 'data-minimal', number: '01', title: 'Data minimal yang dikumpulkan' },
  { id: 'perlindungan-anak', number: '02', title: 'Perlindungan siswa & peran guru' },
  { id: 'keamanan-sesi', number: '03', title: 'Keamanan akun, sesi & salinan data' },
  { id: 'hapus-data', number: '04', title: 'Penghapusan data & akun guru' },
] as const;

const PRIVACY_SUMMARY = [
  { label: 'Tanpa iklan & pelacak', value: 'Nol iklan atau analitik pihak ketiga' },
  { label: 'Isolasi data kelas', value: 'Terbuka hanya untuk guru pembimbingmu' },
  { label: 'Bantuan & privasi', value: APP_COPY.privacyPolicy.helpdeskName },
] as const;

export default async function KebijakanPrivasiPage() {
  const cookieStore = await cookies();
  const initialTheme = parseThemePreference(cookieStore.get(THEME_COOKIE_NAME)?.value);

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--paper)] text-[var(--ink)]">
      <AuthHeader initialTheme={initialTheme} />

      <main
        id="konten-utama"
        className="mx-auto w-full max-w-[1152px] flex-1 space-y-8 px-4 py-8 sm:px-6 lg:py-10"
      >
        <header className="rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-6 shadow-[var(--shadow-sm)] sm:p-8">
          <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
            <div className="space-y-2.5">
              <BabDivider label="Privasi & Keamanan" />
              <h1 className="font-display text-[28px] leading-[1.15] font-bold text-[var(--ink)] sm:text-[36px]">
                {APP_COPY.privacyPolicy.title}
              </h1>
              <p className="max-w-[66ch] text-base leading-[1.6] text-[var(--ink-muted)]">
                {APP_COPY.privacyPolicy.subtitle}
              </p>
            </div>
            <p className="inline-flex shrink-0 self-start rounded-[12px] border border-[var(--line)] bg-[var(--paper)] px-3.5 py-2 text-xs font-semibold text-[var(--ink-muted)] md:self-auto">
              {APP_COPY.privacyPolicy.updatedLabel}
            </p>
          </div>
        </header>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start lg:gap-8">
          <aside className="space-y-5 lg:sticky lg:top-24 lg:col-span-4">
            <nav
              aria-label="Daftar isi kebijakan privasi"
              className="rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5 shadow-[var(--shadow-sm)]"
            >
              <p className="mb-3 font-display text-xs font-bold tracking-wider text-[var(--ink-muted)] uppercase">
                Daftar isi
              </p>
              <ol className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-1">
                {PRIVACY_TOC.map((item) => (
                  <li key={item.id}>
                    <a
                      href={`#${item.id}`}
                      className="flex min-h-[44px] items-center gap-3 rounded-[12px] px-3 py-2 text-sm font-medium text-[var(--ink)] transition-colors hover:bg-[var(--forest-soft)] hover:text-[var(--forest)]"
                    >
                      <span className="font-mono text-xs font-bold text-[var(--forest)]">
                        {item.number}
                      </span>
                      <span className="leading-snug">{item.title}</span>
                    </a>
                  </li>
                ))}
              </ol>
            </nav>

            <section
              aria-label="Ringkasan kebijakan privasi"
              className="hidden rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5 shadow-[var(--shadow-sm)] lg:block"
            >
              <p className="mb-2 font-display text-xs font-bold tracking-wider text-[var(--ink-muted)] uppercase">
                Ringkasan cepat
              </p>
              <dl className="divide-y divide-[var(--line)]">
                {PRIVACY_SUMMARY.map((item) => (
                  <div key={item.label} className="py-3 first:pt-1 last:pb-1">
                    <dt className="text-xs font-semibold text-[var(--ink-muted)]">{item.label}</dt>
                    <dd className="mt-0.5 text-sm font-semibold text-[var(--ink)]">{item.value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          </aside>

          <article className="divide-y divide-[var(--line)] rounded-[20px] border border-[var(--line)] bg-[var(--surface)] px-6 py-2 shadow-[var(--shadow-sm)] sm:px-8 lg:col-span-8">
            <section
              id="data-minimal"
              aria-labelledby="heading-data-minimal"
              className="scroll-mt-24 space-y-3 py-6 sm:py-7"
            >
              <div className="flex items-baseline gap-3">
                <span className="font-mono text-sm font-bold text-[var(--forest)]">01</span>
                <h2
                  id="heading-data-minimal"
                  className="font-display text-xl font-bold text-[var(--ink)]"
                >
                  Data yang dikumpulkan secara minimal
                </h2>
              </div>
              <p className="text-base leading-[1.65] text-[var(--ink)]">
                Nalamatika hanya meminta nama lengkap, alamat email, dan catatan hasil latihan yang
                diperlukan untuk bimbingan belajar. Kami tidak memasang iklan, pelacak lintas situs,
                atau analitik pihak ketiga.
              </p>
              <ul className="list-disc space-y-2 pl-6 text-base leading-[1.6] text-[var(--ink)]">
                <li>
                  <strong>Akun dan hubungan guru:</strong> setiap siswa terhubung ke satu guru
                  pembimbing menggunakan kode guru unik.
                </li>
                <li>
                  <strong>Catatan latihan:</strong> skor sesi, jawaban latihan, hari belajar, dan
                  umpan balik uraian disimpan untuk membantu guru membimbing siswa.
                </li>
                <li>
                  <strong>Tanpa akses AI ke data siswa:</strong> penyusunan draf materi dengan AI
                  dilakukan di luar aplikasi dan tidak pernah menerima data pribadi siswa.
                </li>
              </ul>
            </section>

            <section
              id="perlindungan-anak"
              aria-labelledby="heading-perlindungan-anak"
              className="scroll-mt-24 space-y-3 py-6 sm:py-7"
            >
              <div className="flex items-baseline gap-3">
                <span className="font-mono text-sm font-bold text-[var(--forest)]">02</span>
                <h2
                  id="heading-perlindungan-anak"
                  className="font-display text-xl font-bold text-[var(--ink)]"
                >
                  Perlindungan siswa di bawah 18 tahun dan peran guru
                </h2>
              </div>
              <p className="text-base leading-[1.65] text-[var(--ink)]">
                Sebagian siswa SMA/MA berusia di bawah 18 tahun. Karena itu, guru pembimbing
                meninjau dan menyetujui kebijakan ini sebelum siswa memakai aplikasi.
              </p>
              <ul className="list-disc space-y-2 pl-6 text-base leading-[1.6] text-[var(--ink)]">
                <li>
                  <strong>Kepemilikan data:</strong> data belajar siswa berada di bawah tanggung
                  jawab guru pembimbingnya dan terisolasi di database sehingga siswa maupun guru
                  lain tidak dapat membukanya.
                </li>
                <li>
                  <strong>Tanpa papan peringkat:</strong> Nalamatika tidak menampilkan peringkat
                  publik antar-siswa.
                </li>
                <li>
                  <strong>Laporan belajar PDF:</strong> guru mengunduh ringkasan perkembangan untuk
                  disampaikan langsung kepada orang tua atau wali. Laporan tidak memuat kunci
                  jawaban, butir soal, maupun catatan pribadi guru.
                </li>
              </ul>
            </section>

            <section
              id="keamanan-sesi"
              aria-labelledby="heading-keamanan-sesi"
              className="scroll-mt-24 space-y-3 py-6 sm:py-7"
            >
              <div className="flex items-baseline gap-3">
                <span className="font-mono text-sm font-bold text-[var(--forest)]">03</span>
                <h2
                  id="heading-keamanan-sesi"
                  className="font-display text-xl font-bold text-[var(--ink)]"
                >
                  Keamanan akun, sesi, dan salinan data
                </h2>
              </div>
              <p className="text-base leading-[1.65] text-[var(--ink)]">
                Masuk dilakukan melalui email dan kata sandi atau Google OAuth dengan sesi cookie
                server yang aman, tanpa menyimpan kredensial di penyimpanan peramban. Guru dapat
                mengunduh salinan rekap data siswa miliknya kapan saja melalui menu Pengaturan guru.
              </p>
            </section>

            <section
              id="hapus-data"
              aria-labelledby="heading-hapus-data"
              className="scroll-mt-24 space-y-3 py-6 sm:py-7"
            >
              <div className="flex items-baseline gap-3">
                <span className="font-mono text-sm font-bold text-[var(--forest)]">04</span>
                <h2
                  id="heading-hapus-data"
                  className="font-display text-xl font-bold text-[var(--ink)]"
                >
                  Permintaan penghapusan data dan pendaftaran guru
                </h2>
              </div>
              <p className="text-base leading-[1.65] text-[var(--ink)]">
                Siswa atau orang tua/wali dapat mengajukan penghapusan atau anonimisasi akun melalui
                guru pembimbing. Pengelola utama mengeksekusi permintaan tersebut dan mencatatnya
                pada log audit tanpa menyimpan data pribadi yang telah dihapus.
              </p>
              <p className="text-sm leading-[1.6] text-[var(--ink-muted)]">
                Untuk aktivasi akun guru baru, pertanyaan privasi, atau permintaan dukungan teknis,
                hubungi <strong>{APP_COPY.privacyPolicy.helpdeskName}</strong>.
              </p>
            </section>
          </article>
        </div>
      </main>

      <PublicFooter hasMobileDock={false} />
    </div>
  );
}
