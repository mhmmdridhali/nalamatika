'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';

export const PUBLIC_NAV_ITEMS = [
  { id: 'beranda', label: 'Beranda', mobileLabel: 'Beranda', href: '/#beranda', isRoute: false },
  {
    id: 'cara-belajar',
    label: 'Cara Belajar',
    mobileLabel: 'Belajar',
    href: '/#cara-belajar',
    isRoute: false,
  },
  {
    id: 'level-penguasaan',
    label: '4 Level',
    mobileLabel: '4 Level',
    href: '/#level-penguasaan',
    isRoute: false,
  },
  {
    id: 'katalog',
    label: 'Katalog Bab',
    mobileLabel: 'Katalog',
    href: '/#katalog',
    isRoute: false,
  },
  { id: 'widget', label: 'Widget', mobileLabel: 'Widget', href: '/widget', isRoute: true },
] as const;

export type PublicNavSectionId = (typeof PUBLIC_NAV_ITEMS)[number]['id'];

interface UnderlineIndicator {
  left: number;
  width: number;
  visible: boolean;
}

export interface PublicNavLinksProps {
  activeSection: PublicNavSectionId | null;
  onItemClick: (id: PublicNavSectionId, event: React.MouseEvent<HTMLAnchorElement>) => void;
}

/**
 * Navigasi menu desktop dengan garis bawah kontinu yang meluncur mulus mengikuti posisi scroll
 * dan berpindah responsif saat kursor diarahkan ke tiap item menu.
 */
export function PublicNavLinks({ activeSection, onItemClick }: PublicNavLinksProps) {
  const [hoveredId, setHoveredId] = useState<PublicNavSectionId | null>(null);
  const [indicator, setIndicator] = useState<UnderlineIndicator>({
    left: 0,
    width: 0,
    visible: false,
  });

  const navRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<Partial<Record<PublicNavSectionId, HTMLAnchorElement | null>>>({});

  const visualTargetId = hoveredId ?? activeSection;

  const measureIndicator = useCallback((targetId: PublicNavSectionId | null) => {
    const container = navRef.current;
    if (!container || !targetId) {
      setIndicator((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }

    const el = itemRefs.current[targetId];
    if (!el) return;

    setIndicator({
      left: el.offsetLeft + 8,
      width: Math.max(16, el.offsetWidth - 16),
      visible: true,
    });
  }, []);

  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => {
      measureIndicator(visualTargetId);
    });

    const container = navRef.current;
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' && container
        ? new ResizeObserver(() => measureIndicator(visualTargetId))
        : null;

    if (resizeObserver && container) {
      resizeObserver.observe(container);
    }

    const onResize = () => measureIndicator(visualTargetId);
    window.addEventListener('resize', onResize);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', onResize);
    };
  }, [visualTargetId, measureIndicator]);

  return (
    <div
      ref={navRef}
      onMouseLeave={() => setHoveredId(null)}
      className="relative hidden items-center gap-1 min-[900px]:flex"
    >
      {PUBLIC_NAV_ITEMS.map((item) => {
        const isCurrent = activeSection === item.id;
        const isHighlighted = visualTargetId === item.id;

        return (
          <Link
            key={item.id}
            ref={(node) => {
              itemRefs.current[item.id] = node;
            }}
            href={item.href}
            aria-current={isCurrent ? (item.isRoute ? 'page' : 'location') : undefined}
            onMouseEnter={() => setHoveredId(item.id)}
            onFocus={() => setHoveredId(item.id)}
            onBlur={() => setHoveredId(null)}
            onClick={(event) => onItemClick(item.id, event)}
            className={[
              'inline-flex min-h-[44px] items-center rounded-[10px] px-3.5 text-sm font-semibold whitespace-nowrap transition-colors duration-200 hover:bg-[var(--surface-soft)]/75',
              isHighlighted
                ? 'text-[var(--forest)]'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink)]',
            ].join(' ')}
          >
            {item.label}
          </Link>
        );
      })}

      {/* Garis bawah kontinu yang meluncur mulus */}
      <span
        aria-hidden="true"
        style={{
          transform: `translate3d(${indicator.left}px, 0, 0)`,
          width: `${indicator.width}px`,
          opacity: indicator.visible ? 1 : 0,
        }}
        className="pointer-events-none absolute bottom-1 left-0 h-[2.5px] rounded-full bg-[var(--forest)] transition-[transform,width,opacity] duration-300 ease-[var(--ease-out)]"
      />
    </div>
  );
}
