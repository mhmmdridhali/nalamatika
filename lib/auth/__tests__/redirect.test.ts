import { describe, expect, it } from 'vitest';
import {
  canRoleAccessPath,
  getDefaultRouteForRole,
  resolvePostAuthRedirect,
  sanitizeNextPath,
} from '../redirect';

describe('sanitizeNextPath', () => {
  it('accepts valid internal paths with optional query and hash', () => {
    expect(sanitizeNextPath('/belajar')).toBe('/belajar');
    expect(sanitizeNextPath('/belajar/X-01?tab=latihan#atas')).toBe(
      '/belajar/X-01?tab=latihan#atas',
    );
    expect(sanitizeNextPath('  /guru/pengaturan  ')).toBe('/guru/pengaturan');
  });

  it('rejects external URLs, protocol-relative paths, backslashes, and control characters', () => {
    expect(sanitizeNextPath('https://evil.com/phish')).toBeNull();
    expect(sanitizeNextPath('http://localhost:3000/belajar')).toBeNull();
    expect(sanitizeNextPath('//evil.com')).toBeNull();
    expect(sanitizeNextPath('/\\evil.com')).toBeNull();
    expect(sanitizeNextPath('/belajar\\..\\admin')).toBeNull();
    expect(sanitizeNextPath('javascript:alert(1)')).toBeNull();
    expect(sanitizeNextPath('/belajar\nLocation: https://evil.com')).toBeNull();
    expect(sanitizeNextPath('')).toBeNull();
    expect(sanitizeNextPath(null)).toBeNull();
  });

  it('rejects auth loop routes (/auth/callback, /masuk, /daftar)', () => {
    expect(sanitizeNextPath('/auth/callback?code=123')).toBeNull();
    expect(sanitizeNextPath('/masuk')).toBeNull();
    expect(sanitizeNextPath('/daftar?next=/belajar')).toBeNull();
  });
});

describe('role access and post-auth redirect resolution', () => {
  it('maps each role to its default route', () => {
    expect(getDefaultRouteForRole('pending')).toBe('/gabung');
    expect(getDefaultRouteForRole('student')).toBe('/belajar');
    expect(getDefaultRouteForRole('teacher')).toBe('/guru');
    expect(getDefaultRouteForRole('superadmin')).toBe('/admin/guru');
  });

  it('prevents pending users from accessing student, teacher, or admin routes', () => {
    expect(canRoleAccessPath('pending', '/gabung')).toBe(true);
    expect(canRoleAccessPath('pending', '/belajar')).toBe(false);
    expect(canRoleAccessPath('pending', '/guru/pengaturan')).toBe(false);
    expect(canRoleAccessPath('pending', '/admin/guru')).toBe(false);
  });

  it('redirects pending users to /gabung while preserving student destination', () => {
    expect(resolvePostAuthRedirect('pending', '/belajar/X-01')).toBe(
      '/gabung?next=%2Fbelajar%2FX-01',
    );
    expect(resolvePostAuthRedirect('pending', '/guru')).toBe('/gabung');
    expect(resolvePostAuthRedirect('pending', 'https://evil.com')).toBe('/gabung');
  });

  it('returns allowed internal next for matching role and falls back when forbidden', () => {
    expect(resolvePostAuthRedirect('student', '/belajar/X-01')).toBe('/belajar/X-01');
    expect(resolvePostAuthRedirect('student', '/admin/guru')).toBe('/belajar');
    expect(resolvePostAuthRedirect('teacher', '/guru/pengaturan')).toBe('/guru/pengaturan');
    expect(resolvePostAuthRedirect('teacher', '/belajar')).toBe('/guru');
    expect(resolvePostAuthRedirect('superadmin', '/guru/pengaturan')).toBe('/guru/pengaturan');
    expect(resolvePostAuthRedirect('superadmin', 'https://evil.com')).toBe('/admin/guru');
  });
});
