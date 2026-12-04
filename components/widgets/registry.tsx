import dynamic from 'next/dynamic';

export interface RegisteredWidgetMeta {
  key: string;
  unitCode: string;
  topic: string;
  title: string;
  description: string;
  usageHint: string;
  features: readonly string[];
}

/**
 * Daftar widget interaktif resmi yang terdaftar di kode (PRD 9.1).
 * Guru hanya dapat memilih widget dari daftar ini; tidak ada HTML/skrip dinamis.
 */
export const REGISTERED_WIDGETS: Record<string, RegisteredWidgetMeta> = {
  'exponent-growth-explorer': {
    key: 'exponent-growth-explorer',
    unitCode: 'X-01',
    topic: 'Fungsi Eksponen',
    title: 'Eksplorasi Pertumbuhan Eksponen',
    description: 'Visualisasi grafik f(x) = a · bˣ untuk memahami perubahan basis dan faktor.',
    usageHint: 'Cocok saat membahas grafik peluruhan (0 < b < 1) vs pertumbuhan (b > 1).',
    features: [
      'Slider basis b (0,25–3) dan nilai x (-3–3)',
      'Preset cepat peluruhan, konstan, dan pertumbuhan',
      'Sorotan titik koordinat (x, y) dan rumus KaTeX otomatis',
    ],
  },
  'exponent-log-bridge': {
    key: 'exponent-log-bridge',
    unitCode: 'X-02',
    topic: 'Eksponen ↔ Logaritma',
    title: 'Jembatan Eksponen dan Logaritma',
    description: 'Menghubungkan bentuk perpangkatan aᶜ = b dengan logaritma ᵃlog(b) = c.',
    usageHint: 'Cocok di pengantar definisi logaritma dan pangkat negatif pecahan.',
    features: [
      'Kontrol basis a (2–5) dan pangkat c (-3–4)',
      'Dua kartu ekuivalen bentuk pangkat dan logaritma bersebelahan',
      'Mendukung hasil pecahan untuk pangkat negatif secara eksak',
    ],
  },
  'logarithm-inverse-explorer': {
    key: 'logarithm-inverse-explorer',
    unitCode: 'X-02',
    topic: 'Grafik Invers',
    title: 'Hubungan Eksponen dan Logaritma',
    description: 'Membandingkan kurva eksponen dan logaritma sebagai pencerminan terhadap y = x.',
    usageHint: 'Cocok untuk menunjukkan sifat invers dua kurva terhadap garis y = x.',
    features: [
      'Pilihan basis 2 sampai 5 pada grafik simetris 1:1',
      'Garis bantu simetri y = x dengan pasangan titik P dan P aksen',
      'Menunjukkan pertukaran koordinat (t, b^t) dan (b^t, t)',
    ],
  },
  'exponent-division-tree': {
    key: 'exponent-division-tree',
    unitCode: 'X-01',
    topic: 'Konsep Pangkat',
    title: 'Pohon Pembelahan Eksponen',
    description: 'Menunjukkan pertumbuhan jumlah cabang pada setiap tahap perkalian berulang.',
    usageHint: 'Cocok untuk konsep awal pangkat nol b⁰ = 1 dan perkalian berulang.',
    features: [
      'Pilihan faktor pembelahan 2 atau 3 dengan tahap n = 0..3',
      'Diagram pohon simpul aktif untuk memvisualisasikan b⁰ = 1',
      'Menghitung total simpul akhir bⁿ secara langsung',
    ],
  },
  'sequence-series-explorer': {
    key: 'sequence-series-explorer',
    unitCode: 'X-03',
    topic: 'Barisan & Deret',
    title: 'Eksplorasi Barisan dan Deret',
    description:
      'Membandingkan barisan aritmetika dan geometri beserta suku ke-n, jumlah n suku, dan deret tak hingga.',
    usageHint: 'Cocok untuk membandingkan beda b (aritmetika) dengan rasio r & S∞ (geometri).',
    features: [
      'Mode Aritmetika (beda b) dan Geometri (rasio r) beserta 4 preset cepat',
      'Grafik batang suku U₁–Uₙ otomatis berskala termasuk suku negatif',
      'Perhitungan KaTeX Uₙ, Sₙ, serta status konvergen/divergen S∞',
    ],
  },
  'inequality-numberline-explorer': {
    key: 'inequality-numberline-explorer',
    unitCode: 'X-04',
    topic: 'PtLSV & Nilai Mutlak',
    title: 'Garis Bilangan Pertidaksamaan & Nilai Mutlak',
    description:
      'Memvisualisasikan interval penyelesaian PtLSV dan nilai mutlak lengkap dengan titik uji.',
    usageHint: 'Cocok saat menjelaskan titik penuh/kosong, pembalikan tanda (a < 0), dan |x - p|.',
    features: [
      'Mode PtLSV (ax + b □ c) dan Nilai Mutlak (|x - p| □ k) dengan 4 operator',
      'Titik penuh/kosong otomatis dan pesan pembalikan tanda saat a < 0',
      'Slider titik uji x untuk memeriksa keanggotaan himpunan penyelesaian',
    ],
  },
  'linear-system-region-explorer': {
    key: 'linear-system-region-explorer',
    unitCode: 'X-05',
    topic: 'SPLDV & PtLDV',
    title: 'Eksplorasi SPLDV dan Daerah Penyelesaian PtLDV',
    description:
      'Menjelajahi titik potong dua garis linear serta arsiran daerah himpunan penyelesaian PtLDV.',
    usageHint: 'Cocok untuk kasus unik/sejajar/berimpit (SPLDV) dan uji titik DHP (PtLDV).',
    features: [
      'Mode SPLDV (titik potong unik, sejajar, berimpit) dan mode PtLDV',
      'Arsiran DHP berpola garis penuh (≤/≥) vs putus-putus (</>) + batas x ≥ 0, y ≥ 0',
      'Uji titik (x, y) interaktif dengan pengecekan tiap pertidaksamaan',
    ],
  },
  'trigonometry-unit-circle': {
    key: 'trigonometry-unit-circle',
    unitCode: 'X-08',
    topic: 'Trigonometri Dasar',
    title: 'Lingkaran Satuan dan Sudut Istimewa',
    description:
      'Menunjukkan proyeksi cosinus, sinus, nilai eksak akar, radian, dan sudut berelasi di Kuadran I–IV.',
    usageHint: 'Cocok untuk sudut istimewa 0°–360°, konversi radian, dan aturan tanda kuadran.',
    features: [
      '13 tombol sudut istimewa dan slider 0°–360° kelipatan 15°',
      'Proyeksi cos θ (mendatar) dan sin θ (tegak) pada lingkaran r = 1',
      'Nilai eksak akar KaTeX, radian, status tan 90°/270°, dan sudut berelasi',
    ],
  },
  'function-mapping-explorer': {
    key: 'function-mapping-explorer',
    unitCode: 'X-06',
    topic: 'Relasi & Fungsi',
    title: 'Eksplorasi Relasi, Fungsi, dan Grafik',
    description:
      'Memeriksa syarat fungsi, sifat injektif/surjektif/bijektif pada diagram panah, serta uji garis vertikal grafik.',
    usageHint: 'Cocok saat membedakan relasi vs fungsi dan menjelaskan korespondensi satu-satu.',
    features: [
      'Diagram panah interaktif (ketuk untuk pasang/lepas panah) dengan 5 contoh cepat',
      'Deteksi otomatis fungsi, injektif, surjektif, bijektif, atau alasan gagal fungsi',
      'Uji garis vertikal x = c pada grafik linear, parabola, dan lingkaran',
    ],
  },
  'quadratic-parabola-explorer': {
    key: 'quadratic-parabola-explorer',
    unitCode: 'X-07',
    topic: 'Fungsi Kuadrat',
    title: 'Eksplorasi Grafik Fungsi Kuadrat',
    description:
      'Menjelajahi parabola f(x) = ax² + bx + c, sumbu simetri, titik puncak, dan pengaruh diskriminan D.',
    usageHint:
      'Cocok untuk membandingkan kurva D > 0, D = 0, D < 0, serta arah buka (a > 0 vs a < 0).',
    features: [
      'Kontrol a (≠ 0), b, c dengan sumbu simetri, titik puncak, dan akar real',
      'Konversi otomatis ke bentuk puncak a(x - h)² + k dalam notasi KaTeX',
      '4 contoh cepat termasuk definit positif/negatif dan menyinggung sumbu-x',
    ],
  },
  'statistics-distribution-explorer': {
    key: 'statistics-distribution-explorer',
    unitCode: 'X-09',
    topic: 'Statistika',
    title: 'Eksplorasi Statistika dan Sebaran Data',
    description:
      'Membandingkan dot plot, box plot (Q₁–Q₃), Mean, Median, Modus, dan efek pencilan terhadap ukuran pemusatan.',
    usageHint:
      'Cocok untuk menunjukkan mengapa Median lebih tahan terhadap pencilan dibanding Mean.',
    features: [
      'Diagram titik (dot plot) dan kotak garis (box plot) tersinkronisasi',
      'Garis banding Mean vs Median beserta kuartil Q₁, Q₂, Q₃, IQR, dan simpangan baku',
      'Preset data simetris, miring kanan, dan tombol uji pencilan (20)',
    ],
  },
  'probability-simulator-explorer': {
    key: 'probability-simulator-explorer',
    unitCode: 'X-10',
    topic: 'Peluang Dasar',
    title: 'Simulasi Lempar Koin, Dadu, dan Peluang Dasar',
    description:
      'Simulasi lempar koin dan dadu beranimasi untuk membandingkan frekuensi relatif percobaan dengan peluang teoretis.',
    usageHint:
      'Cocok untuk percobaan 1/2 koin dan 1/2 dadu, komplemen P(Aᶜ), serta frekuensi harapan.',
    features: [
      'Panggung lempar animasi 1 Koin, 2 Koin, 1 Dadu, dan 2 Dadu (Lempar 1×/10×/50×)',
      'Grafik distribusi empiris dibandingkan garis target peluang teoretis P(A)',
      'Perhitungan otomatis P(A), P(Aᶜ), frekuensi relatif, dan frekuensi harapan Fₕ',
    ],
  },
};

