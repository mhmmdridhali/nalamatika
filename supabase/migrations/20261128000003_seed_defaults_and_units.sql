-- Milestone M1: Idempotent Seed for app_settings, heartbeat, 28 REG Draft Units, and Soft Prerequisites
-- Authority: Spec.md (section 5.3, D-01, D-02, D-08, D-13, D-14), PRD.md (section 7.4, 15 M1)

-- 1. Default system settings (app_settings)
INSERT INTO public.app_settings (key, value)
VALUES
  ('mastery_threshold', '70'::jsonb),
  ('session_size', '8'::jsonb),
  ('timezone', '"Asia/Makassar"'::jsonb),
  (
    'code_attempt_limits',
    '{"max_account_failures":5,"account_window_minutes":15,"max_ip_failures":40,"ip_window_minutes":60}'::jsonb
  ),
  (
    'xp_rewards',
    '{"correct_answer":10,"material_completed":5,"session_completed":20,"level_achieved":50}'::jsonb
  )
ON CONFLICT (key) DO NOTHING;

-- 2. Single-row heartbeat for /api/health keep-alive checks
INSERT INTO public.heartbeat (id, beat_at)
VALUES (1, now())
ON CONFLICT (id) DO NOTHING;

-- 3. Seed 28 initial Matematika Reguler (REG) units as 'draft' (D-13)
-- Note: on_unit_created_create_quizzes automatically creates 4 QUIZ activities (FND, APP, ADV, MST) per unit.
INSERT INTO public.units (code, grade, track, title, summary, sort_order, status, is_public)
VALUES
  -- Kelas X (10)
  ('X-01', 10, 'REG', 'Bilangan berpangkat dan bentuk akar', 'Sifat eksponen; pangkat bulat dan rasional; bentuk akar; operasi dan penyederhanaan; penerapan.', 1, 'draft', true),
  ('X-02', 10, 'REG', 'Logaritma', 'Pengertian; hubungan eksponen–logaritma; sifat; persamaan sederhana; konteks pertumbuhan.', 2, 'draft', true),
  ('X-03', 10, 'REG', 'Barisan dan deret', 'Pola bilangan; aritmetika dan geometri; suku ke-n; jumlah n suku; masalah kontekstual.', 3, 'draft', true),
  ('X-04', 10, 'REG', 'Persamaan dan pertidaksamaan', 'Persamaan linear dan kuadrat; pertidaksamaan; nilai mutlak dasar; interval dan representasi solusi.', 4, 'draft', true),
  ('X-05', 10, 'REG', 'Sistem persamaan', 'Sistem persamaan linear; pemodelan; metode penyelesaian; interpretasi solusi.', 5, 'draft', true),
  ('X-06', 10, 'REG', 'Relasi, fungsi, dan grafik', 'Relasi dan fungsi; domain, kodomain, range; notasi; representasi tabel, grafik, persamaan.', 6, 'draft', true),
  ('X-07', 10, 'REG', 'Fungsi kuadrat', 'Bentuk fungsi; grafik parabola; titik puncak; sumbu simetri; akar; hubungan koefisien dan grafik.', 7, 'draft', true),
  ('X-08', 10, 'REG', 'Trigonometri dasar', 'Perbandingan trigonometri; sudut istimewa; identitas dasar; penerapan pada segitiga dan konteks.', 8, 'draft', true),
  ('X-09', 10, 'REG', 'Statistika', 'Pengumpulan dan penyajian data; ukuran pemusatan dan penyebaran; interpretasi diagram dan tabel.', 9, 'draft', true),
  ('X-10', 10, 'REG', 'Peluang dasar', 'Ruang sampel; kejadian; peluang kejadian; frekuensi relatif; interpretasi peluang.', 10, 'draft', true),
  -- Kelas XI (11)
  ('XI-01', 11, 'REG', 'Komposisi dan invers fungsi', 'Komposisi; menentukan fungsi komposisi; fungsi invers; syarat keberadaan invers; penerapan.', 11, 'draft', true),
  ('XI-02', 11, 'REG', 'Fungsi eksponen dan logaritma', 'Grafik dan sifat; transformasi sederhana; persamaan dan pertidaksamaan; pemodelan.', 12, 'draft', true),
  ('XI-03', 11, 'REG', 'Polinomial', 'Operasi; nilai polinomial; faktor dan akar; pembagian; hubungan koefisien dan akar.', 13, 'draft', true),
  ('XI-04', 11, 'REG', 'Trigonometri lanjutan', 'Identitas; persamaan trigonometri; grafik fungsi trigonometri; hubungan sudut dan penerapan.', 14, 'draft', true),
  ('XI-05', 11, 'REG', 'Matriks', 'Notasi dan ordo; kesamaan; operasi; determinan dan invers sesuai kedalaman; pemodelan.', 15, 'draft', true),
  ('XI-06', 11, 'REG', 'Vektor', 'Representasi; operasi; panjang; arah; penerapan geometri dan konteks.', 16, 'draft', true),
  ('XI-07', 11, 'REG', 'Transformasi geometri', 'Translasi; refleksi; rotasi; dilatasi; komposisi dan representasi koordinat.', 17, 'draft', true),
  ('XI-08', 11, 'REG', 'Statistika dan peluang lanjutan', 'Analisis data; ukuran penyebaran; peluang gabungan; kejadian majemuk; interpretasi hasil.', 18, 'draft', true),
  -- Kelas XII (12)
  ('XII-01', 12, 'REG', 'Limit fungsi', 'Gagasan limit; limit aljabar; limit di titik; interpretasi grafik dan pendekatan.', 19, 'draft', true),
  ('XII-02', 12, 'REG', 'Turunan fungsi', 'Laju perubahan; aturan turunan; turunan fungsi aljabar; interpretasi gradien.', 20, 'draft', true),
  ('XII-03', 12, 'REG', 'Aplikasi turunan', 'Kemonotonan; titik stasioner; nilai maksimum dan minimum; optimasi dan pemodelan.', 21, 'draft', true),
  ('XII-04', 12, 'REG', 'Integral', 'Antiturunan; integral tak tentu dan tentu; luas daerah sederhana; hubungan turunan dan integral.', 22, 'draft', true),
  ('XII-05', 12, 'REG', 'Geometri analitik', 'Koordinat; garis dan kurva; jarak; hubungan aljabar dan geometri; pemecahan masalah.', 23, 'draft', true),
  ('XII-06', 12, 'REG', 'Geometri ruang', 'Kedudukan dan hubungan unsur ruang; jarak; sudut; representasi dan visualisasi.', 24, 'draft', true),
  ('XII-07', 12, 'REG', 'Kombinatorika dan peluang', 'Aturan pencacahan; permutasi; kombinasi; peluang; strategi penyelesaian.', 25, 'draft', true),
  ('XII-08', 12, 'REG', 'Pemodelan matematika', 'Menerjemahkan konteks ke model; memilih asumsi; menyelesaikan; menafsirkan dan mengevaluasi.', 26, 'draft', true),
  ('XII-09', 12, 'REG', 'Integrasi aljabar dan fungsi', 'Keterkaitan persamaan, fungsi, grafik, parameter, representasi.', 27, 'draft', true),
  ('XII-10', 12, 'REG', 'Pemecahan masalah terpadu', 'Soal lintas topik; penalaran; strategi; komunikasi solusi; evaluasi jawaban.', 28, 'draft', true)
