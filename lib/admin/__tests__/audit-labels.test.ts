import { describe, expect, it } from 'vitest';
import { formatAuditActionLabel, formatAuditEntityLabel } from '../audit-labels';

describe('audit-labels', () => {
  it('maps known audit actions and entities to clean Indonesian labels', () => {
    expect(formatAuditActionLabel('admin.teacher_promoted')).toBe(
      'Pengguna dipromosikan menjadi guru',
    );
    expect(formatAuditActionLabel('unit_visibility_changed')).toBe('Visibilitas bab diubah');
    expect(formatAuditActionLabel('teacher.level_unlock.revoke')).toBe(
      'Akses manual level dicabut',
    );
    expect(formatAuditEntityLabel('teacher_students')).toBe('Relasi guru–siswa');
    expect(formatAuditEntityLabel('units')).toBe('Bab pembelajaran');
  });

  it('formats unknown or empty values gracefully into sentence case', () => {
    expect(formatAuditActionLabel('custom_bulk.sync_done')).toBe('Custom bulk sync done');
    expect(formatAuditActionLabel(null)).toBe('Aktivitas sistem');
    expect(formatAuditEntityLabel('custom_table')).toBe('Custom table');
    expect(formatAuditEntityLabel(undefined)).toBe('Sistem');
  });
});
