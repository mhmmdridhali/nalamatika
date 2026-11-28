import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockMaybeSingle = vi.fn();
const mockEq = vi.fn(() => ({ maybeSingle: mockMaybeSingle }));
const mockSelect = vi.fn(() => ({ eq: mockEq }));
const mockFrom = vi.fn(() => ({ select: mockSelect }));

vi.mock('server-only', () => ({}));
vi.mock('@/lib/server/admin-client', () => ({
  createSupabaseAdminClient: () => ({
    from: mockFrom,
  }),
}));

import { GET } from '../route';

describe('GET /api/health', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('returns 200 unconfigured when Supabase env vars are missing', async () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toMatchObject({
      ok: true,
      service: 'nalamatika',
      status: 'ok',
      database: 'unconfigured',
      heartbeatAt: null,
    });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it('returns 200 configured when only public Supabase env vars are set (e.g. CI smoke)', async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test';
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toMatchObject({
      ok: true,
      service: 'nalamatika',
      status: 'ok',
      database: 'configured',
      heartbeatAt: null,
    });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it('queries heartbeat table and returns 200 connected when row exists', async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'sb_secret_test';
    mockMaybeSingle.mockResolvedValueOnce({
      data: { id: 1, beat_at: '2026-11-28T04:00:00.000Z' },
      error: null,
    });

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(mockFrom).toHaveBeenCalledWith('heartbeat');
    expect(mockSelect).toHaveBeenCalledWith('id, beat_at');
    expect(mockEq).toHaveBeenCalledWith('id', 1);
    expect(body).toMatchObject({
      ok: true,
      service: 'nalamatika',
      status: 'ok',
      database: 'connected',
      heartbeatAt: '2026-11-28T04:00:00.000Z',
    });
  });

  it('returns 503 degraded when heartbeat query errors or returns no row', async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'sb_secret_test';
    mockMaybeSingle.mockResolvedValueOnce({
      data: null,
      error: { message: 'connection refused' },
    });

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(503);
    expect(body).toMatchObject({
      ok: false,
      service: 'nalamatika',
      status: 'degraded',
      database: 'error',
      heartbeatAt: null,
    });
    expect(JSON.stringify(body)).not.toContain('connection refused');
  });
});