export interface WidgetUnitOption {
  unitCode: string;
  count: number;
}

/**
 * Mengembalikan daftar kode bab unik dari widget terdaftar (terpisah per bab) untuk dropdown filter.
 */
export function getWidgetUnitOptions(): WidgetUnitOption[] {
  const counts = new Map<string, number>();
  for (const meta of Object.values(REGISTERED_WIDGETS)) {
    counts.set(meta.unitCode, (counts.get(meta.unitCode) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .sort(([a], [b]) => a.localeCompare(b, 'id', { numeric: true }))
    .map(([unitCode, count]) => ({ unitCode, count }));
}

function WidgetSkeleton({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-label={`Memuat ${label}`}
      className="h-64 animate-pulse rounded-[16px] border border-[var(--line)] bg-[var(--forest-soft)] p-5"
    >
      <div className="h-5 w-48 rounded bg-[var(--line)]" />
      <div className="mt-2 h-4 w-72 max-w-full rounded bg-[var(--line)]" />
      <div className="mt-4 h-36 w-full rounded-[12px] bg-[var(--surface)]" />
    </div>
  );
}

const DynamicExponentGrowthExplorer = dynamic(
  () => import('./exponent-growth-explorer').then((mod) => mod.ExponentGrowthExplorer),
  { loading: () => <WidgetSkeleton label="Eksplorasi Pertumbuhan Eksponen" /> },
);

const DynamicExponentLogBridge = dynamic(
  () => import('./exponent-log-bridge').then((mod) => mod.ExponentLogBridge),
  { loading: () => <WidgetSkeleton label="Jembatan Eksponen dan Logaritma" /> },
);

const DynamicLogarithmInverseExplorer = dynamic(
  () => import('./logarithm-inverse-explorer').then((mod) => mod.LogarithmInverseExplorer),
  { loading: () => <WidgetSkeleton label="Hubungan Eksponen dan Logaritma" /> },
);

const DynamicExponentDivisionTree = dynamic(
  () => import('./exponent-division-tree').then((mod) => mod.ExponentDivisionTree),
  { loading: () => <WidgetSkeleton label="Pohon Pembelahan Eksponen" /> },
);

const DynamicSequenceSeriesExplorer = dynamic(
  () => import('./sequence-series-explorer').then((mod) => mod.SequenceSeriesExplorer),
  { loading: () => <WidgetSkeleton label="Eksplorasi Barisan dan Deret" /> },
);

const DynamicInequalityNumberlineExplorer = dynamic(
  () => import('./inequality-numberline-explorer').then((mod) => mod.InequalityNumberlineExplorer),
  { loading: () => <WidgetSkeleton label="Garis Bilangan Pertidaksamaan dan Nilai Mutlak" /> },
);

const DynamicLinearSystemRegionExplorer = dynamic(
  () => import('./linear-system-region-explorer').then((mod) => mod.LinearSystemRegionExplorer),
  { loading: () => <WidgetSkeleton label="Eksplorasi SPLDV dan Daerah Penyelesaian PtLDV" /> },
);

const DynamicTrigonometryUnitCircle = dynamic(
  () => import('./trigonometry-unit-circle').then((mod) => mod.TrigonometryUnitCircle),
  { loading: () => <WidgetSkeleton label="Lingkaran Satuan dan Sudut Istimewa" /> },
);

const DynamicFunctionMappingExplorer = dynamic(
  () => import('./function-mapping-explorer').then((mod) => mod.FunctionMappingExplorer),
  { loading: () => <WidgetSkeleton label="Eksplorasi Relasi, Fungsi, dan Grafik" /> },
);

const DynamicQuadraticParabolaExplorer = dynamic(
  () => import('./quadratic-parabola-explorer').then((mod) => mod.QuadraticParabolaExplorer),
  { loading: () => <WidgetSkeleton label="Eksplorasi Grafik Fungsi Kuadrat" /> },
);

const DynamicStatisticsDistributionExplorer = dynamic(
  () =>
    import('./statistics-distribution-explorer').then((mod) => mod.StatisticsDistributionExplorer),
  { loading: () => <WidgetSkeleton label="Eksplorasi Statistika dan Sebaran Data" /> },
);

const DynamicProbabilitySimulatorExplorer = dynamic(
  () => import('./probability-simulator-explorer').then((mod) => mod.ProbabilitySimulatorExplorer),
  { loading: () => <WidgetSkeleton label="Simulasi Lempar Koin, Dadu, dan Peluang Dasar" /> },
);

export function isRegisteredWidgetKey(key: string): boolean {
  return Object.prototype.hasOwnProperty.call(REGISTERED_WIDGETS, key);
}

export function WidgetBlockView({
  widgetKey,
  params,
}: {
  widgetKey: string;
  params?: Record<string, string | number | boolean>;
}) {
  if (!isRegisteredWidgetKey(widgetKey)) {
    return (
      <div
        role="note"
        className="rounded-[12px] border border-[var(--line)] bg-[var(--paper)] px-4 py-3 text-sm text-[var(--ink-muted)]"
      >
        Komponen interaktif <span className="font-semibold text-[var(--ink)]">{widgetKey}</span>{' '}
        belum tersedia pada versi ini.
      </div>
    );
  }

  switch (widgetKey) {
    case 'exponent-growth-explorer':
      return <DynamicExponentGrowthExplorer params={params} />;
    case 'exponent-log-bridge':
      return <DynamicExponentLogBridge params={params} />;
    case 'logarithm-inverse-explorer':
      return <DynamicLogarithmInverseExplorer params={params} />;
    case 'exponent-division-tree':
      return <DynamicExponentDivisionTree params={params} />;
    case 'sequence-series-explorer':
      return <DynamicSequenceSeriesExplorer params={params} />;
    case 'inequality-numberline-explorer':
      return <DynamicInequalityNumberlineExplorer params={params} />;
    case 'linear-system-region-explorer':
      return <DynamicLinearSystemRegionExplorer params={params} />;
    case 'trigonometry-unit-circle':
      return <DynamicTrigonometryUnitCircle params={params} />;
    case 'function-mapping-explorer':
      return <DynamicFunctionMappingExplorer params={params} />;
    case 'quadratic-parabola-explorer':
      return <DynamicQuadraticParabolaExplorer params={params} />;
    case 'statistics-distribution-explorer':
      return <DynamicStatisticsDistributionExplorer params={params} />;
    case 'probability-simulator-explorer':
      return <DynamicProbabilitySimulatorExplorer params={params} />;
    default:
      return null;
  }
}
