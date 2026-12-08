'use client';

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';

// ─── Reusable Warm-Cream Skeleton Block ───────────────────────────────────────

export interface WarmSkeletonProps {
  className?: string;
  style?: CSSProperties;
}

export function WarmSkeleton({ className = '', style }: WarmSkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={`warm-skeleton-block bg-[#ECE6E0]/80 animate-pulse ${className}`.trim()}
      style={{
        borderRadius: 8,
        ...style,
      }}
    />
  );
}

// ─── Lightweight IntersectionObserver Scroll Reveal (once: true, threshold: 0.08) ─

export interface DashboardRevealProps {
  children: ReactNode;
  delay?: number;
  delayMs?: number;
  className?: string;
  style?: CSSProperties;
}

function getScrollableDashboardRoot(node: HTMLElement): Element | null {
  const candidate =
    node.closest('.dashboard-body') || node.closest('.dashboard-main-scroll');
  if (!candidate) return null;
  const computed = window.getComputedStyle(candidate);
  const overflowY = computed.overflowY;
  if (
    (overflowY === 'auto' || overflowY === 'scroll') &&
    candidate.scrollHeight > candidate.clientHeight
  ) {
    return candidate;
  }
  return null;
}

export function DashboardReveal({
  children,
  delay,
  delayMs = 0,
  className = '',
  style,
}: DashboardRevealProps) {
  const effectiveDelayMs =
    typeof delay === 'number' && Number.isFinite(delay)
      ? Math.max(0, Math.round(delay * 1000))
      : delayMs;
  const ref = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<'hidden' | 'visible' | 'settled'>(() => {
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return 'settled';
    }
    return 'hidden';
  });

  useEffect(() => {
    if (phase === 'settled') return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      const immediateTimer = setTimeout(() => setPhase('settled'), 0);
      return () => clearTimeout(immediateTimer);
    }

    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      const fallbackTimer = setTimeout(() => setPhase('settled'), 0);
      return () => clearTimeout(fallbackTimer);
    }

    let settleTimer: ReturnType<typeof setTimeout> | null = null;
    const triggerVisible = () => {
      setPhase((prev) => (prev === 'settled' ? 'settled' : 'visible'));
      if (settleTimer) clearTimeout(settleTimer);
      settleTimer = setTimeout(() => {
        setPhase('settled');
      }, 580 + effectiveDelayMs);
    };

    const scrollRoot = getScrollableDashboardRoot(node);

    // Safety fallback: never leave a card stuck at opacity: 0 on filter/reload
    const safetyTimer = setTimeout(() => {
      const rect = node.getBoundingClientRect();
      const rootTop = scrollRoot ? scrollRoot.getBoundingClientRect().top : 0;
      const rootBottom = scrollRoot
        ? scrollRoot.getBoundingClientRect().bottom
        : window.innerHeight;
      if (rect.top < rootBottom + 40 && rect.bottom > rootTop - 40) {
        triggerVisible();
      }
    }, Math.max(450, effectiveDelayMs + 250));

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry && entry.isIntersecting) {
          triggerVisible();
          observer.unobserve(node);
          observer.disconnect();
        }
      },
      {
        root: scrollRoot,
        threshold: 0.08,
        rootMargin: '0px 0px -30px 0px',
      }
    );

    observer.observe(node);

    return () => {
      observer.disconnect();
      clearTimeout(safetyTimer);
      if (settleTimer) clearTimeout(settleTimer);
    };
  }, [effectiveDelayMs, phase]);

  const stateClass =
    phase === 'settled'
      ? 'dashboard-reveal is-visible is-settled opacity-100'
      : phase === 'visible'
      ? 'dashboard-reveal is-visible opacity-100 translate-y-0'
      : 'dashboard-reveal opacity-0 translate-y-5';

  return (
    <div
      ref={ref}
      className={`${stateClass} transition-all duration-[550ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${className}`.trim()}
      style={{
        transitionDelay: phase === 'visible' && effectiveDelayMs > 0 ? `${effectiveDelayMs}ms` : undefined,
        ...style,
      }}
    >
      {children}
    </div>
  );
}

// ─── Full-Card Skeleton: Tab "Status Orderan" (Admin & Owner) ─────────────────

