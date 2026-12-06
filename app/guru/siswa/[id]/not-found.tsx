import Link from 'next/link';
import { StatusBanner } from '@/components/ui/status-banner';

export default function GuruSiswaNotFound() {
  return (
    <div className="mx-auto max-w-2xl space-y-4 px-4 py-12">
      <StatusBanner tone="info" title="Siswa tidak ditemukan">
        Data siswa tidak tersedia atau belum terdaftar sebagai siswa aktif.
      </StatusBanner>
      <Link
        href="/guru/siswa"
        className="inline-flex min-h-[44px] items-center rounded-[12px] bg-[var(--forest)] px-4 py-2.5 text-sm font-semibold text-[var(--on-forest)] hover:bg-[var(--forest-deep)]"
      >
        Kembali ke daftar siswa
      </Link>
    </div>
  );
}
