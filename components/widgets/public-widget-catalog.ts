import { REGISTERED_WIDGETS, type RegisteredWidgetMeta } from '@/components/widgets/registry';

export const FEATURED_PUBLIC_WIDGET_KEYS = [
  'probability-simulator-explorer',
  'trigonometry-unit-circle',
  'quadratic-parabola-explorer',
] as const;

/**
 * Mengembalikan 3 widget unggulan untuk teaser Landing Page publik.
 */
export function getFeaturedPublicWidgets(): RegisteredWidgetMeta[] {
  return FEATURED_PUBLIC_WIDGET_KEYS.map((key) => REGISTERED_WIDGETS[key]).filter(
    (item): item is RegisteredWidgetMeta => Boolean(item),
  );
}

/**
 * Menyaring daftar widget berdasarkan kode bab dan kata kunci pencarian.
 */
export function filterRegisteredWidgets(
  widgets: readonly RegisteredWidgetMeta[],
  options: { unitFilter: string; searchQuery: string },
): RegisteredWidgetMeta[] {
  const q = options.searchQuery.trim().toLowerCase();
  return widgets.filter((item) => {
    if (options.unitFilter !== 'all' && item.unitCode !== options.unitFilter) return false;
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      item.topic.toLowerCase().includes(q) ||
      item.unitCode.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.usageHint.toLowerCase().includes(q) ||
      item.features.some((f) => f.toLowerCase().includes(q))
    );
  });
}
