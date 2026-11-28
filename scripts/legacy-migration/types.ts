export type LegacyUnitCode = 'U10-01' | 'U10-02' | 'U10-03' | 'U10-04' | 'U10-05';
export type TargetUnitCode = 'X-01' | 'X-02' | 'X-03' | 'X-04' | 'X-05' | 'X-08';
export type MasteryLevel = 'FND' | 'APP' | 'ADV' | 'MST';
export type ActivityKind = 'MAT' | 'EX' | 'VID' | 'QUIZ' | 'REF';
export type QuestionType = 'mcq' | 'mcq_complex' | 'short_answer' | 'essay';

export type InlineTextNode = {
  type: 'text';
  text: string;
  bold?: boolean;
  italic?: boolean;
};

export type InlineMathNode = {
  type: 'math';
  latex: string;
};

export type InlineNode = InlineTextNode | InlineMathNode;

export type ContentBlock =
  | { type: 'heading'; level: 2 | 3; text: string }
  | { type: 'paragraph'; children: InlineNode[] }
  | { type: 'list'; style: 'bullet' | 'ordered'; items: InlineNode[][] }
  | { type: 'math_block'; latex: string; caption?: string; alt?: string }
  | {
      type: 'callout';
      variant: 'tip' | 'important' | 'warning';
      title?: string;
      content: InlineNode[][];
    }
  | {
      type: 'example';
      title: string;
      problem?: InlineNode[];
      steps: Array<{ content: InlineNode[]; reason?: string }>;
      common_mistake?: { wrong: InlineNode[]; fix: InlineNode[] };
    }
  | {
      type: 'table';
      caption?: string;
      headers: InlineNode[][];
      rows: InlineNode[][][];
    }
  | {
      type: 'widget';
      widget_key: string;
      params?: Record<string, string | number | boolean>;
    }
  | { type: 'divider' };

export interface ContentDocument {
  version: 1;
  blocks: ContentBlock[];
}

export type RawImportXUnitRow = [
  id: string,
  code: string,
  title: string,
  gradeLevel: number,
  phase: string,
  studyTrack: string,
  sequenceNo: number,
  learningOutcomesJson: string,
  isPublished: boolean,
];

export type RawImportXLessonRow = [
  id: string,
  unitId: string,
  title: string,
  summary: string,
  contentBody: string,
  estimatedMinutes: number,
  sequenceNo: number,
  isPublished: boolean,
];

export type RawImportXQuestionRow = [
  id: string,
  unitId: string,
  code: string,
  difficulty: string,
  questionType: string,
  prompt: string,
  choicesJson: string,
  correctAnswer: string,
  explanation: string,
  points: number,
  isPublished: boolean,
];

export interface RawImportXBundle {
  units: RawImportXUnitRow[];
  lessons: RawImportXLessonRow[];
  questions: RawImportXQuestionRow[];
}

export interface MigratedActivity {
  legacyRef: string;
  source: 'importx' | 'ekspolog';
  unitCode: TargetUnitCode;
  subunitCode: string | null;
  kind: Exclude<ActivityKind, 'QUIZ'>;
  title: string;
  sortOrder: number;
  estMinutes: number;
  contentJson: ContentDocument;
  widgetKey: string | null;
  tags: string[];
  needsReview: boolean;
  reviewReasons: string[];
}

export interface MigratedOption {
  contentJson: { children: InlineNode[] };
  isCorrect: boolean;
}

export interface MigratedShortAnswerField {
  label: string;
  answer_type: 'number' | 'text' | 'expression';
  accepted: string[];
  numeric_format: 'any' | 'integer';
  tolerance: number;
}

export interface MigratedQuestion {
  legacyRef: string;
  legacyCode: string | null;
  source: 'importx' | 'ekspolog';
  unitCode: TargetUnitCode;
  level: MasteryLevel;
  type: QuestionType;
  stemJson: ContentDocument;
  maxPoints: number;
  partialCredit: boolean;
  shuffleOptions: boolean;
  tags: string[];
  options: MigratedOption[];
  answerSpec: { fields: MigratedShortAnswerField[] } | null;
  explanationJson: ContentDocument;
  needsReview: boolean;
  reviewReasons: string[];
}

export interface MigrationReviewFlag {
  legacyRef: string;
  entity: 'activity' | 'question';
  unitCode: TargetUnitCode;
  reasons: string[];
}

export interface MigrationDroppedItem {
  legacyRef: string;
  legacyUnit: string;
  entity: 'activity' | 'question';
  reason: string;
}

export interface MigrationErrorItem {
  legacyRef: string;
  entity: 'activity' | 'question';
  message: string;
}

export interface MigrationSummaryReport {
  generatedAt: string;
  importx: {
    lessonsTotal: number;
    questionsTotal: number;
    byTargetUnit: Record<string, { activities: number; questions: number }>;
    byQuestionType: Record<QuestionType, number>;
    byLevel: Record<MasteryLevel, number>;
    multiValueConverted: number;
    answerLeakRemoved: number;
    singleShortAnswerCleaned: number;
    mcqComplexConverted: number;
    trueFalseMcqCount: number;
    originalMcqKeyDistribution: Record<string, number>;
    notationNormalizedItems: number;
    strippedHtmlItems: number;
    extraContentPtldvCount: number;
  };
  ekspolog: {
    activitiesTotal: number;
    questionsTotal: number;
    byTargetUnit: Record<string, { activities: number; questions: number }>;
    byLevel: Record<MasteryLevel, number>;
    widgetsEmbedded: string[];
  };
  droppedCount: number;
  needsReviewActivitiesCount: number;
  needsReviewQuestionsCount: number;
  validationErrorsCount: number;
}

export interface MigrationPlan {
  activities: MigratedActivity[];
  questions: MigratedQuestion[];
  reviewFlags: MigrationReviewFlag[];
  droppedItems: MigrationDroppedItem[];
  errors: MigrationErrorItem[];
  summary: MigrationSummaryReport;
}

export const LEGACY_LEVEL_MAP: Record<string, MasteryLevel> = {
  foundation: 'FND',
  application: 'APP',
  advanced: 'ADV',
  mastery: 'MST',
};