ON CONFLICT (code) DO NOTHING;

-- 4. Seed 34 soft unit prerequisites (D-14, Spec.md 5.3)
INSERT INTO public.unit_prerequisites (unit_id, requires_unit_id)
SELECT u.id, req.id
FROM (
  VALUES
    -- Kelas X
    ('X-02', 'X-01'),
    ('X-03', 'X-01'),
    ('X-05', 'X-04'),
    ('X-06', 'X-04'),
    ('X-07', 'X-04'),
    ('X-07', 'X-06'),
    ('X-08', 'X-04'),
    -- Kelas XI
    ('XI-01', 'X-06'),
    ('XI-02', 'X-01'),
    ('XI-02', 'X-02'),
    ('XI-02', 'X-06'),
    ('XI-03', 'X-04'),
    ('XI-03', 'X-07'),
    ('XI-04', 'X-06'),
    ('XI-04', 'X-08'),
    ('XI-05', 'X-05'),
    ('XI-06', 'X-08'),
    ('XI-07', 'XI-05'),
    ('XI-08', 'X-09'),
    ('XI-08', 'X-10'),
    -- Kelas XII
    ('XII-01', 'XI-01'),
    ('XII-02', 'XII-01'),
    ('XII-03', 'XII-02'),
    ('XII-03', 'X-07'),
    ('XII-04', 'XII-02'),
    ('XII-05', 'X-07'),
    ('XII-05', 'XI-06'),
    ('XII-06', 'XI-06'),
    ('XII-06', 'X-08'),
    ('XII-07', 'X-10'),
    ('XII-07', 'XI-08'),
    ('XII-09', 'XI-01'),
    ('XII-09', 'XI-02'),
    ('XII-09', 'XI-03')
) AS pairs(unit_code, req_code)
JOIN public.units AS u ON u.code = pairs.unit_code
JOIN public.units AS req ON req.code = pairs.req_code
ON CONFLICT (unit_id, requires_unit_id) DO NOTHING;
