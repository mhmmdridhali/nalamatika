import 'server-only';

import { NextResponse } from 'next/server';
import { APP_COPY } from '@/lib/config/copy';
import { createSupabaseAdminClient } from '@/lib/server/admin-client';
import { getCurrentUserContext } from '@/lib/server/auth';
import { MAX_MEDIA_BYTES, uploadContentImage } from '@/lib/server/media-service';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const profile = await getCurrentUserContext();
  if (!profile) {
    return NextResponse.json({ error: APP_COPY.errors.unauthenticated }, { status: 401 });
  }
  if (!profile.isActive) {
    return NextResponse.json({ error: APP_COPY.errors.inactiveAccount }, { status: 403 });
  }
  if (profile.role !== 'teacher' && profile.role !== 'superadmin') {
    return NextResponse.json({ error: APP_COPY.errors.forbidden }, { status: 403 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: 'Format unggahan berkas tidak valid.' }, { status: 400 });
  }

  const fileEntry = formData.get('file');
  const altEntry = formData.get('altText');

  if (!(fileEntry instanceof File)) {
    return NextResponse.json({ error: 'Pilih berkas gambar terlebih dahulu.' }, { status: 400 });
  }

  if (fileEntry.size > MAX_MEDIA_BYTES) {
    return NextResponse.json(
      { error: 'Ukuran gambar maksimal 2 MB. Kompres gambar terlebih dahulu lalu coba lagi.' },
      { status: 400 },
    );
  }

  const bytes = new Uint8Array(await fileEntry.arrayBuffer());
  const altText =
    typeof altEntry === 'string' && altEntry.trim()
      ? altEntry.trim()
      : 'Ilustrasi materi matematika';

  const adminClient = createSupabaseAdminClient();
  const result = await uploadContentImage({
    adminClient,
    actor: profile,
    bytes,
    declaredMime: fileEntry.type,
    altText,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json(result.data, { status: 201 });
}
