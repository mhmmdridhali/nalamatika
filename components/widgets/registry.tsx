import dynamic from 'next/dynamic';

export interface RegisteredWidgetMeta {
  key: string;
  title: string;
  description: string;
}

/**
 * Daftar widget interaktif resmi yang terdaftar di kode (PRD 9.1).
 * Guru hanya dapat memilih widget dari daftar ini; tidak ada HTML/skrip dinamis.
 */
export const REGISTERED_WIDGETS: Record<string, RegisteredWidgetMeta> = {
  'exponent-growth-explorer': {
    key: 'exponent-growth-explorer',
    title: 'Eksplorasi Pertumbuhan Eksponen',
    description: 'Visualisasi grafik f(x) = a · b^x untuk memahami perubahan basis dan faktor.',
  },
  'exponent-log-bridge': {
    key: 'exponent-log-bridge',
    title: 'Jembatan Eksponen dan Logaritma',
    description: 'Menghubungkan bentuk perpangkatan a^c = b dengan logaritma {}^{a}log(b) = c.',
  },
  'logarithm-inverse-explorer': {
    key: 'logarithm-inverse-explorer',
    title: 'Hubungan Eksponen dan Logaritma',
    description: 'Membandingkan kurva eksponen dan logaritma sebagai pencerminan terhadap y = x.',
  },
  'exponent-division-tree': {
    key: 'exponent-division-tree',
    title: 'Pohon Pembelahan Eksponen',
    description: 'Menunjukkan pertumbuhan jumlah cabang pada setiap tahap perkalian berulang.',
  },
};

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
    default:
      return null;
  }
}
