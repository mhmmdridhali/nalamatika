'use client';

import { WidgetLibraryBrowser } from '@/components/widgets/widget-library-browser';

/**
 * Halaman Pustaka Widget Interaktif khusus Guru (Operate Mode):
 * membungkus komponen bersama WidgetLibraryBrowser dengan varian guru.
 */
export function WidgetLibraryView() {
  return <WidgetLibraryBrowser variant="teacher" />;
}
