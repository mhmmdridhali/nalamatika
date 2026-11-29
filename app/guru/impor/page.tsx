import { redirect } from 'next/navigation';
import { requireRole } from '@/lib/server/auth';

export default async function GuruImporPage() {
  await requireRole(['teacher', 'superadmin'], '/guru/impor');
  redirect('/guru/konten?impor=1');
}
