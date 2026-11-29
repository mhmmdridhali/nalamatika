import { redirect } from 'next/navigation';
import { sanitizeNextPath } from '@/lib/auth/redirect';

interface DaftarPageProps {
  searchParams: Promise<{ next?: string; error?: string }>;
}

export default async function DaftarPage({ searchParams }: DaftarPageProps) {
  const params = await searchParams;
  const query = new URLSearchParams();
  query.set('mode', 'daftar');

  const safeNext = sanitizeNextPath(params.next);
  if (safeNext) {
    query.set('next', safeNext);
  }
  if (params.error) {
    query.set('error', params.error);
  }

  redirect(`/masuk?${query.toString()}`);
}
