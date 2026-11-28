import 'server-only';
import { randomUUID } from 'node:crypto';
import { containsRawHtmlOrScript } from '@/lib/math/latex';
import { writeAuditLog } from '@/lib/server/audit';
import {
  canActorEditContent,
  type ContentActor,
  type ContentAdminClient,
} from '@/lib/server/content-service';
import { getStorageProvider, type StorageProvider } from '@/lib/storage/provider';

export const CONTENT_MEDIA_BUCKET = 'content-media';
export const MAX_MEDIA_BYTES = 2 * 1024 * 1024; // 2 MB

export type VerifiedImageMime = 'image/png' | 'image/jpeg' | 'image/webp';

const MIME_TO_EXT: Record<VerifiedImageMime, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
};

/**
 * Memeriksa magic bytes berkas gambar agar tidak ada spoofing MIME atau unggahan SVG/skrip.
 */
export function detectVerifiedImageMime(
  bytes: Uint8Array,
  declaredMime?: string,
): VerifiedImageMime | null {
  if (bytes.length < 12) return null;

  const isPng =
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a;

  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;

  const isWebp =
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50;

  let detected: VerifiedImageMime | null = null;
  if (isPng) detected = 'image/png';
  else if (isJpeg) detected = 'image/jpeg';
  else if (isWebp) detected = 'image/webp';

  if (!detected) return null;

  if (declaredMime) {
    const normDeclared =
      declaredMime.toLowerCase().trim() === 'image/jpg'
        ? 'image/jpeg'
        : declaredMime.toLowerCase().trim();
    if (normDeclared && normDeclared !== detected) {
      return null;
    }
  }

  return detected;
}

export type MediaUploadResult =
  | {
      ok: true;
      data: {
        assetId: string;
        url: string;
        altText: string;
        mime: VerifiedImageMime;
        sizeBytes: number;
      };
    }
  | { ok: false; status: 400 | 403 | 500; error: string };

export async function uploadContentImage(input: {
  adminClient: ContentAdminClient;
  actor: ContentActor;
  bytes: Uint8Array;
  declaredMime?: string;
  altText: string;
  storage?: StorageProvider;
}): Promise<MediaUploadResult> {
  const { adminClient, actor, bytes, declaredMime, altText } = input;
  const storage = input.storage ?? getStorageProvider();

  if (!(await canActorEditContent(adminClient, actor))) {
    return {
      ok: false,
      status: 403,
      error: 'Akun guru Anda belum memiliki izin mengunggah media konten. Hubungi pengelola utama.',
    };
  }

  if (bytes.length === 0) {
    return { ok: false, status: 400, error: 'Berkas gambar kosong.' };
  }

  if (bytes.length > MAX_MEDIA_BYTES) {
    return {
      ok: false,
      status: 400,
      error: 'Ukuran gambar maksimal 2 MB. Kompres gambar terlebih dahulu lalu coba lagi.',
    };
  }

  const verifiedMime = detectVerifiedImageMime(bytes, declaredMime);
  if (!verifiedMime) {
    return {
      ok: false,
      status: 400,
      error: 'Format gambar harus PNG, JPG, atau WebP yang valid.',
    };
  }

  const cleanAlt = altText.trim();
  if (cleanAlt.length < 2 || cleanAlt.length > 300) {
    return {
      ok: false,
      status: 400,
      error: 'Teks alternatif gambar wajib diisi (2 hingga 300 karakter).',
    };
  }

  if (containsRawHtmlOrScript(cleanAlt)) {
    return {
      ok: false,
      status: 400,
      error: 'Teks alternatif gambar tidak boleh mengandung tag HTML atau skrip.',
    };
  }

  const ext = MIME_TO_EXT[verifiedMime];
  const objectPath = `content/${actor.id}/${randomUUID()}.${ext}`;

  let stored;
  try {
    stored = await storage.put({
      bucket: CONTENT_MEDIA_BUCKET,
      path: objectPath,
      data: bytes,
      contentType: verifiedMime,
      upsert: false,
    });
  } catch {
    return {
      ok: false,
      status: 500,
      error: 'Gagal menyimpan berkas gambar ke penyimpanan.',
    };
  }

  const { data: asset, error: insertError } = await adminClient
    .from('media_assets')
    .insert({
      provider: stored.provider,
      bucket: stored.bucket,
      path: stored.path,
      mime: verifiedMime,
      size_bytes: bytes.length,
      alt_text: cleanAlt,
      uploaded_by: actor.id,
    })
    .select('id')
    .single();

  if (insertError || !asset) {
    try {
      await storage.remove(stored.bucket, [stored.path]);
    } catch {
      // Abaikan kegagalan pembersihan terbaik-upaya
    }
    return {
      ok: false,
      status: 500,
      error: 'Gagal mencatat metadata gambar.',
    };
  }

  await writeAuditLog(adminClient, {
    actorId: actor.id,
    action: 'media_uploaded',
    entity: 'media_assets',
    entityId: asset.id,
    meta: { mime: verifiedMime, sizeBytes: bytes.length },
  });

  return {
    ok: true,
    data: {
      assetId: asset.id,
      url: `/api/media/${asset.id}`,
      altText: cleanAlt,
      mime: verifiedMime,
      sizeBytes: bytes.length,
    },
  };
}

export async function getMediaAssetBytes(input: {
  adminClient: ContentAdminClient;
  assetId: string;
  storage?: StorageProvider;
}): Promise<
  { ok: true; bytes: Uint8Array; mime: string } | { ok: false; status: 404 | 500; error: string }
> {
  const storage = input.storage ?? getStorageProvider();
  const { data: asset } = await input.adminClient
    .from('media_assets')
    .select('bucket, path, mime')
    .eq('id', input.assetId)
    .maybeSingle();

  if (!asset) {
    return { ok: false, status: 404, error: 'Gambar tidak ditemukan.' };
  }

  try {
    const bytes = await storage.download(asset.bucket, asset.path);
    return { ok: true, bytes, mime: asset.mime };
  } catch {
    return { ok: false, status: 500, error: 'Gagal memuat gambar.' };
  }
}
