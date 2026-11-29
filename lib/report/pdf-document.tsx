import 'server-only';

import path from 'node:path';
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
import {
  MASTERY_LEVEL_META,
  MASTERY_LEVEL_ORDER,
  type MasteryDisplayStatus,
  type MasteryLevelCode,
} from '@/lib/mastery/rules';
import { MASTERY_SHAPE_PATHS } from '@/lib/mastery/shapes';
import type { StudentReportPdfData } from '@/lib/report/report-data';

let fontRegistered = false;

function ensurePdfFontsRegistered() {
  if (fontRegistered) return;
  const fontsDir = path.join(process.cwd(), 'lib', 'report', 'fonts');
  Font.register({
    family: 'AtkinsonHyperlegible',
    fonts: [
      {
        src: path.join(fontsDir, 'AtkinsonHyperlegible-Regular.ttf'),
        fontWeight: 400,
      },
      {
        src: path.join(fontsDir, 'AtkinsonHyperlegible-Bold.ttf'),
        fontWeight: 700,
      },
    ],
  });
  fontRegistered = true;
}

const PDF_COLORS = {
  ink: '#141A16',
  muted: '#526058',
  border: '#C8D2CB',
  surfaceSoft: '#F6F8F6',
  white: '#FFFFFF',
  forest: '#1E5B3A',
};

