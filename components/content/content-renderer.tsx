import { AlertTriangle, BookMarked, CheckCircle2, Info, Lightbulb } from 'lucide-react';
import { MathFormula } from '@/components/math/math-formula';
import { WidgetBlockView } from '@/components/widgets/registry';
import type {
  CalloutVariant,
  ContentBlock,
  ContentDocument,
  InlineNode,
} from '@/lib/content/schema';

export function InlineNodesRenderer({
  nodes,
  keyPrefix,
}: {
  nodes: InlineNode[];
  keyPrefix: string;
}) {
  return <>{renderInlineNodes(nodes, keyPrefix)}</>;
}

function renderInlineNodes(nodes: InlineNode[], keyPrefix: string) {
  return nodes.map((node, index) => {
    const key = `${keyPrefix}-${index}`;
    if (node.type === 'math') {
      return <MathFormula key={key} latex={node.latex} displayMode={false} />;
    }

    let content: React.ReactNode = node.text;
    if (node.bold && node.italic) {
      content = (
        <strong className="font-semibold">
          <em>{node.text}</em>
        </strong>
      );
    } else if (node.bold) {
      content = <strong className="font-semibold text-[var(--ink)]">{node.text}</strong>;
    } else if (node.italic) {
      content = <em>{node.text}</em>;
    }

    return <span key={key}>{content}</span>;
  });
}

const CALLOUT_CONFIG: Record<
  CalloutVariant,
  {
    defaultTitle: string;
    containerClass: string;
    iconClass: string;
    Icon: typeof Lightbulb;
  }
> = {
  tip: {
    defaultTitle: 'Tips cepat',
    containerClass: 'border-[var(--forest)] bg-[var(--forest-soft)]',
    iconClass: 'text-[var(--forest)]',
    Icon: Lightbulb,
  },
  important: {
    defaultTitle: 'Catatan penting',
    containerClass: 'border-[var(--line-strong)] bg-[var(--mustard-soft)]',
    iconClass: 'text-[var(--ink)]',
    Icon: Info,
  },
  warning: {
    defaultTitle: 'Perhatian',
    containerClass: 'border-[var(--bad)] bg-[var(--bad-soft)]',
    iconClass: 'text-[var(--bad)]',
    Icon: AlertTriangle,
  },
};

