import React from 'react';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import {
  Circle,
  Document,
  Font,
  Page,
  Path,
  StyleSheet,
  Svg,
  Text,
  View,
  renderToBuffer,
} from '@react-pdf/renderer';

const fontDir = path.resolve(process.cwd(), 'scripts/spikes/fonts');
const regularTtf = path.join(fontDir, 'AtkinsonHyperlegible-Regular.ttf');
const boldTtf = path.join(fontDir, 'AtkinsonHyperlegible-Bold.ttf');

if (fs.existsSync(regularTtf) && fs.existsSync(boldTtf)) {
  Font.register({
    family: 'AtkinsonPDF',
    fonts: [
      { src: regularTtf, fontWeight: 'normal' },
      { src: boldTtf, fontWeight: 'bold' },
    ],
  });
}

const useCustomFont = fs.existsSync(regularTtf) && fs.existsSync(boldTtf);

const styles = StyleSheet.create({
  page: {
    padding: '18mm',
    fontFamily: useCustomFont ? 'AtkinsonPDF' : 'Helvetica',
    fontSize: 10.5,
    color: '#1B2620',
    lineHeight: 1.45,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: '#76847B',
    paddingBottom: 8,
    marginBottom: 12,
  },
  brand: { fontSize: 16, fontWeight: 'bold' },
  docTitle: { fontSize: 13, fontWeight: 'bold' },
  metaGrid: { marginBottom: 12, gap: 3 },
  sectionTitle: { fontSize: 11.5, fontWeight: 'bold', marginTop: 10, marginBottom: 6 },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 0.5,
    borderBottomColor: '#DCE3DC',
    paddingVertical: 5,
  },
  colUnit: { width: '42%' },
  colInd: { width: '28%', flexDirection: 'row', gap: 6, alignItems: 'center' },
  colScore: { width: '15%', textAlign: 'right' },
  colTries: { width: '15%', textAlign: 'right' },
  footer: {
    position: 'absolute',
    bottom: '14mm',
    left: '18mm',
    right: '18mm',
    borderTopWidth: 0.5,
    borderTopColor: '#76847B',
    paddingTop: 6,
    fontSize: 8.5,
    color: '#55635A',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
});

function MiniIndicators() {
  return React.createElement(
    View,
    { style: styles.colInd },
    React.createElement(
      Svg,
      { width: 12, height: 12, viewBox: '0 0 24 24' },
      React.createElement(Circle, { cx: 12, cy: 12, r: 9, fill: '#1B2620' }),
    ),
    React.createElement(
      Svg,
      { width: 12, height: 12, viewBox: '0 0 24 24' },
      React.createElement(Path, {
        d: 'M12 2.5 L21.5 12 L12 21.5 L2.5 12 Z',
        fill: '#1B2620',
      }),
    ),
    React.createElement(
      Svg,
      { width: 12, height: 12, viewBox: '0 0 24 24' },
      React.createElement(Path, {
        d: 'M12 3 L21.5 19.5 H2.5 Z',
        stroke: '#1B2620',
        strokeWidth: 2,
        fill: 'none',
      }),
    ),
    React.createElement(
      Svg,
      { width: 12, height: 12, viewBox: '0 0 24 24' },
      React.createElement(Path, {
        d: 'M12 2 L14.9 9.1 L22 12 L14.9 14.9 L12 22 L9.1 14.9 L2 12 L9.1 9.1 Z',
        stroke: '#1B2620',
        strokeWidth: 2,
        fill: 'none',
      }),
    ),
  );
}

const doc = React.createElement(
  Document,
  { title: 'Laporan Belajar Nalamatika' },
  React.createElement(
    Page,
    { size: 'A4', style: styles.page },
    React.createElement(
      View,
      { style: styles.header },
      React.createElement(Text, { style: styles.brand }, 'Nalamatika'),
      React.createElement(Text, { style: styles.docTitle }, 'Laporan belajar'),
    ),
    React.createElement(
      View,
      { style: styles.metaGrid },
      React.createElement(Text, null, 'Siswa: Rina A. · Guru: Ibu Sari'),
      React.createElement(Text, null, 'Periode: 1 Nov – 30 Nov 2026 · Dicetak: 28 Nov 2026'),
      React.createElement(Text, null, 'Ringkasan: 6 sesi · 9 hari belajar · 3 unit dipelajari'),
    ),
    React.createElement(Text, { style: styles.sectionTitle }, 'Capaian per unit'),
    React.createElement(
      View,
      { style: styles.tableRow },
      React.createElement(Text, { style: styles.colUnit }, 'X-01 Bilangan berpangkat dan akar'),
      React.createElement(MiniIndicators, null),
      React.createElement(Text, { style: styles.colScore }, '82%'),
      React.createElement(Text, { style: styles.colTries }, '5'),
    ),
    React.createElement(
      View,
      { style: styles.tableRow },
      React.createElement(Text, { style: styles.colUnit }, 'X-02 Logaritma'),
      React.createElement(MiniIndicators, null),
      React.createElement(Text, { style: styles.colScore }, '75%'),
      React.createElement(Text, { style: styles.colTries }, '3'),
    ),
    React.createElement(
      Text,
      { style: styles.sectionTitle },
      'Perlu diperkuat: sifat-logaritma, rasionalisasi-penyebut',
    ),
    React.createElement(
      Text,
      null,
      'Disarankan berikutnya: X-03 Barisan dan deret (Foundation · Dasar)',
    ),
    React.createElement(Text, { style: styles.sectionTitle }, 'Komentar guru untuk orang tua'),
    React.createElement(
      Text,
      null,
      'Rina konsisten menyelesaikan latihan bertahap dan menunjukkan ketelitian lebih baik pada operasi pangkat pecahan.',
    ),
    React.createElement(
      View,
      { style: styles.footer },
      React.createElement(
        Text,
        null,
        'Berisi data pribadi siswa. Bagikan hanya kepada orang tua atau wali.',
      ),
      React.createElement(Text, null, 'Hal. 1/1'),
    ),
  ),
);

async function main() {
  // Warmup + measured runs
  await renderToBuffer(doc);
  const start = performance.now();
  const buffer = await renderToBuffer(doc);
  const elapsedMs = Math.round((performance.now() - start) * 10) / 10;
  const sizeKb = Math.round((buffer.byteLength / 1024) * 10) / 10;

  console.log(
    JSON.stringify({
      nodeVersion: process.version,
      customFontEmbedded: useCustomFont,
      elapsedMs,
      sizeBytes: buffer.byteLength,
      sizeKb,
      under500Kb: buffer.byteLength < 500 * 1024,
    }),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
