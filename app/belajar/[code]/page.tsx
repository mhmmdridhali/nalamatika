import { redirect } from 'next/navigation';
import { requireRole } from '@/lib/server/auth';

export default async function StudentUnitDetailRedirectPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  await requireRole(['student'], `/belajar/${encodeURIComponent(code)}`);
  redirect(`/belajar?bab=${encodeURIComponent(code)}`);
}
