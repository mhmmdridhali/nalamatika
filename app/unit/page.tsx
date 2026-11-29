import { redirect } from 'next/navigation';

function parseGradeParam(raw?: string): '10' | '11' | '12' | null {
  if (raw === '10' || raw?.toUpperCase() === 'X') return '10';
  if (raw === '11' || raw?.toUpperCase() === 'XI') return '11';
  if (raw === '12' || raw?.toUpperCase() === 'XII') return '12';
  return null;
}

export default async function LegacyCatalogRedirectPage({
  searchParams,
}: {
  searchParams: Promise<{ kelas?: string }>;
}) {
  const { kelas } = await searchParams;
  const grade = parseGradeParam(kelas);
  redirect(grade ? `/?kelas=${grade}#katalog` : '/#katalog');
}
