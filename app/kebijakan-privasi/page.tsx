import Link from 'next/link';
import { ArrowLeft, Lock, ShieldCheck, Trash2, Users } from 'lucide-react';
import { PublicFooter } from '@/components/public/public-footer';
import { PublicHeader } from '@/components/public/public-header';
import { BabDivider } from '@/components/ui/bab-divider';
import { APP_COPY } from '@/lib/config/copy';

export default function KebijakanPrivasiPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-[var(--paper)] text-[var(--ink)]">
      <PublicHeader />

      <main
        id="konten-utama"
        className="mx-auto w-full max-w-[780px] flex-1 space-y-6 px-4 pt-6 pb-16 sm:px-6 sm:pt-8"
      >
        <div>
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-sm font-semibold text-[var(--ink)] transition-colors hover:bg-[var(--forest-soft)]"
          >
            <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>Kembali ke beranda</span>
          </Link>
        </div>

        <header className="space-y-2 rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-6 shadow-[var(--shadow-sm)] sm:p-8">
          <BabDivider label="Privasi & Keamanan" />
          <h1 className="font-display text-[28px] leading-[1.15] font-bold text-[var(--ink)] sm:text-[34px]">
            {APP_COPY.privacyPolicy.title}
          </h1>
          <p className="text-base leading-[1.6] text-[var(--ink-muted)]">
            {APP_COPY.privacyPolicy.subtitle}
          </p>
          <p className="text-sm font-medium text-[var(--ink-muted)]">
            {APP_COPY.privacyPolicy.updatedLabel}
          </p>
        </header>

        <section
          aria-labelledby="data-minimal"
          className="space-y-3 rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-6 shadow-[var(--shadow-sm)]"
        >
          <div className="flex items-center gap-2.5">
            <ShieldCheck
              size={20}
              strokeWidth={1.75}
              aria-hidden="true"
              className="shrink-0 text-[var(--forest)]"
            />
            <h2 id="data-minimal" className="font-display text-xl font-bold text-[var(--ink)]">
              1. Data yang dikumpulkan secara minimal
            </h2>
          </div>
          <p className="max-w-[64ch] text-base leading-[1.65] text-[var(--ink)]">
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
              <strong>Catatan latihan:</strong> skor sesi, jawaban latihan, hari belajar, dan umpan
              balik uraian disimpan untuk membantu guru membimbing siswa.
            </li>
            <li>
              <strong>Tanpa akses AI ke data siswa:</strong> penyusunan draf materi dengan AI
              dilakukan di luar aplikasi dan tidak pernah menerima data pribadi siswa.
            </li>
          </ul>
        </section>

        <section
          aria-labelledby="perlindungan-anak"
          className="space-y-3 rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-6 shadow-[var(--shadow-sm)]"
        >
          <div className="flex items-center gap-2.5">
            <Users
              size={20}
              strokeWidth={1.75}
              aria-hidden="true"
              className="shrink-0 text-[var(--forest)]"
            />
            <h2 id="perlindungan-anak" className="font-display text-xl font-bold text-[var(--ink)]">
              2. Perlindungan siswa di bawah 18 tahun dan peran guru
            </h2>
          </div>
          <p className="max-w-[64ch] text-base leading-[1.65] text-[var(--ink)]">
            Sebagian siswa SMA/MA berusia di bawah 18 tahun. Karena itu, guru pembimbing meninjau
            dan menyetujui kebijakan ini sebelum siswa memakai aplikasi.
          </p>
          <ul className="list-disc space-y-2 pl-6 text-base leading-[1.6] text-[var(--ink)]">
            <li>
              <strong>Kepemilikan data:</strong> data belajar siswa berada di bawah tanggung jawab
              guru pembimbingnya dan terisolasi di database sehingga siswa maupun guru lain tidak
              dapat membukanya.
            </li>
            <li>
              <strong>Tanpa papan peringkat:</strong> Nalamatika tidak menampilkan peringkat publik
              antar-siswa.
            </li>
            <li>
              <strong>Laporan belajar PDF:</strong> guru mengunduh ringkasan perkembangan untuk
              disampaikan langsung kepada orang tua atau wali. Laporan tidak memuat kunci jawaban,
              butir soal, maupun catatan pribadi guru.
            </li>
          </ul>
        </section>

        <section
          aria-labelledby="keamanan-sesi"
          className="space-y-3 rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-6 shadow-[var(--shadow-sm)]"
        >
          <div className="flex items-center gap-2.5">
            <Lock
              size={20}
              strokeWidth={1.75}
              aria-hidden="true"
              className="shrink-0 text-[var(--forest)]"
            />
            <h2 id="keamanan-sesi" className="font-display text-xl font-bold text-[var(--ink)]">
              3. Keamanan akun, sesi, dan salinan data
            </h2>
          </div>
          <p className="max-w-[64ch] text-base leading-[1.65] text-[var(--ink)]">
            Masuk dilakukan melalui email dan kata sandi atau Google OAuth dengan sesi cookie server
            yang aman, tanpa menyimpan kredensial di penyimpanan peramban. Guru dapat mengunduh
            salinan rekap data siswa miliknya kapan saja melalui menu Pengaturan guru.
          </p>
        </section>

        <section
          aria-labelledby="hapus-data"
          className="space-y-3 rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-6 shadow-[var(--shadow-sm)]"
        >
          <div className="flex items-center gap-2.5">
            <Trash2
              size={20}
              strokeWidth={1.75}
              aria-hidden="true"
              className="shrink-0 text-[var(--forest)]"
            />
            <h2 id="hapus-data" className="font-display text-xl font-bold text-[var(--ink)]">
              4. Permintaan penghapusan data dan pendaftaran guru
            </h2>
          </div>
          <p className="max-w-[64ch] text-base leading-[1.65] text-[var(--ink)]">
            Siswa atau orang tua/wali dapat mengajukan penghapusan atau anonimisasi akun melalui
            guru pembimbing. Pengelola utama mengeksekusi permintaan tersebut dan mencatatnya pada
            log audit tanpa menyimpan data pribadi yang telah dihapus.
          </p>
          <p className="max-w-[64ch] text-sm leading-[1.6] text-[var(--ink-muted)]">
            Untuk aktivasi akun guru baru, pertanyaan privasi, atau permintaan dukungan teknis,
            hubungi <strong>{APP_COPY.privacyPolicy.helpdeskName}</strong>.
          </p>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
