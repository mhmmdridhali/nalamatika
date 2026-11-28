/**
 * Definisi geometri kanonik 4 bentuk indikator (viewBox 0 0 24 24)
 * untuk komponen UI (`components/ui/mastery-icons.tsx`) dan generator PDF (`lib/report/pdf-document.tsx`).
 */
export const MASTERY_SHAPE_PATHS = {
  FND: {
    kind: 'circle' as const,
    cx: 12,
    cy: 12,
    r: 9,
    halfPath: 'M12 3a9 9 0 0 0 0 18V3Z',
  },
  APP: {
    kind: 'path' as const,
    outlinePath: 'M12 2.5 21.5 12 12 21.5 2.5 12 12 2.5Z',
    halfPath: 'M12 2.5 2.5 12 12 21.5V2.5Z',
  },
  ADV: {
    kind: 'path' as const,
    outlinePath: 'M12 3 21.5 19.5H2.5L12 3Z',
    halfPath: 'M12 3 2.5 19.5H12V3Z',
  },
  MST: {
    kind: 'path' as const,
    outlinePath: 'M12 2 14.9 9.1 22 12 14.9 14.9 12 22 9.1 14.9 2 12 9.1 9.1 12 2Z',
    halfPath: 'M12 2 9.1 9.1 2 12 9.1 14.9 12 22V2Z',
  },
  checkPath: 'm8.7 12.2 2.2 2.2 4.4-4.6',
  lockShacklePath: 'M9.8 11.4V9.9a2.2 2.2 0 1 1 4.4 0v1.5',
} as const;