function renderBlock(block: ContentBlock, index: number) {
  const key = `block-${index}`;

  switch (block.type) {
    case 'heading': {
      if (block.level === 2) {
        return (
          <h2
            key={key}
            className="pt-3 font-display text-[22px] leading-[1.2] font-bold text-[var(--ink)] sm:text-[26px]"
          >
            {block.text}
          </h2>
        );
      }
      return (
        <h3
          key={key}
          className="pt-2 font-display text-[18px] leading-[1.25] font-semibold text-[var(--ink)] sm:text-[20px]"
        >
          {block.text}
        </h3>
      );
    }

    case 'paragraph':
      return (
        <p
          key={key}
          className="max-w-[64ch] text-[17px] leading-[1.6] text-[var(--ink)] sm:text-[18px]"
        >
          {renderInlineNodes(block.children, key)}
        </p>
      );

    case 'list': {
      const ListTag = block.style === 'ordered' ? 'ol' : 'ul';
      const listClass =
        block.style === 'ordered'
          ? 'list-decimal space-y-2 pl-6 text-[17px] leading-[1.6] text-[var(--ink)] sm:text-[18px]'
          : 'list-disc space-y-2 pl-6 text-[17px] leading-[1.6] text-[var(--ink)] sm:text-[18px]';
      return (
        <ListTag key={key} className={listClass}>
          {block.items.map((item, itemIdx) => (
            <li key={`${key}-item-${itemIdx}`} className="max-w-[62ch]">
              {renderInlineNodes(item, `${key}-item-${itemIdx}`)}
            </li>
          ))}
        </ListTag>
      );
    }

    case 'math_block':
      return (
        <figure key={key} className="space-y-1.5">
          <MathFormula latex={block.latex} displayMode alt={block.alt} />
          {block.caption && (
            <figcaption className="text-center text-sm text-[var(--ink-muted)]">
              {block.caption}
            </figcaption>
          )}
        </figure>
      );

    case 'image': {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        block.asset_id,
      );
      return (
        <figure
          key={key}
          className="space-y-2 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-3 sm:p-4"
        >
          {isUuid ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={`/api/media/${block.asset_id}`}
              alt={block.alt}
              loading="lazy"
              className="mx-auto max-h-[420px] w-auto max-w-full rounded-[10px] object-contain"
            />
          ) : (
            <p className="text-sm font-medium text-[var(--ink)]">{block.alt}</p>
          )}
          {block.caption && (
            <figcaption className="text-center text-sm text-[var(--ink-muted)]">
              {block.caption}
            </figcaption>
          )}
        </figure>
      );
    }

    case 'callout': {
      const cfg = CALLOUT_CONFIG[block.variant];
      const Icon = cfg.Icon;
      return (
        <aside
          key={key}
          className={`rounded-[16px] border p-4 sm:p-5 ${cfg.containerClass}`}
          aria-label={block.title || cfg.defaultTitle}
        >
          <div className="flex items-start gap-3">
            <Icon
              size={20}
              strokeWidth={1.75}
              aria-hidden="true"
              className={`mt-0.5 shrink-0 ${cfg.iconClass}`}
            />
            <div className="min-w-0 flex-1 space-y-2">
              <p className="font-display text-base font-bold text-[var(--ink)]">
                {block.title || cfg.defaultTitle}
              </p>
              <div className="space-y-2 text-[16px] leading-[1.6] text-[var(--ink)]">
                {block.content.map((para, pIdx) => (
                  <p key={`${key}-p-${pIdx}`}>{renderInlineNodes(para, `${key}-p-${pIdx}`)}</p>
                ))}
              </div>
            </div>
          </div>
        </aside>
      );
    }

    case 'example':
      return (
        <section
          key={key}
          aria-label={block.title}
          className="rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6"
        >
          <div className="flex items-center gap-2.5">
            <BookMarked
              size={20}
              strokeWidth={1.75}
              aria-hidden="true"
              className="shrink-0 text-[var(--forest)]"
            />
            <h3 className="font-display text-lg font-bold text-[var(--ink)]">{block.title}</h3>
          </div>

          {block.problem && (
            <div className="mt-3 rounded-[12px] border border-[var(--line)] bg-[var(--paper)] px-4 py-3 text-[17px] leading-[1.6] text-[var(--ink)]">
              {renderInlineNodes(block.problem, `${key}-prob`)}
            </div>
          )}

          <ol className="mt-4 space-y-3">
            {block.steps.map((step, sIdx) => (
              <li
                key={`${key}-step-${sIdx}`}
                className="flex items-start gap-3 rounded-[12px] border border-[var(--line)] bg-[var(--paper)] px-4 py-3"
              >
                <span className="tabular-nums mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--forest-soft)] text-xs font-bold text-[var(--forest)]">
                  {sIdx + 1}
                </span>
                <div className="min-w-0 flex-1 space-y-1 text-[16px] leading-[1.6] text-[var(--ink)]">
                  <div>{renderInlineNodes(step.content, `${key}-step-${sIdx}`)}</div>
                  {step.reason && (
                    <p className="text-sm leading-[1.45] text-[var(--ink-muted)]">
                      Alasan strategi: {step.reason}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ol>

          {block.common_mistake && (
            <div className="mt-4 space-y-2 rounded-[12px] border border-[var(--line)] bg-[var(--mustard-soft)] px-4 py-3 text-sm leading-[1.5] text-[var(--ink)]">
              <p className="flex items-center gap-1.5 font-semibold">
                <AlertTriangle
                  size={16}
                  strokeWidth={1.75}
                  aria-hidden="true"
                  className="shrink-0"
                />
                <span>Kesalahan umum yang sering terjadi</span>
              </p>
              <p>{renderInlineNodes(block.common_mistake.wrong, `${key}-wrong`)}</p>
              <p className="flex items-start gap-1.5 pt-1 text-[var(--ok)]">
                <CheckCircle2
                  size={16}
                  strokeWidth={1.75}
                  aria-hidden="true"
                  className="mt-0.5 shrink-0"
                />
                <span className="text-[var(--ink)]">
                  <strong>Perbaikan:</strong>{' '}
                  {renderInlineNodes(block.common_mistake.fix, `${key}-fix`)}
                </span>
              </p>
            </div>
          )}
        </section>
      );

    case 'table':
      return (
        <div key={key} className="space-y-1.5">
          <div className="max-w-full overflow-x-auto rounded-[12px] border border-[var(--line)] bg-[var(--surface)]">
            <table className="w-full border-collapse text-left text-sm sm:text-base">
              <thead className="border-b border-[var(--line)] bg-[var(--paper)]">
                <tr>
                  {block.headers.map((headerCell, hIdx) => (
                    <th
                      key={`${key}-h-${hIdx}`}
                      className="px-4 py-3 font-semibold text-[var(--ink)]"
                    >
                      {renderInlineNodes(headerCell, `${key}-h-${hIdx}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {block.rows.map((row, rIdx) => (
                  <tr key={`${key}-r-${rIdx}`}>
                    {row.map((cell, cIdx) => (
                      <td
                        key={`${key}-r-${rIdx}-c-${cIdx}`}
                        className="px-4 py-3 text-[var(--ink)]"
                      >
                        {renderInlineNodes(cell, `${key}-r-${rIdx}-c-${cIdx}`)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {block.caption && (
            <p className="text-center text-sm text-[var(--ink-muted)]">{block.caption}</p>
          )}
        </div>
      );

    case 'widget':
      return <WidgetBlockView key={key} widgetKey={block.widget_key} params={block.params} />;

    case 'divider':
      return <hr key={key} className="my-2 border-t border-[var(--line)]" />;
  }
}

export interface ContentRendererProps {
  document: ContentDocument;
  emptyText?: string;
}

/**
 * Renderer blok konten terstruktur skema 9.1 (tanpa HTML mentah).
 */
export function ContentRenderer({
  document,
  emptyText = 'Materi untuk bagian ini belum diisi.',
}: ContentRendererProps) {
  if (document.blocks.length === 0) {
    return (
      <div className="rounded-[12px] border border-[var(--line)] bg-[var(--surface)] px-4 py-4 text-sm text-[var(--ink-muted)]">
        {emptyText}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {document.blocks.map((block, index) => renderBlock(block, index))}
    </div>
  );
}
