import { SlidersHorizontal } from 'lucide-react';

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
  'logarithm-inverse-explorer': {
    key: 'logarithm-inverse-explorer',
    title: 'Hubungan Eksponen dan Logaritma',
    description: 'Membandingkan kurva eksponen dan logaritma sebagai pencerminan terhadap y = x.',
  },
};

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
  const meta = isRegisteredWidgetKey(widgetKey) ? REGISTERED_WIDGETS[widgetKey] : null;

  if (!meta) {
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

  const paramEntries = params ? Object.entries(params) : [];

  return (
    <div className="rounded-[16px] border border-[var(--line)] bg-[var(--forest-soft)] p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <SlidersHorizontal
          size={20}
          strokeWidth={1.75}
          aria-hidden="true"
          className="mt-0.5 shrink-0 text-[var(--forest)]"
        />
        <div className="min-w-0 flex-1 space-y-1">
          <p className="font-display text-base font-bold text-[var(--ink)]">{meta.title}</p>
          <p className="text-sm leading-[1.45] text-[var(--ink-muted)]">{meta.description}</p>
          {paramEntries.length > 0 && (
            <p className="pt-1 text-xs text-[var(--ink-muted)]">
              Parameter: {paramEntries.map(([k, v]) => `${k}=${String(v)}`).join(', ')}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