const styles = StyleSheet.create({
  page: {
    fontFamily: 'AtkinsonHyperlegible',
    fontSize: 9.5,
    color: PDF_COLORS.ink,
    paddingTop: '18mm',
    paddingBottom: '20mm',
    paddingLeft: '18mm',
    paddingRight: '18mm',
    backgroundColor: PDF_COLORS.white,
  },
  headerBox: {
    borderBottomWidth: 1.5,
    borderBottomColor: PDF_COLORS.ink,
    paddingBottom: 10,
    marginBottom: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  brandKicker: {
    fontSize: 8.5,
    fontWeight: 700,
    letterSpacing: 1,
    color: PDF_COLORS.forest,
    marginBottom: 3,
  },
  docTitle: {
    fontSize: 16,
    fontWeight: 700,
    color: PDF_COLORS.ink,
  },
  metaCol: {
    alignItems: 'flex-end',
  },
  metaText: {
    fontSize: 8.5,
    color: PDF_COLORS.muted,
    marginBottom: 2,
  },
  identityGrid: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
    padding: 9,
    borderWidth: 1,
    borderColor: PDF_COLORS.border,
    borderRadius: 6,
    backgroundColor: PDF_COLORS.surfaceSoft,
  },
  identityCol: {
    flex: 1,
  },
  fieldLabel: {
    fontSize: 8,
    color: PDF_COLORS.muted,
    marginBottom: 2,
  },
  fieldValue: {
    fontSize: 10,
    fontWeight: 700,
    color: PDF_COLORS.ink,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: 700,
    color: PDF_COLORS.ink,
    marginTop: 8,
    marginBottom: 6,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  kpiCard: {
    flex: 1,
    borderWidth: 1,
    borderColor: PDF_COLORS.border,
    borderRadius: 6,
    padding: 8,
  },
  kpiLabel: {
    fontSize: 8,
    color: PDF_COLORS.muted,
    marginBottom: 3,
  },
  kpiValue: {
    fontSize: 13,
    fontWeight: 700,
    color: PDF_COLORS.ink,
  },
  kpiSub: {
    fontSize: 7.5,
    color: PDF_COLORS.muted,
    marginTop: 2,
  },
  emptyNotice: {
    borderWidth: 1,
    borderColor: PDF_COLORS.ink,
    borderRadius: 6,
    padding: 10,
    backgroundColor: PDF_COLORS.surfaceSoft,
    marginBottom: 10,
  },
  emptyNoticeText: {
    fontSize: 10,
    fontWeight: 700,
    color: PDF_COLORS.ink,
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 6,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: PDF_COLORS.border,
    borderRadius: 4,
    backgroundColor: PDF_COLORS.surfaceSoft,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  legendText: {
    fontSize: 8,
    color: PDF_COLORS.ink,
  },
  table: {
    borderWidth: 1,
    borderColor: PDF_COLORS.border,
    borderRadius: 4,
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: PDF_COLORS.surfaceSoft,
    borderBottomWidth: 1,
    borderBottomColor: PDF_COLORS.ink,
    paddingVertical: 5,
    paddingHorizontal: 6,
  },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 0.75,
    borderBottomColor: PDF_COLORS.border,
    paddingVertical: 4,
    paddingHorizontal: 6,
    alignItems: 'center',
  },
  colCode: {
    width: '12%',
    fontSize: 8.5,
    fontWeight: 700,
  },
  colTitle: {
    width: '40%',
    fontSize: 8.5,
  },
  colLevel: {
    width: '12%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    fontSize: 8,
    fontWeight: 700,
    color: PDF_COLORS.ink,
    textAlign: 'center',
  },
  headerLeftText: {
    fontSize: 8,
    fontWeight: 700,
    color: PDF_COLORS.ink,
  },
  topicList: {
    borderWidth: 1,
    borderColor: PDF_COLORS.border,
    borderRadius: 6,
    padding: 8,
    marginBottom: 10,
  },
  topicItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 2.5,
  },
  commentBox: {
    borderWidth: 1,
    borderColor: PDF_COLORS.ink,
    borderRadius: 6,
    padding: 9,
    marginBottom: 10,
  },
  commentBody: {
    fontSize: 9.5,
    lineHeight: 1.45,
    color: PDF_COLORS.ink,
  },
  footer: {
    position: 'absolute',
    left: '18mm',
    right: '18mm',
    bottom: '10mm',
    borderTopWidth: 0.75,
    borderTopColor: PDF_COLORS.border,
    paddingTop: 5,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  footerText: {
    fontSize: 7.5,
    color: PDF_COLORS.muted,
  },
});

function PdfMasteryIcon({
  level,
  status,
}: {
  level: MasteryLevelCode;
  status: MasteryDisplayStatus;
}) {
  const geom = MASTERY_SHAPE_PATHS[level];
  const isAchieved = status === 'achieved';
  const isHalf = status === 'in_progress';
  const isLocked = status === 'locked';
  const strokeColor = isLocked ? PDF_COLORS.muted : PDF_COLORS.ink;
  const fillColor = isAchieved ? PDF_COLORS.ink : PDF_COLORS.white;
  const strokeDash = isLocked ? '2.5 2' : undefined;

  return (
    <Svg width={13} height={13} viewBox="0 0 24 24">
      {geom.kind === 'circle' ? (
        <Circle
          cx={geom.cx}
          cy={geom.cy}
          r={geom.r}
          fill={fillColor}
          stroke={strokeColor}
          strokeWidth={2}
          strokeDasharray={strokeDash}
        />
      ) : (
        <Path
          d={geom.outlinePath}
          fill={fillColor}
          stroke={strokeColor}
          strokeWidth={2}
          strokeDasharray={strokeDash}
        />
      )}
      {isHalf ? <Path d={geom.halfPath} fill={PDF_COLORS.ink} /> : null}
      {isAchieved ? (
        <Path
          d={MASTERY_SHAPE_PATHS.checkPath}
          fill="none"
          stroke={PDF_COLORS.white}
          strokeWidth={2.4}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : null}
    </Svg>
  );
}

function StudentReportDocument({ data }: { data: StudentReportPdfData }) {
  return (
    <Document
      title={`Laporan Belajar ${data.studentName}`}
      author={data.teacherName}
      subject={`Laporan perkembangan belajar matematika periode ${data.periodLabel}`}
      creator="Nalamatika"
    >
      <Page size="A4" style={styles.page}>
        <View style={styles.headerBox}>
          <View>
            <Text style={styles.brandKicker}>NALAMATIKA · LAPORAN BELAJAR</Text>
            <Text style={styles.docTitle}>Laporan Perkembangan Belajar</Text>
          </View>
          <View style={styles.metaCol}>
            <Text style={styles.metaText}>Periode: {data.periodLabel}</Text>
            <Text style={styles.metaText}>Dibuat: {data.generatedAtLabel}</Text>
          </View>
        </View>

        <View style={styles.identityGrid} wrap={false}>
          <View style={styles.identityCol}>
            <Text style={styles.fieldLabel}>Nama siswa</Text>
            <Text style={styles.fieldValue}>{data.studentName}</Text>
          </View>
          <View style={styles.identityCol}>
            <Text style={styles.fieldLabel}>Jenjang</Text>
            <Text style={styles.fieldValue}>{data.gradeLabel}</Text>
          </View>
          <View style={styles.identityCol}>
            <Text style={styles.fieldLabel}>Guru pembimbing</Text>
            <Text style={styles.fieldValue}>{data.teacherName}</Text>
          </View>
        </View>

        {!data.hasActivityInPeriod ? (
          <View style={styles.emptyNotice} wrap={false}>
            <Text style={styles.emptyNoticeText}>{data.emptyPeriodMessage}</Text>
          </View>
        ) : null}

        <Text style={styles.sectionTitle}>Ringkasan Belajar</Text>
        <View style={styles.kpiRow} wrap={false}>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>Hari belajar (periode)</Text>
            <Text style={styles.kpiValue}>{data.summary.studyDaysInPeriod} hari</Text>
            <Text style={styles.kpiSub}>
              Rangkaian saat ini {data.summary.currentStreak} · Terbaik {data.summary.bestStreak}
            </Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>Sesi latihan selesai</Text>
            <Text style={styles.kpiValue}>{data.summary.sessionsCompleted}</Text>
            <Text style={styles.kpiSub}>
              Uraian dinilai {data.summary.reviewedEssaysCount} · Menunggu{' '}
              {data.summary.pendingEssaysCount}
            </Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>Indikator tercapai</Text>
            <Text style={styles.kpiValue}>
              {data.summary.achievedLevelsCount} / {data.summary.totalPossibleLevels}
            </Text>
            <Text style={styles.kpiSub}>Ambang tercapai {data.masteryThreshold}%</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>Poin belajar</Text>
            <Text style={styles.kpiValue}>{data.summary.periodXp} poin</Text>
            <Text style={styles.kpiSub}>Total kumulatif {data.summary.totalXp} poin</Text>
          </View>
        </View>

        {data.parentComment ? (
          <View style={styles.commentBox} wrap={false}>
            <Text style={styles.fieldLabel}>Catatan guru untuk orang tua / wali</Text>
            <Text style={styles.commentBody}>{data.parentComment}</Text>
          </View>
        ) : null}

        {data.weakTopics.length > 0 ? (
          <View style={styles.topicList} wrap={false}>
            <Text style={[styles.fieldLabel, { marginBottom: 4 }]}>
              Topik yang perlu latihan tambahan (periode laporan)
            </Text>
            {data.weakTopics.map((topic) => (
              <View key={topic.tag} style={styles.topicItem}>
                <Text>{topic.tag}</Text>
                <Text style={{ fontWeight: 700 }}>
                  {topic.wrongCount} perlu perbaikan dari {topic.attemptCount} soal
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        <Text style={styles.sectionTitle}>Peta Indikator Penguasaan Bab</Text>
        <View style={styles.legendRow} wrap={false}>
          <View style={styles.legendItem}>
            <PdfMasteryIcon level="FND" status="achieved" />
            <Text style={styles.legendText}>Penuh + centang = Tercapai</Text>
          </View>
          <View style={styles.legendItem}>
            <PdfMasteryIcon level="FND" status="in_progress" />
            <Text style={styles.legendText}>Terisi separuh = Sedang berlatih</Text>
          </View>
          <View style={styles.legendItem}>
            <PdfMasteryIcon level="FND" status="not_started" />
            <Text style={styles.legendText}>Kosong = Belum dimulai</Text>
          </View>
          <View style={styles.legendItem}>
            <PdfMasteryIcon level="FND" status="locked" />
            <Text style={styles.legendText}>Garis putus = Terkunci</Text>
          </View>
        </View>

        <View style={styles.table}>
          <View style={styles.tableHeader} fixed>
            <Text style={[styles.headerLeftText, { width: '12%' }]}>Kode</Text>
            <Text style={[styles.headerLeftText, { width: '40%' }]}>Bab Belajar</Text>
            {MASTERY_LEVEL_ORDER.map((level) => (
              <Text key={level} style={[styles.headerText, { width: '12%' }]}>
                {MASTERY_LEVEL_META[level].shortLabel}
              </Text>
            ))}
          </View>
          {data.units.map((unit) => (
            <View key={unit.code} style={styles.tableRow} wrap={false}>
              <Text style={styles.colCode}>{unit.code}</Text>
              <Text style={styles.colTitle}>{unit.title}</Text>
              {MASTERY_LEVEL_ORDER.map((level) => (
                <View key={level} style={styles.colLevel}>
                  <PdfMasteryIcon level={level} status={unit.statuses[level]} />
                </View>
              ))}
            </View>
          ))}
        </View>

        <View style={styles.footer} fixed>
          <Text style={styles.footerText}>{data.footerConfidentiality}</Text>
          <Text
            style={styles.footerText}
            render={({ pageNumber, totalPages }) => `Hal. ${pageNumber} / ${totalPages}`}
          />
        </View>
      </Page>
    </Document>
  );
}

/**
 * Merender PDF laporan perkembangan belajar siswa menjadi `Buffer` A4 di server.
 */
export async function renderStudentReportPdf(data: StudentReportPdfData): Promise<Buffer> {
  ensurePdfFontsRegistered();
  return renderToBuffer(<StudentReportDocument data={data} />);
}