export function OrderStatusSkeleton() {
  const pillWidths = [64, 118, 102, 104, 68, 68];
  const rowConfigs = [
    { idW: 126, custW: 108, noteW: 132, sizeW: 84, badgeW: 96 },
    { idW: 130, custW: 94, noteW: 118, sizeW: 76, badgeW: 82 },
    { idW: 124, custW: 116, noteW: 136, sizeW: 90, badgeW: 86 },
    { idW: 128, custW: 102, noteW: 124, sizeW: 78, badgeW: 62 },
    { idW: 126, custW: 112, noteW: 130, sizeW: 86, badgeW: 96 },
    { idW: 130, custW: 98, noteW: 116, sizeW: 80, badgeW: 82 },
    { idW: 124, custW: 110, noteW: 128, sizeW: 84, badgeW: 64 },
  ];

  return (
    <div
      aria-busy="true"
      aria-label="Memuat daftar status orderan"
      className="dashboard-card bg-white border border-[#ECE6E0] rounded-2xl"
      style={{
        backgroundColor: '#FFFFFF',
        border: '1px solid #ECE6E0',
        borderRadius: 16,
        padding: '22px 22px',
      }}
    >
      {/* Header Kartu */}
      <div style={{ marginBottom: 16, display: 'flex', flexDirection: 'column', gap: 7 }}>
        <WarmSkeleton style={{ width: 280, maxWidth: '75%', height: 16, borderRadius: 6 }} />
        <WarmSkeleton style={{ width: 460, maxWidth: '92%', height: 12, borderRadius: 5 }} />
      </div>

      {/* Baris Filter Pill Tabs (Kiri) & Kotak Search (Kanan) */}
      <div
        className="admin-filter-header flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3"
        style={{ marginBottom: 18 }}
      >
        {/* Mobile Dropdown Skeleton */}
        <div className="block lg:hidden admin-status-dropdown-mobile w-full">
          <WarmSkeleton style={{ width: '100%', height: 40, borderRadius: 12 }} />
        </div>

        {/* Desktop Pill Tabs Skeleton */}
        <div
          className="hidden lg:inline-flex admin-status-tabs"
          style={{
            background: '#F8F5F2',
            border: '1px solid #ECE6E0',
            borderRadius: 10,
            padding: 4,
            gap: 4,
            alignItems: 'center',
          }}
        >
          {pillWidths.map((w, idx) => (
            <WarmSkeleton
              key={`order-tab-skel-${idx}`}
              style={{
                width: w,
                height: 28,
                borderRadius: 7,
              }}
            />
          ))}
        </div>

        {/* Search Input Skeleton */}
        <div className="admin-search-wrap w-full lg:w-64 shrink-0">
          <WarmSkeleton style={{ width: '100%', height: 36, borderRadius: 10 }} />
        </div>
      </div>

      {/* Mobile Cards Skeleton (< 1024px) */}
      <div className="block lg:hidden admin-orders-cards-mobile space-y-3">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={`mobile-order-card-skel-${idx}`}
            style={{
              backgroundColor: '#FFFFFF',
              border: '1px solid #ECE6E0',
              borderRadius: 16,
              padding: 14,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <WarmSkeleton style={{ width: 144, height: 14, borderRadius: 6 }} />
              <WarmSkeleton style={{ width: 76, height: 22, borderRadius: 6 }} />
            </div>
            <WarmSkeleton style={{ width: '54%', height: 15, borderRadius: 6 }} />
            <WarmSkeleton style={{ width: '72%', height: 12, borderRadius: 5 }} />
            <WarmSkeleton style={{ width: '100%', height: 38, borderRadius: 12, marginTop: 2 }} />
          </div>
        ))}
      </div>

      {/* Desktop Table Skeleton (7 Baris, Proporsi 7 Kolom Presisi) */}
      <div
        className="hidden lg:block admin-orders-table-desktop w-full overflow-x-auto rounded-2xl border border-[#EAE6E1]"
        style={{ width: '100%', borderRadius: 16, border: '1px solid #EAE6E1', overflowX: 'auto' }}
      >
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: 12.5 }}>
          <thead>
            <tr style={{ borderBottom: '1px solid #ECE6E0' }}>
              <th className="pl-4 pr-3 py-3.5" style={{ padding: '12px 12px 12px 16px' }}>
                <WarmSkeleton style={{ width: 82, height: 11, borderRadius: 4 }} />
              </th>
              <th className="px-3 py-3.5" style={{ padding: '12px 12px' }}>
                <WarmSkeleton style={{ width: 84, height: 11, borderRadius: 4 }} />
              </th>
              <th className="px-3 py-3.5 max-w-[170px]" style={{ padding: '12px 12px', maxWidth: 170 }}>
                <WarmSkeleton style={{ width: 64, height: 11, borderRadius: 4 }} />
              </th>
              <th className="px-3 py-3.5 max-w-[130px]" style={{ padding: '12px 12px', maxWidth: 130 }}>
                <WarmSkeleton style={{ width: 76, height: 11, borderRadius: 4 }} />
              </th>
              <th className="px-3 py-3.5" style={{ padding: '12px 12px' }}>
                <WarmSkeleton style={{ width: 62, height: 11, borderRadius: 4 }} />
              </th>
              <th className="px-3 py-3.5" style={{ padding: '12px 12px' }}>
                <WarmSkeleton style={{ width: 46, height: 11, borderRadius: 4 }} />
              </th>
              <th className="pl-3 pr-4 py-3.5 text-right" style={{ padding: '12px 16px 12px 12px', textAlign: 'right' }}>
                <WarmSkeleton style={{ width: 34, height: 11, borderRadius: 4, marginLeft: 'auto' }} />
              </th>
            </tr>
          </thead>
          <tbody>
            {rowConfigs.map((row, idx) => (
              <tr
                key={`order-row-skel-${idx}`}
                style={{ borderBottom: idx < rowConfigs.length - 1 ? '1px solid #ECE6E0' : 'none' }}
              >
                <td className="pl-4 pr-3 py-3.5" style={{ padding: '14px 12px 14px 16px' }}>
                  <WarmSkeleton style={{ width: row.idW, height: 14, borderRadius: 5 }} />
                </td>
                <td className="px-3 py-3.5" style={{ padding: '14px 12px' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <WarmSkeleton style={{ width: 70, height: 12, borderRadius: 4 }} />
                    <WarmSkeleton style={{ width: 36, height: 10, borderRadius: 4 }} />
                  </div>
                </td>
                <td className="px-3 py-3.5 max-w-[170px]" style={{ padding: '14px 12px', maxWidth: 170 }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 5, maxWidth: 146 }}>
                    <WarmSkeleton style={{ width: row.custW, height: 13, borderRadius: 5 }} />
                    <WarmSkeleton style={{ width: row.noteW, height: 10, borderRadius: 4 }} />
                  </div>
                </td>
                <td className="px-3 py-3.5 max-w-[130px]" style={{ padding: '14px 12px', maxWidth: 130 }}>
                  <WarmSkeleton style={{ width: row.sizeW, height: 12, borderRadius: 5 }} />
                </td>
                <td className="px-3 py-3.5" style={{ padding: '14px 12px' }}>
                  <WarmSkeleton style={{ width: 84, height: 26, borderRadius: 9999 }} />
                </td>
                <td className="px-3 py-3.5" style={{ padding: '14px 12px' }}>
                  <WarmSkeleton style={{ width: row.badgeW, height: 22, borderRadius: 6 }} />
                </td>
                <td className="pl-3 pr-4 py-3.5 text-right" style={{ padding: '14px 16px 14px 12px', textAlign: 'right' }}>
                  <WarmSkeleton style={{ width: 94, height: 28, borderRadius: 9999, marginLeft: 'auto' }} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination Bar Skeleton */}
      <div
        style={{
          marginTop: 18,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <WarmSkeleton style={{ width: 196, height: 13, borderRadius: 5 }} />
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <WarmSkeleton style={{ width: 36, height: 36, borderRadius: '50%' }} />
          <WarmSkeleton style={{ width: 36, height: 36, borderRadius: '50%' }} />
          <WarmSkeleton style={{ width: 36, height: 36, borderRadius: '50%' }} />
        </div>
      </div>
    </div>
  );
}

// ─── Full-Page Skeleton: Tab "Import Penjualan Offline" (Admin & Owner) ───────

export function OfflineSalesImportSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Memuat halaman import penjualan offline"
      style={{ display: 'flex', flexDirection: 'column', gap: 24 }}
    >
      {/* 1. Kartu Dropzone Unggah Berkas + Panduan 4 Baris Kolom */}
      <div
        className="dashboard-card bg-white border border-[#ECE6E0] rounded-2xl"
        style={{
          backgroundColor: '#FFFFFF',
          border: '1px solid #ECE6E0',
          borderRadius: 16,
          padding: '24px 28px',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 20,
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <WarmSkeleton style={{ width: 270, maxWidth: '80vw', height: 15, borderRadius: 6 }} />
            <WarmSkeleton style={{ width: 390, maxWidth: '85vw', height: 12, borderRadius: 5 }} />
          </div>
          <WarmSkeleton style={{ width: 168, height: 36, borderRadius: 9999 }} />
        </div>

        {/* Dashed Dropzone Skeleton */}
        <div
          className="border-dashed"
          style={{
            border: '1.5px dashed #DDD6CE',
            backgroundColor: 'rgba(236, 230, 224, 0.24)',
            borderRadius: 14,
            padding: '36px 20px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 16,
            gap: 10,
          }}
        >
          <WarmSkeleton style={{ width: 52, height: 52, borderRadius: '50%' }} />
          <WarmSkeleton style={{ width: 196, height: 15, borderRadius: 6 }} />
          <WarmSkeleton style={{ width: 254, height: 12, borderRadius: 5, marginBottom: 6 }} />
          <WarmSkeleton style={{ width: 184, height: 38, borderRadius: 9999 }} />
        </div>

        {/* Panduan 4 Baris Format Kolom Skeleton */}
        <div
          style={{
            marginTop: 20,
            paddingTop: 20,
            borderTop: '1px solid #ECE6E0',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 14 }}>
            <WarmSkeleton style={{ width: 290, maxWidth: '80%', height: 14, borderRadius: 5 }} />
            <WarmSkeleton style={{ width: 410, maxWidth: '92%', height: 12, borderRadius: 5 }} />
          </div>

          <div style={{ borderTop: '1px solid #ECE6E0' }}>
            {[92, 128, 104, 84].map((colW, idx) => (
              <div
                key={`guide-col-skel-${idx}`}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 16,
                  padding: '11px 4px',
                  borderBottom: idx < 3 ? '1px solid #ECE6E0' : 'none',
                  flexWrap: 'wrap',
                }}
              >
                <WarmSkeleton style={{ width: colW, height: 13, borderRadius: 5 }} />
                <WarmSkeleton style={{ width: '58%', minWidth: 180, height: 12, borderRadius: 5 }} />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 2. Baris 3 Kartu Metrik Ringkasan Sejajar Horizontal */}
      <div
        className="offline-summary-metrics-grid grid grid-cols-1 md:grid-cols-3 gap-4 w-full"
        style={{ width: '100%' }}
      >
        {[0, 1, 2].map((idx) => (
          <div
            key={`offline-metric-skel-${idx}`}
            className="dashboard-card bg-white border border-[#ECE6E0] rounded-2xl"
            style={{
              backgroundColor: '#FFFFFF',
              border: '1px solid #ECE6E0',
              borderRadius: 16,
              padding: '18px 22px',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              minWidth: 0,
            }}
          >
            <WarmSkeleton style={{ width: '56%', height: 11, borderRadius: 5 }} />
            <WarmSkeleton style={{ width: '68%', height: 22, borderRadius: 6 }} />
          </div>
        ))}
      </div>

      {/* 3. Kerangka Tabel Riwayat Berkas di Bagian Bawah */}
      <div
        className="dashboard-card bg-white border border-[#ECE6E0] rounded-2xl"
        style={{
          backgroundColor: '#FFFFFF',
          border: '1px solid #ECE6E0',
          borderRadius: 16,
          padding: '24px 28px',
        }}
      >
        <WarmSkeleton style={{ width: 248, maxWidth: '75%', height: 15, borderRadius: 6, marginBottom: 16 }} />
        <div
          className="w-full overflow-x-auto rounded-2xl border border-[#EAE6E1]"
          style={{ width: '100%', borderRadius: 16, border: '1px solid #EAE6E1', overflowX: 'auto' }}
        >
          <table style={{ width: '100%', minWidth: 620, borderCollapse: 'collapse', textAlign: 'left', fontSize: 13 }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #ECE6E0' }}>
                <th style={{ padding: '11px 14px' }}>
                  <WarmSkeleton style={{ width: 88, height: 11, borderRadius: 4 }} />
                </th>
                <th style={{ padding: '11px 14px' }}>
                  <WarmSkeleton style={{ width: 88, height: 11, borderRadius: 4 }} />
                </th>
                <th style={{ padding: '11px 14px' }}>
                  <WarmSkeleton style={{ width: 108, height: 11, borderRadius: 4 }} />
                </th>
                <th style={{ padding: '11px 14px' }}>
                  <WarmSkeleton style={{ width: 92, height: 11, borderRadius: 4 }} />
                </th>
                <th style={{ padding: '11px 14px', textAlign: 'right' }}>
                  <WarmSkeleton style={{ width: 38, height: 11, borderRadius: 4, marginLeft: 'auto' }} />
                </th>
              </tr>
            </thead>
            <tbody>
              {[0, 1, 2].map((idx) => (
                <tr key={`batch-row-skel-${idx}`} style={{ borderBottom: idx < 2 ? '1px solid #ECE6E0' : 'none' }}>
                  <td style={{ padding: '14px' }}>
                    <WarmSkeleton style={{ width: 184, height: 13, borderRadius: 5 }} />
                  </td>
                  <td style={{ padding: '14px' }}>
                    <WarmSkeleton style={{ width: 122, height: 12, borderRadius: 5 }} />
                  </td>
                  <td style={{ padding: '14px' }}>
                    <WarmSkeleton style={{ width: 64, height: 12, borderRadius: 5 }} />
                  </td>
                  <td style={{ padding: '14px' }}>
                    <WarmSkeleton style={{ width: 104, height: 13, borderRadius: 5 }} />
                  </td>
                  <td style={{ padding: '14px', textAlign: 'right' }}>
                    <WarmSkeleton style={{ width: 108, height: 30, borderRadius: 9999, marginLeft: 'auto' }} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
