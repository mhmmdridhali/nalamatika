import 'server-only';
import { createSupabaseAdminClient } from '@/lib/server/admin-client';

export interface StoragePutInput {
  bucket: string;
  path: string;
  data: Buffer | Uint8Array;
  contentType: string;
  upsert?: boolean;
}

export interface StoragePutResult {
  provider: 'supabase' | 'r2';
  bucket: string;
  path: string;
}

export interface StorageProvider {
  put(input: StoragePutInput): Promise<StoragePutResult>;
  download(bucket: string, path: string): Promise<Uint8Array>;
  getPublicUrl(bucket: string, path: string): string;
  getSignedUrl(bucket: string, path: string, expiresInSeconds: number): Promise<string>;
  remove(bucket: string, paths: string[]): Promise<void>;
}

/**
 * Implementasi awal StorageProvider menggunakan Supabase Storage (K-03).
 * Pemanggil wajib memvalidasi hak akses, MIME, dan batas ukuran 2 MB sebelum memanggil put().
 */
export class SupabaseStorageProvider implements StorageProvider {
  async put(input: StoragePutInput): Promise<StoragePutResult> {
    const supabase = createSupabaseAdminClient();
    let { error } = await supabase.storage.from(input.bucket).upload(input.path, input.data, {
      contentType: input.contentType,
      upsert: input.upsert ?? false,
    });

    if (error && /bucket.*not.*found/i.test(error.message)) {
      await supabase.storage.createBucket(input.bucket, {
        public: false,
        fileSizeLimit: 2_097_152,
        allowedMimeTypes: ['image/png', 'image/jpeg', 'image/webp'],
      });
      const retry = await supabase.storage.from(input.bucket).upload(input.path, input.data, {
        contentType: input.contentType,
        upsert: input.upsert ?? false,
      });
      error = retry.error;
    }

    if (error) {
      throw new Error(`Storage upload failed: ${error.message}`);
    }

    return {
      provider: 'supabase',
      bucket: input.bucket,
      path: input.path,
    };
  }

  async download(bucket: string, path: string): Promise<Uint8Array> {
    const supabase = createSupabaseAdminClient();
    const { data, error } = await supabase.storage.from(bucket).download(path);
    if (error || !data) {
      throw new Error(`Storage download failed: ${error?.message ?? 'empty response'}`);
    }
    const arrayBuf = await data.arrayBuffer();
    return new Uint8Array(arrayBuf);
  }

  getPublicUrl(bucket: string, path: string): string {
    const supabase = createSupabaseAdminClient();
    const { data } = supabase.storage.from(bucket).getPublicUrl(path);
    return data.publicUrl;
  }

  async getSignedUrl(bucket: string, path: string, expiresInSeconds: number): Promise<string> {
    const supabase = createSupabaseAdminClient();
    const { data, error } = await supabase.storage
      .from(bucket)
      .createSignedUrl(path, expiresInSeconds);

    if (error || !data) {
      throw new Error(`Signed URL generation failed: ${error?.message ?? 'unknown error'}`);
    }

    return data.signedUrl;
  }

  async remove(bucket: string, paths: string[]): Promise<void> {
    if (paths.length === 0) return;
    const supabase = createSupabaseAdminClient();
    const { error } = await supabase.storage.from(bucket).remove(paths);
    if (error) {
      throw new Error(`Storage delete failed: ${error.message}`);
    }
  }
}

export function getStorageProvider(): StorageProvider {
  return new SupabaseStorageProvider();
}
