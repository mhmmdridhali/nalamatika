'use server';

import { revalidatePath } from 'next/cache';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { resolvePostAuthRedirect } from '@/lib/auth/redirect';
import { APP_COPY } from '@/lib/config/copy';
import { getAuthenticatedActorOrError } from '@/lib/server/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { THEME_COOKIE_NAME, type ThemePreference } from '@/lib/theme/preference';

export interface AuthActionState {
  ok: boolean;
  message?: string;
  fieldErrors?: Record<string, string>;
}

const signInSchema = z.object({
  email: z.string().trim().email('Masukkan alamat email yang valid.'),
  password: z.string().min(1, 'Masukkan kata sandi.'),
  next: z.string().optional(),
});

const signUpSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Nama lengkap minimal 2 karakter.')
    .max(80, 'Nama lengkap maksimal 80 karakter.'),
  email: z.string().trim().email('Masukkan alamat email yang valid.'),
  password: z
    .string()
    .min(8, 'Kata sandi minimal 8 karakter.')
    .max(128, 'Kata sandi terlalu panjang.'),
  next: z.string().optional(),
});

const resetRequestSchema = z.object({
  email: z.string().trim().email('Masukkan alamat email yang valid.'),
});

const updatePasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, 'Kata sandi baru minimal 8 karakter.')
      .max(128, 'Kata sandi terlalu panjang.'),
    confirmPassword: z.string().min(1, 'Ulangi kata sandi baru.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: APP_COPY.auth.errors.passwordMismatch,
  });

const updateNameSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Nama tampilan minimal 2 karakter.')
    .max(80, 'Nama tampilan maksimal 80 karakter.'),
});

const themeSchema = z.enum(['light', 'dark']);

function extractFieldErrors(error: z.ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path[0];
    if (typeof key === 'string' && !fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }
  return fieldErrors;
}

async function resolveAppOrigin(): Promise<string> {
  const headerStore = await headers();
  const originHeader = headerStore.get('origin');
  if (originHeader) return originHeader;

  const host = headerStore.get('x-forwarded-host') ?? headerStore.get('host');
  if (host) {
    const proto = headerStore.get('x-forwarded-proto') ?? 'https';
    return `${proto}://${host}`;
  }

  return process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';
}

export async function signInWithPasswordAction(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = signInSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
    next: formData.get('next') ?? undefined,
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: APP_COPY.errors.validation,
      fieldErrors: extractFieldErrors(parsed.error),
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error || !data.user) {
    return {
      ok: false,
      message: APP_COPY.auth.errors.invalidCredentials,
    };
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('role, is_active')
    .eq('id', data.user.id)
    .maybeSingle();

  if (profileError || !profile) {
    return {
      ok: false,
      message: APP_COPY.errors.unexpected,
    };
  }

  if (!profile.is_active) {
    await supabase.auth.signOut();
    return {
      ok: false,
      message: APP_COPY.auth.errors.inactiveAccount,
    };
  }

  redirect(resolvePostAuthRedirect(profile.role, parsed.data.next));
}

export async function signUpWithPasswordAction(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = signUpSchema.safeParse({
    fullName: formData.get('fullName'),
    email: formData.get('email'),
    password: formData.get('password'),
    next: formData.get('next') ?? undefined,
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: APP_COPY.errors.validation,
      fieldErrors: extractFieldErrors(parsed.error),
    };
  }

  const supabase = await createSupabaseServerClient();
  const origin = await resolveAppOrigin();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: {
        full_name: parsed.data.fullName,
      },
      emailRedirectTo: `${origin}/auth/callback`,
    },
  });

  if (error) {
    const normalized = error.message.toLowerCase();
    if (normalized.includes('already') || normalized.includes('registered')) {
      return {
        ok: false,
        message: APP_COPY.auth.errors.emailAlreadyRegistered,
      };
    }
    return {
      ok: false,
      message: APP_COPY.errors.unexpected,
    };
  }

  if (data.session && data.user) {
    redirect(resolvePostAuthRedirect('pending', parsed.data.next));
  }

  return {
    ok: true,
    message: APP_COPY.auth.errors.signupEmailConfirmation,
  };
}

export async function requestPasswordResetAction(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = resetRequestSchema.safeParse({
    email: formData.get('email'),
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: APP_COPY.errors.validation,
      fieldErrors: extractFieldErrors(parsed.error),
    };
  }

  const supabase = await createSupabaseServerClient();
  const origin = await resolveAppOrigin();
  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${origin}/auth/callback?next=/atur-ulang-sandi`,
  });

  return {
    ok: true,
    message: APP_COPY.auth.resetSent,
  };
}

export async function updatePasswordAction(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const actor = await getAuthenticatedActorOrError();
  if (!actor.ok) {
    return { ok: false, message: actor.error };
  }

  const parsed = updatePasswordSchema.safeParse({
    password: formData.get('password'),
    confirmPassword: formData.get('confirmPassword'),
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: APP_COPY.errors.validation,
      fieldErrors: extractFieldErrors(parsed.error),
    };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });

  if (error) {
    return {
      ok: false,
      message: APP_COPY.errors.unexpected,
    };
  }

  return {
    ok: true,
    message: APP_COPY.auth.newPasswordSaved,
  };
}

export async function signOutAction(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect('/masuk');
}

export async function updateProfileNameAction(
  fullName: string,
): Promise<{ ok: boolean; error?: string }> {
  const actor = await getAuthenticatedActorOrError();
  if (!actor.ok) {
    return { ok: false, error: actor.error };
  }

  const parsed = updateNameSchema.safeParse({ fullName });
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? APP_COPY.errors.validation,
    };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from('profiles')
    .update({ full_name: parsed.data.fullName })
    .eq('id', actor.profile.id);

  if (error) {
    return { ok: false, error: APP_COPY.errors.unexpected };
  }

  revalidatePath('/profil');
  revalidatePath('/belajar');
  revalidatePath('/guru');
  revalidatePath('/guru/pengaturan');
  revalidatePath('/admin');
  revalidatePath('/admin/sistem');
  return { ok: true };
}

export async function setThemePreferenceAction(
  theme: ThemePreference,
): Promise<{ ok: boolean; error?: string }> {
  const parsed = themeSchema.safeParse(theme);
  if (!parsed.success) {
    return { ok: false, error: APP_COPY.errors.validation };
  }

  const cookieStore = await cookies();
  cookieStore.set(THEME_COOKIE_NAME, parsed.data, {
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax',
    httpOnly: false,
  });

  revalidatePath('/', 'layout');
  return { ok: true };
}
