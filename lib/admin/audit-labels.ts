/**
 * Pemetaan aksi & entitas log audit ke label Bahasa Indonesia yang ramah dibaca manusia.
 */

const ACTION_LABELS: Record<string, string> = {
  app_settings_updated: 'Pengaturan aplikasi diperbarui',
  heartbeat_checked: 'Pemeriksaan heartbeat sistem',
  'admin.teacher_promoted': 'Pengguna dipromosikan menjadi guru',
  'admin.teacher_created': 'Akun guru baru dibuat',
  'admin.teacher_updated': 'Data guru diperbarui',
  'student.transferred': 'Siswa dipindahkan ke guru lain',
  'student.anonymized': 'Data siswa dianonimkan',
  'student.deleted': 'Akun siswa dihapus permanen',
  'student.joined_teacher': 'Siswa bergabung ke kelas guru',
  'teacher.invite_rotated': 'Kode undangan guru diganti',
  'teacher.student_removed': 'Siswa dikeluarkan dari kelas',
  'teacher.essay.review': 'Jawaban uraian dinilai',
  'teacher.level_unlock.create': 'Level dibuka manual oleh guru',
  'teacher.level_unlock.revoke': 'Akses manual level dicabut',
  'teacher.recommendation.create': 'Rekomendasi belajar ditambahkan',
  'teacher.recommendation.complete': 'Rekomendasi belajar ditandai selesai',
  'teacher.recommendation.reopen': 'Rekomendasi belajar dibuka kembali',
  'teacher.recommendation.delete': 'Rekomendasi belajar dihapus',
  unit_created: 'Bab baru dibuat',
  unit_updated: 'Detail bab diperbarui',
  unit_deleted: 'Bab dihapus permanen',
  unit_status_changed: 'Status terbit bab diubah',
  unit_visibility_changed: 'Visibilitas bab diubah',
  unit_duplicated: 'Bab diduplikasi ke salinan pribadi',
  units_reordered: 'Urutan bab diperbarui',
  units_bulk_status: 'Status beberapa bab diubah massal',
  activity_created: 'Aktivitas baru dibuat',
  activity_updated: 'Isi aktivitas diperbarui',
  activity_deleted: 'Aktivitas dihapus',
  activity_status_changed: 'Status terbit aktivitas diubah',
  activity_duplicated: 'Aktivitas diduplikasi',
  activities_reordered: 'Urutan aktivitas diperbarui',
  activities_bulk_status: 'Status beberapa aktivitas diubah massal',
  question_created: 'Butir soal baru dibuat',
  question_updated: 'Butir soal diperbarui',
  question_deleted: 'Butir soal dihapus',
  question_status_changed: 'Status terbit soal diubah',
  question_duplicated: 'Butir soal diduplikasi',
  questions_reordered: 'Urutan soal diperbarui',
  questions_bulk_status: 'Status beberapa soal diubah massal',
  content_exported: 'Konten bab diekspor (.xlsx)',
  student_grades_exported: 'Nilai siswa diekspor (.xlsx)',
  media_uploaded: 'Media gambar diunggah',
};

const ENTITY_LABELS: Record<string, string> = {
  profiles: 'Profil pengguna',
  teacher_students: 'Relasi guru–siswa',
  teacher_settings: 'Pengaturan guru',
  app_settings: 'Pengaturan aplikasi',
  heartbeat: 'Heartbeat sistem',
  units: 'Bab pembelajaran',
  activities: 'Aktivitas',
  questions: 'Butir soal',
  media_assets: 'Aset media',
  recommendations: 'Rekomendasi belajar',
  level_unlocks: 'Pembukaan level',
  attempt_answers: 'Jawaban siswa',
  import_jobs: 'Riwayat impor',
};

function toSentenceCaseFallback(raw: string): string {
  const cleaned = raw.replaceAll('.', ' ').replaceAll('_', ' ').replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'Aktivitas sistem';
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

export function formatAuditActionLabel(action: string | null | undefined): string {
  if (!action) return 'Aktivitas sistem';
  const mapped = ACTION_LABELS[action];
  if (mapped) return mapped;
  return toSentenceCaseFallback(action);
}

export function formatAuditEntityLabel(entity: string | null | undefined): string {
  if (!entity) return 'Sistem';
  const mapped = ENTITY_LABELS[entity];
  if (mapped) return mapped;
  return toSentenceCaseFallback(entity);
}
