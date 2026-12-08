'use client';

import { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { notFound, useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'motion/react';
import {
  DashboardReveal,
  WarmSkeleton,
} from '@/components/dashboard/DashboardMotionSkeleton';
import { DINAIL_ASSETS } from '@/constants/assets';
import { useRole } from '@/context/RoleContext';
import OrderStatusView from '@/components/dashboard/OrderStatusView';
import OfflineSalesImportView from '@/components/dashboard/OfflineSalesImportView';
import {
  type AdminOrder,
  type OfflineSaleItem,
  type OfflineBatch,
  formatRupiah,
  parseNominal,
  normalizeOrderStatus,
  fetchConsultationsWithAuth,
  loadAllConsultations,
  loadOfflineSales,
  loadOfflineBatches,
  IconClipboard,
  IconUploadCloud,
  IconRefresh,
  IconCheck,
} from '@/components/dashboard/dashboardShared';

// ─── Types ───────────────────────────────────────────────────────────────────

type OwnerMenu = 'penjualan' | 'insight' | 'orderan' | 'import';
type TimeRange = '7d' | '30d' | 'bulan' | 'semua';
type RecentChannelFilter = 'Semua' | 'Online' | 'Offline';

interface RecentTransaction {
  id: string;
  displayCode: string;
  customerName: string;
  itemName: string;
  channel: 'Online' | 'Offline';
  nominal: number;
  dateLabel: string;
  sortTimestamp: number;
}

interface DailySeries {
  date: string;      // 'DD MMM'
  online: number;
  offline: number;
}

interface DesignTrend {
  name: string;
  score: number;    // 0-100
  soldSets: number;
  sharePct: number;
  delta: 'up' | 'down' | 'flat';
}

interface NailShapeShare {
  shape: string;
  pct: number;
}

interface SizeShare {
  label: string;
  pct: number;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function isApproved(status: string): boolean {
  return normalizeOrderStatus(status) === 'disetujui';
}

const ID_MONTH_MAP: Record<string, number> = {
  jan: 0, januari: 0,
  feb: 1, februari: 1,
  mar: 2, maret: 2,
  apr: 3, april: 3,
  mei: 4, may: 4,
  jun: 5, juni: 5,
  jul: 6, juli: 6,
  agu: 7, agt: 7, agustus: 7, aug: 7,
  sep: 8, sept: 8, september: 8,
  okt: 9, oktober: 9, oct: 9,
  nov: 10, november: 10,
  des: 11, desember: 11, dec: 11,
};

function startOfLocalDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function toDayKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatDayLabel(d: Date): string {
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
}

function parseTransactionDate(input: string | undefined): Date | null {
  if (!input) return null;
  const trimmed = String(input).trim();
  if (!trimmed) return null;

  // Format ISO YYYY-MM-DD (hindari pergeseran timezone UTC)
  const isoMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    const dt = new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
    if (!isNaN(dt.getTime())) return startOfLocalDay(dt);
  }

  // Format DD/MM/YYYY atau DD-MM-YYYY (umum dari impor Excel)
  const dmyMatch = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (dmyMatch) {
    const dt = new Date(Number(dmyMatch[3]), Number(dmyMatch[2]) - 1, Number(dmyMatch[1]));
    if (!isNaN(dt.getTime())) return startOfLocalDay(dt);
  }

  // Format lokal Indonesia: "25 Nov 2026, 14:30" atau "25 Nov 2026"
  const idMatch = trimmed.match(/(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/);
  if (idMatch) {
    const monthIdx = ID_MONTH_MAP[idMatch[2].toLowerCase()];
    if (monthIdx !== undefined) {
      const dt = new Date(Number(idMatch[3]), monthIdx, Number(idMatch[1]));
      if (!isNaN(dt.getTime())) return startOfLocalDay(dt);
    }
  }

  const parsed = new Date(trimmed);
  if (!isNaN(parsed.getTime())) return startOfLocalDay(parsed);
  return null;
}

function formatShortDate(d: Date): string {
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function parseTransactionSortTime(rawDate: string | undefined, fallbackIso?: string): number {
  const day = parseTransactionDate(rawDate) ?? parseTransactionDate(fallbackIso);
  if (!day) return 0;

  let ms = day.getTime();
  if (rawDate) {
    const timeMatch = String(rawDate).match(/(\d{1,2})[:.](\d{2})/);
    if (timeMatch) {
      const hours = Math.min(23, Number(timeMatch[1]));
      const minutes = Math.min(59, Number(timeMatch[2]));
      ms += (hours * 60 + minutes) * 60_000;
      return ms;
    }
  }

  if (fallbackIso) {
    const fb = new Date(fallbackIso);
    if (!isNaN(fb.getTime()) && toDayKey(fb) === toDayKey(day)) {
      return fb.getTime();
    }
  }

  return ms;
}

function isWithinTimeRange(txDay: Date, timeRange: TimeRange, today: Date): boolean {
  if (timeRange === 'semua') return true;
  if (timeRange === '7d') {
    const start = new Date(today);
    start.setDate(start.getDate() - 6);
    return txDay >= start && txDay <= today;
  }
  if (timeRange === '30d') {
    const start = new Date(today);
    start.setDate(start.getDate() - 29);
    return txDay >= start && txDay <= today;
  }
  // 'bulan'
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
  return txDay >= monthStart && txDay <= today;
}

// ─── Demo / Fallback Data ─────────────────────────────────────────────────────

function buildDemoDailySeries(startDate: Date, endDate: Date): DailySeries[] {
  const series: DailySeries[] = [];
  const cursor = startOfLocalDay(startDate);
  const end = startOfLocalDay(endDate);
  let idx = 0;

  while (cursor <= end) {
    const label = formatDayLabel(cursor);
    const baseOnline = 385000 + Math.sin(idx * 0.6) * 180000 + Math.cos(idx * 1.1) * 45000;
    const baseOffline = 245000 + Math.cos(idx * 0.4) * 120000 + Math.sin(idx * 0.9) * 30000;
    series.push({
      date: label,
      online: Math.max(80000, Math.round(baseOnline)),
      offline: Math.max(50000, Math.round(baseOffline)),
    });
    cursor.setDate(cursor.getDate() + 1);
    idx += 1;
  }
  return series;
}

function buildForecastSeries(): { date: string; actual: number | null; predicted: number | null; lo: number | null; hi: number | null }[] {
  const series: { date: string; actual: number | null; predicted: number | null; lo: number | null; hi: number | null }[] = [];
  const now = new Date(2026, 10, 25);
  for (let i = 29; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const label = d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
    const val = 455000 + Math.sin(i * 0.5) * 160000 + Math.cos(i * 0.8) * 40000;
    series.push({ date: label, actual: Math.round(val), predicted: null, lo: null, hi: null });
  }
  for (let i = 1; i <= 14; i++) {
    const d = new Date(now);
    d.setDate(d.getDate() + i);
    const label = d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
    const baseVal = 490000 + i * 8000 + Math.sin(i * 0.7) * 60000;
    const spread = 90000 + i * 5000;
    series.push({
      date: label,
      actual: null,
      predicted: Math.round(baseVal),
      lo: Math.round(baseVal - spread),
      hi: Math.round(baseVal + spread),
    });
  }
  return series;
}

const DEMO_DESIGN_TRENDS: DesignTrend[] = [
  { name: 'Glazed Donut', score: 92, soldSets: 26, sharePct: 28, delta: 'up' },
  { name: 'Blush Chrome Gradient', score: 84, soldSets: 22, sharePct: 24, delta: 'up' },
  { name: 'Milky French Classic', score: 76, soldSets: 18, sharePct: 19, delta: 'flat' },
  { name: 'Jelly Nails Pastel', score: 68, soldSets: 15, sharePct: 16, delta: 'up' },
  { name: 'Dark Floral Noir', score: 55, soldSets: 12, sharePct: 13, delta: 'down' },
];

const DEMO_NAIL_SHAPES: NailShapeShare[] = [
  { shape: 'Almond', pct: 38 },
  { shape: 'Coffin', pct: 27 },
  { shape: 'Oval', pct: 18 },
  { shape: 'Square', pct: 11 },
  { shape: 'Stiletto', pct: 6 },
];

const DEMO_SIZE_SHARES: SizeShare[] = [
  { label: 'XS', pct: 14 },
  { label: 'S', pct: 29 },
  { label: 'M', pct: 36 },
  { label: 'L', pct: 21 },
];

// ─── SVG Icons ────────────────────────────────────────────────────────────────

function IconTrendLine({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
      <polyline points="16 7 22 7 22 13" />
    </svg>
  );
}

function IconTarget({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="12" r="6" />
      <circle cx="12" cy="12" r="2" />
    </svg>
  );
}

function IconArrowLeft({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="19" y1="12" x2="5" y2="12" />
      <polyline points="12 19 5 12 12 5" />
    </svg>
  );
}

function IconArrowRight({ size = 14 }: { size?: number }) {
  return (
    <svg className="w-3.5 h-3.5" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="5" y1="12" x2="19" y2="12" />
      <polyline points="12 5 19 12 12 19" />
    </svg>
  );
}

function IconTrendUpBadge({ size = 12 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
      <polyline points="16 7 22 7 22 13" />
    </svg>
  );
}

function IconTrendDownBadge({ size = 12 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="22 17 13.5 8.5 8.5 13.5 2 7" />
      <polyline points="16 17 22 17 22 11" />
    </svg>
  );
}

function IconTrendFlatBadge({ size = 12 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="5" y1="12" x2="19" y2="12" />
      <polyline points="14 7 19 12 14 17" />
    </svg>
  );
}

function IconInfo({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <line x1="12" y1="16" x2="12.01" y2="16" />
    </svg>
  );
}

function IconUsers({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

function IconStar({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
    </svg>
  );
}

function IconClock({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  );
}

function IconRepeat({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="17 1 21 5 17 9" />
      <path d="M3 11V9a4 4 0 0 1 4-4h14" />
      <polyline points="7 23 3 19 7 15" />
      <path d="M21 13v2a4 4 0 0 1-4 4H3" />
    </svg>
  );
}

// ─── Chart Scale & Monotone Curve Helpers ─────────────────────────────────────

function computeNiceYScale(rawMax: number): { niceMax: number; ticks: number[] } {
  if (!Number.isFinite(rawMax) || rawMax <= 0) {
    return { niceMax: 150_000, ticks: [0, 50_000, 100_000, 150_000] };
  }

  const paddedMax = rawMax * 1.05;
  const cleanSteps = [
    10_000,
    20_000,
    25_000,
    50_000,
    100_000,
    150_000,
    200_000,
    250_000,
    500_000,
    1_000_000,
    2_000_000,
    2_500_000,
    5_000_000,
    10_000_000,
    25_000_000,
  ];

  for (const step of cleanSteps) {
    const intervals = Math.max(3, Math.ceil(paddedMax / step));
    if (intervals <= 4) {
      const niceMax = step * intervals;
      const ticks = Array.from({ length: intervals + 1 }, (_, idx) => idx * step);
      return { niceMax, ticks };
    }
  }

  const rawStep = paddedMax / 4;
  const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const norm = rawStep / mag;
  const mult = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10;
  const step = mult * mag;
  const intervals = Math.max(3, Math.ceil(paddedMax / step));
  const niceMax = step * intervals;
  const ticks = Array.from({ length: intervals + 1 }, (_, idx) => idx * step);
  return { niceMax, ticks };
}

function formatAxisTick(val: number): string {
  if (val === 0) return '0';
  if (val >= 1_000_000) {
    const m = val / 1_000_000;
    return `${Number.isInteger(m) ? m : Number(m.toFixed(2))}M`;
  }
  if (val >= 1_000) {
    return `${Math.round(val / 1_000)}K`;
  }
  return String(Math.round(val));
}

function buildMonotoneCubicPath(pts: { x: number; y: number }[], baselineY: number): string {
  const n = pts.length;
  if (n === 0) return '';
  if (n === 1) return `M${pts[0].x.toFixed(2)},${pts[0].y.toFixed(2)}`;
  if (n === 2) {
    return `M${pts[0].x.toFixed(2)},${pts[0].y.toFixed(2)} L${pts[1].x.toFixed(2)},${pts[1].y.toFixed(2)}`;
  }

  const d: number[] = new Array(n - 1);
  for (let k = 0; k < n - 1; k++) {
    const dx = pts[k + 1].x - pts[k].x;
    d[k] = dx !== 0 ? (pts[k + 1].y - pts[k].y) / dx : 0;
  }

  const m: number[] = new Array(n);
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let k = 1; k < n - 1; k++) {
    if (d[k - 1] * d[k] <= 0) {
      m[k] = 0;
    } else {
      m[k] = (d[k - 1] + d[k]) / 2;
    }
  }

  for (let k = 0; k < n - 1; k++) {
    if (Math.abs(d[k]) < 1e-9) {
      m[k] = 0;
      m[k + 1] = 0;
    } else {
      const alpha = m[k] / d[k];
      const beta = m[k + 1] / d[k];
      const hypot = Math.hypot(alpha, beta);
      if (hypot > 3) {
        const tau = 3 / hypot;
        m[k] = tau * alpha * d[k];
        m[k + 1] = tau * beta * d[k];
      }
    }
  }

  let path = `M${pts[0].x.toFixed(2)},${pts[0].y.toFixed(2)}`;
  for (let k = 0; k < n - 1; k++) {
    const dx = (pts[k + 1].x - pts[k].x) / 3;
    const cp1x = pts[k].x + dx;
    const cp1y = Math.min(baselineY, pts[k].y + m[k] * dx);
    const cp2x = pts[k + 1].x - dx;
    const cp2y = Math.min(baselineY, pts[k + 1].y - m[k + 1] * dx);
    path += ` C${cp1x.toFixed(2)},${cp1y.toFixed(2)} ${cp2x.toFixed(2)},${cp2y.toFixed(2)} ${pts[k + 1].x.toFixed(2)},${pts[k + 1].y.toFixed(2)}`;
  }
  return path;
}

// ─── SVG Chart Components ─────────────────────────────────────────────────────

function AreaLineChart({
  series,
  height = 180,
  colorOnline = '#141413',
  colorOffline = '#F37338',
}: {
  series: DailySeries[];
  height?: number;
  colorOnline?: string;
  colorOffline?: string;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const width = 600;
  const padL = 48;
  const padR = 28;
  const padT = 12;
  const padB = 32;
  const chartW = width - padL - padR;
  const chartH = height - padT - padB;
  const baselineY = padT + chartH;
  const n = series.length;
  if (n === 0) return null;

  const totalValues = series.flatMap((d) => [d.online, d.offline]);
  const rawMax = Math.max(...totalValues, 0);
  const { niceMax, ticks } = computeNiceYScale(rawMax);
  const xOf = (i: number) => (n === 1 ? padL + chartW / 2 : padL + (i / (n - 1)) * chartW);
  const yOf = (v: number) => baselineY - (Math.max(0, v) / niceMax) * chartH;

  const onlinePts = series.map((d, i) => ({ x: xOf(i), y: yOf(d.online) }));
  const offlinePts = series.map((d, i) => ({ x: xOf(i), y: yOf(d.offline) }));
  const onlinePath = buildMonotoneCubicPath(onlinePts, baselineY);
  const offlinePath = buildMonotoneCubicPath(offlinePts, baselineY);
  const onlineArea = `${onlinePath} L${xOf(n - 1).toFixed(2)},${baselineY} L${xOf(0).toFixed(2)},${baselineY} Z`;
  const offlineArea = `${offlinePath} L${xOf(n - 1).toFixed(2)},${baselineY} L${xOf(0).toFixed(2)},${baselineY} Z`;
  const yTicks = ticks.map((val) => ({ val, y: yOf(val) }));

  // Hitung label sumbu X dengan interval rapi dan selalu menampilkan tanggal terakhir (hari ini)
  const xLabelIndices: number[] = [];
  if (n <= 8) {
    for (let i = 0; i < n; i++) xLabelIndices.push(i);
  } else {
    const step = Math.max(1, Math.ceil((n - 1) / 5));
    for (let i = 0; i < n; i += step) {
      xLabelIndices.push(i);
    }
    const lastIdx = n - 1;
    if (xLabelIndices[xLabelIndices.length - 1] !== lastIdx) {
      const prevIdx = xLabelIndices[xLabelIndices.length - 1];
      if (lastIdx - prevIdx < Math.max(2, Math.floor(step * 0.6))) {
        xLabelIndices[xLabelIndices.length - 1] = lastIdx;
      } else {
        xLabelIndices.push(lastIdx);
      }
    }
  }
  const xLabels = xLabelIndices.map((idx) => ({ label: series[idx].date, x: xOf(idx) }));
  const activePoint = hoveredIdx !== null ? series[hoveredIdx] : null;
  const activeLeftPct = hoveredIdx !== null ? (xOf(hoveredIdx) / width) * 100 : 50;

  return (
    <div className="owner-chart-scroll w-full overflow-x-auto pb-2" onMouseLeave={() => setHoveredIdx(null)}>
      <div className="owner-chart-inner min-w-[440px] sm:min-w-0" style={{ position: 'relative', width: '100%' }}>
        <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMidYMid meet" style={{ width: '100%', height: 'auto', display: 'block' }}>
          <defs>
            <linearGradient id="gradOnline" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={colorOnline} stopOpacity="0.08" />
              <stop offset="100%" stopColor={colorOnline} stopOpacity="0" />
            </linearGradient>
            <linearGradient id="gradOffline" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={colorOffline} stopOpacity="0.1" />
              <stop offset="100%" stopColor={colorOffline} stopOpacity="0" />
            </linearGradient>
          </defs>
          {yTicks.map((t, i) => (
            <g key={i}>
              <line x1={padL} y1={t.y} x2={padL + chartW} y2={t.y} stroke="#EAE6E1" strokeWidth="1" />
              <text x={padL - 7} y={t.y + 3.5} fontSize="9.5" fontWeight="500" fill="#8A857D" textAnchor="end">
                {formatAxisTick(t.val)}
              </text>
            </g>
          ))}
          <motion.path
            d={offlineArea}
            fill="url(#gradOffline)"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
          />
          <motion.path
            d={onlineArea}
            fill="url(#gradOnline)"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
          />
          <motion.path
            d={offlinePath}
            fill="none"
            stroke={colorOffline}
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.65, ease: 'easeOut' }}
          />
          <motion.path
            d={onlinePath}
            fill="none"
            stroke={colorOnline}
            strokeWidth="1.85"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.65, ease: 'easeOut' }}
          />
          {/* Titik dot (r: 3) pada tanggal dengan nilai transaksi > 0 */}
          {series.map((d, i) => (
            <g key={`dots-${i}`}>
              {d.offline > 0 && (
                <circle
                  cx={xOf(i)}
                  cy={yOf(d.offline)}
                  r={hoveredIdx === i ? 4 : 3}
                  fill={colorOffline}
                  stroke="#FFFFFF"
                  strokeWidth="1.25"
                />
              )}
              {d.online > 0 && (
                <circle
                  cx={xOf(i)}
                  cy={yOf(d.online)}
                  r={hoveredIdx === i ? 4 : 3}
                  fill={colorOnline}
                  stroke="#FFFFFF"
                  strokeWidth="1.25"
                />
              )}
            </g>
          ))}
          {hoveredIdx !== null && activePoint && (
            <g>
              <line
                x1={xOf(hoveredIdx)}
                y1={padT}
                x2={xOf(hoveredIdx)}
                y2={baselineY}
                stroke="#D1CDC7"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              <circle cx={xOf(hoveredIdx)} cy={yOf(activePoint.online)} r="4" fill={colorOnline} stroke="#FFFFFF" strokeWidth="1.5" />
              <circle cx={xOf(hoveredIdx)} cy={yOf(activePoint.offline)} r="4" fill={colorOffline} stroke="#FFFFFF" strokeWidth="1.5" />
            </g>
          )}
          {series.map((_, i) => {
            const sliceW = chartW / Math.max(n, 1);
            const x = Math.max(padL, xOf(i) - sliceW / 2);
            return (
              <rect
                key={i}
                x={x}
                y={padT}
                width={sliceW}
                height={chartH}
                fill="transparent"
                style={{ cursor: 'crosshair' }}
                onMouseEnter={() => setHoveredIdx(i)}
                onClick={() => setHoveredIdx(i)}
              />
            );
          })}
          {xLabels.map((l, i) => (
            <text key={i} x={l.x} y={baselineY + 18} fontSize="9.5" fill="#8A857D" textAnchor="middle">{l.label}</text>
          ))}
        </svg>

        <AnimatePresence>
          {activePoint && hoveredIdx !== null && (
            <motion.div
              key="area-chart-tooltip"
              className="owner-chart-tooltip"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.12, ease: 'easeOut' }}
              style={{
                position: 'absolute',
                top: 6,
                left: `${Math.min(76, Math.max(24, activeLeftPct))}%`,
                x: '-50%',
                backgroundColor: '#141413',
                color: '#FFFFFF',
                border: '1px solid #2C2B29',
                padding: '9px 13px',
                borderRadius: 10,
                fontSize: 12,
                pointerEvents: 'none',
                boxShadow: '0 10px 26px rgba(20, 20, 19, 0.28)',
                zIndex: 20,
                whiteSpace: 'nowrap',
                minWidth: 156,
              }}
            >
              <div className="text-neutral-300 text-xs" style={{ fontSize: 11.5, fontWeight: 600, marginBottom: 5, color: '#D4D4D8' }}>
                {activePoint.date}
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
                <span style={{ fontSize: 11.5, color: '#E4E4E7' }}>Online</span>
                <strong className="text-white font-semibold" style={{ color: '#FFFFFF', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
                  {formatRupiah(activePoint.online)}
                </strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, marginTop: 3 }}>
                <span style={{ fontSize: 11.5, color: '#FF8A50', fontWeight: 500 }}>Offline</span>
                <strong className="text-white font-semibold" style={{ color: '#FFFFFF', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
                  {formatRupiah(activePoint.offline)}
                </strong>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function ForecastChart({
  series,
  height = 180,
}: {
  series: { date: string; actual: number | null; predicted: number | null; lo: number | null; hi: number | null }[];
  height?: number;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const width = 600;
  const padL = 48;
  const padR = 16;
  const padT = 12;
  const padB = 32;
  const chartW = width - padL - padR;
  const chartH = height - padT - padB;
  const baselineY = padT + chartH;
  const n = series.length;
  if (n === 0) return null;

  const allVals = series.flatMap((d) => [d.actual, d.predicted, d.lo, d.hi].filter((v): v is number => v !== null));
  const rawMax = Math.max(...allVals, 0);
  const { niceMax, ticks } = computeNiceYScale(rawMax);
  const xOf = (i: number) => (n === 1 ? padL + chartW / 2 : padL + (i / (n - 1)) * chartW);
  const yOf = (v: number) => baselineY - (Math.max(0, v) / niceMax) * chartH;

  const actualPts = series
    .map((d, idx) => (d.actual !== null ? { x: xOf(idx), y: yOf(d.actual) } : null))
    .filter((pt): pt is { x: number; y: number } => pt !== null);
  const predEntries = series
    .map((d, idx) => (d.predicted !== null ? { idx, d } : null))
    .filter((item): item is { idx: number; d: (typeof series)[number] } => item !== null);

  // Sambungkan titik aktual terakhir ke titik prediksi pertama agar transisi mulus
  const lastActualIdx = series.findLastIndex((d) => d.actual !== null);
  const predLinePts = [
    ...(lastActualIdx >= 0 && series[lastActualIdx].actual !== null
      ? [{ x: xOf(lastActualIdx), y: yOf(series[lastActualIdx].actual!) }]
      : []),
    ...predEntries.map(({ idx, d }) => ({ x: xOf(idx), y: yOf(d.predicted!) })),
  ];

  const piIdx = series.findIndex((d) => d.predicted !== null);
  const actualPath = buildMonotoneCubicPath(actualPts, baselineY);
  const predPath = buildMonotoneCubicPath(predLinePts, baselineY);
  const bandTop = predEntries.map(({ idx, d }, i) => `${i === 0 ? 'M' : 'L'}${xOf(idx).toFixed(2)},${yOf(d.hi!).toFixed(2)}`).join(' ');
  const bandBot = predEntries.map(({ idx, d }) => `${xOf(idx).toFixed(2)},${yOf(d.lo!).toFixed(2)}`).reverse().join(' L');
  const bandPath = predEntries.length > 0 ? `${bandTop} L${bandBot} Z` : '';
  const yTicks = ticks.map((val) => ({ val, y: yOf(val) }));
  const xLabels: { label: string; x: number }[] = [];
  const step = Math.max(1, Math.floor(n / 7));
  for (let i = 0; i < n; i += step) {
    xLabels.push({ label: series[i].date, x: xOf(i) });
  }
  const activePoint = hoveredIdx !== null ? series[hoveredIdx] : null;
  const activeLeftPct = hoveredIdx !== null ? (xOf(hoveredIdx) / width) * 100 : 50;

  return (
    <div className="owner-chart-scroll w-full overflow-x-auto pb-2" onMouseLeave={() => setHoveredIdx(null)}>
      <div className="owner-chart-inner min-w-[440px] sm:min-w-0" style={{ position: 'relative', width: '100%' }}>
        <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMidYMid meet" style={{ width: '100%', height: 'auto', display: 'block' }}>
          {yTicks.map((t, i) => (
            <g key={i}>
              <line x1={padL} y1={t.y} x2={padL + chartW} y2={t.y} stroke="#EAE6E1" strokeWidth="1" />
              <text x={padL - 7} y={t.y + 3.5} fontSize="9.5" fontWeight="500" fill="#8A857D" textAnchor="end">
                {formatAxisTick(t.val)}
              </text>
            </g>
          ))}
          {piIdx > 0 && (
            <rect x={xOf(piIdx - 0.5)} y={padT} width={chartW - xOf(piIdx - 0.5) + padL} height={chartH} fill="rgba(243,115,56,0.035)" />
          )}
          {bandPath && (
            <motion.path
              d={bandPath}
              fill="rgba(243,115,56,0.1)"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.55, delay: 0.15, ease: 'easeOut' }}
            />
          )}
          <motion.path
            d={actualPath}
            fill="none"
            stroke="#141413"
            strokeWidth="1.85"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.65, ease: 'easeOut' }}
          />
          <motion.path
            d={predPath}
            fill="none"
            stroke="#F37338"
            strokeWidth="1.85"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="5 3"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.65, delay: 0.12, ease: 'easeOut' }}
          />
          {hoveredIdx !== null && activePoint && (
            <g>
              <line
                x1={xOf(hoveredIdx)}
                y1={padT}
                x2={xOf(hoveredIdx)}
                y2={baselineY}
                stroke="#D1CDC7"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              {activePoint.actual !== null && (
                <circle cx={xOf(hoveredIdx)} cy={yOf(activePoint.actual)} r="4" fill="#141413" stroke="#FFFFFF" strokeWidth="1.5" />
              )}
              {activePoint.predicted !== null && (
                <circle cx={xOf(hoveredIdx)} cy={yOf(activePoint.predicted)} r="4" fill="#F37338" stroke="#FFFFFF" strokeWidth="1.5" />
              )}
            </g>
          )}
          {series.map((_, i) => {
            const sliceW = chartW / Math.max(n, 1);
            const x = Math.max(padL, xOf(i) - sliceW / 2);
            return (
              <rect
                key={i}
                x={x}
                y={padT}
                width={sliceW}
                height={chartH}
                fill="transparent"
                style={{ cursor: 'crosshair' }}
                onMouseEnter={() => setHoveredIdx(i)}
                onClick={() => setHoveredIdx(i)}
              />
            );
          })}
          {xLabels.map((l, i) => (
            <text key={i} x={l.x} y={baselineY + 18} fontSize="9.5" fill="#8A857D" textAnchor="middle">{l.label}</text>
          ))}
        </svg>

        <AnimatePresence>
          {activePoint && hoveredIdx !== null && (
            <motion.div
              key="forecast-chart-tooltip"
              className="owner-chart-tooltip"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.12, ease: 'easeOut' }}
              style={{
                position: 'absolute',
                top: 6,
                left: `${Math.min(74, Math.max(26, activeLeftPct))}%`,
                x: '-50%',
                backgroundColor: '#141413',
                color: '#FFFFFF',
                border: '1px solid #2C2B29',
                padding: '9px 13px',
                borderRadius: 10,
                fontSize: 12,
                pointerEvents: 'none',
                boxShadow: '0 10px 26px rgba(20, 20, 19, 0.28)',
                zIndex: 20,
                whiteSpace: 'nowrap',
                minWidth: 168,
              }}
            >
              <div className="text-neutral-300 text-xs" style={{ fontSize: 11.5, fontWeight: 600, marginBottom: 5, color: '#D4D4D8' }}>
                {activePoint.date}
              </div>
              {activePoint.actual !== null && (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
                  <span style={{ fontSize: 11.5, color: '#E4E4E7' }}>Aktual</span>
                  <strong className="text-white font-semibold" style={{ color: '#FFFFFF', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
                    {formatRupiah(activePoint.actual)}
                  </strong>
                </div>
              )}
              {activePoint.predicted !== null && (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
                    <span style={{ fontSize: 11.5, color: '#FF8A50', fontWeight: 600 }}>Prediksi</span>
                    <strong className="text-white font-semibold" style={{ color: '#FFFFFF', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
                      {formatRupiah(activePoint.predicted)}
                    </strong>
                  </div>
                  {activePoint.lo !== null && activePoint.hi !== null && (
                    <div
                      style={{
                        fontSize: 11,
                        color: '#D4D4D8',
                        marginTop: 4,
                        paddingTop: 4,
                        borderTop: '1px solid rgba(255, 255, 255, 0.14)',
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      Rentang: {formatRupiah(activePoint.lo)} – {formatRupiah(activePoint.hi)}
                    </div>
                  )}
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function OwnerDashboardPage() {
  const router = useRouter();
  const { currentUser, isAuthLoading } = useRole();
  const normalizedRole = currentUser?.role?.toLowerCase();
  const isAdminRole = Boolean(currentUser && normalizedRole === 'admin');
  const canAccessOwner = Boolean(currentUser && normalizedRole === 'owner');
  const [activeMenu, setActiveMenu] = useState<OwnerMenu>('penjualan');
  const [timeRange, setTimeRange] = useState<TimeRange>('30d');
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isTabSwitching, setIsTabSwitching] = useState(false);
  const [refreshNotice, setRefreshNotice] = useState<'idle' | 'loading' | 'done'>('idle');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const loadingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const refreshNoticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tabSwitchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mainScrollRef = useRef<HTMLElement>(null);
  const bodyScrollRef = useRef<HTMLDivElement>(null);

  const scrollDashboardToTop = useCallback(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const behavior: ScrollBehavior = prefersReduced ? 'auto' : 'smooth';
    bodyScrollRef.current?.scrollTo({ top: 0, behavior });
    mainScrollRef.current?.scrollTo({ top: 0, behavior });
    if (typeof window !== 'undefined' && window.scrollY > 0) {
      window.scrollTo({ top: 0, behavior });
    }
  }, []);

  const handleSelectMenu = useCallback(
    (nextMenu: OwnerMenu) => {
      scrollDashboardToTop();
      if (nextMenu === activeMenu) return;
      setActiveMenu(nextMenu);
      if (tabSwitchTimerRef.current) clearTimeout(tabSwitchTimerRef.current);
      setIsTabSwitching(true);
      tabSwitchTimerRef.current = setTimeout(() => {
        setIsTabSwitching(false);
        tabSwitchTimerRef.current = null;
      }, 270);
    },
    [activeMenu, scrollDashboardToTop]
  );

  // SSR-safe state hydrated from backend API after mount (fallback to localStorage only on error)
  const [consultations, setConsultations] = useState<AdminOrder[]>([]);
  const [hasLoadedInitialOrders, setHasLoadedInitialOrders] = useState(false);
  const [offlineSales, setOfflineSales] = useState<OfflineSaleItem[]>([]);
  const [offlineBatches, setOfflineBatches] = useState<OfflineBatch[]>([]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  const syncConsultationsFromBackend = useCallback(async (): Promise<boolean> => {
    const merged = await fetchConsultationsWithAuth();
    if (merged) {
      setConsultations(merged);
      setHasLoadedInitialOrders(true);
      return true;
    }
    return false;
  }, []);

  // Redirect strictly if an Admin user tries to open /owner
  useEffect(() => {
    if (!isAuthLoading && isAdminRole) {
      router.replace('/admin');
    }
  }, [isAuthLoading, isAdminRole, router]);

  useEffect(() => {
    if (isAuthLoading || !canAccessOwner) return;
    let isMounted = true;
    const hydrateTimer = setTimeout(() => {
      setOfflineSales(loadOfflineSales());
      setOfflineBatches(loadOfflineBatches());
    }, 0);
    fetchConsultationsWithAuth()
      .then((merged) => {
        if (!isMounted) return;
        if (merged) {
          setConsultations(merged);
        } else {
          setConsultations(loadAllConsultations());
        }
        setHasLoadedInitialOrders(true);
      })
      .finally(() => {
        if (isMounted) {
          setIsLoading(false);
        }
      });
    return () => {
      isMounted = false;
      clearTimeout(hydrateTimer);
      if (loadingTimerRef.current) clearTimeout(loadingTimerRef.current);
      if (refreshNoticeTimerRef.current) clearTimeout(refreshNoticeTimerRef.current);
      if (tabSwitchTimerRef.current) clearTimeout(tabSwitchTimerRef.current);
    };
  }, [isAuthLoading, canAccessOwner]);

  useEffect(() => {
    if (isAuthLoading || !canAccessOwner || !hasLoadedInitialOrders) return;
    if (activeMenu !== 'orderan' && activeMenu !== 'penjualan') return;
    let isMounted = true;
    fetchConsultationsWithAuth().then((merged) => {
      if (isMounted && merged) {
        setConsultations(merged);
      }
    });
    return () => {
      isMounted = false;
    };
  }, [activeMenu, isAuthLoading, canAccessOwner, hasLoadedInitialOrders]);

  const refreshData = useCallback(async () => {
    if (isRefreshing) return;
    if (refreshNoticeTimerRef.current) {
      clearTimeout(refreshNoticeTimerRef.current);
      refreshNoticeTimerRef.current = null;
    }
    setIsRefreshing(true);
    setRefreshNotice('loading');
    const minDelay = new Promise((resolve) => setTimeout(resolve, 650));
    setOfflineSales(loadOfflineSales());
    setOfflineBatches(loadOfflineBatches());
    try {
      await Promise.all([syncConsultationsFromBackend(), minDelay]);
    } finally {
      setIsRefreshing(false);
      setRefreshNotice('done');
      refreshNoticeTimerRef.current = setTimeout(() => {
        setRefreshNotice('idle');
        refreshNoticeTimerRef.current = null;
      }, 2200);
    }
  }, [isRefreshing, syncConsultationsFromBackend]);

  const handleOrderSaved = useCallback(
    async (updatedOrder: AdminOrder) => {
      setConsultations((prev) =>
        prev.map((item) =>
          item.consultationId === updatedOrder.consultationId ? updatedOrder : item
        )
      );
      await syncConsultationsFromBackend();
    },
    [syncConsultationsFromBackend]
  );

  const handleOfflineDataChange = useCallback(
    (nextSales: OfflineSaleItem[], nextBatches: OfflineBatch[]) => {
      setOfflineSales(nextSales);
      setOfflineBatches(nextBatches);
    },
    []
  );

  const antrianCount = useMemo(
    () =>
      hasLoadedInitialOrders
        ? consultations.filter((o) => normalizeOrderStatus(o.status) === 'menunggu').length
        : 0,
    [consultations, hasLoadedInitialOrders]
  );

  const handleTimeRangeChange = (nextRange: TimeRange) => {
    if (nextRange === timeRange) return;
    setTimeRange(nextRange);
    if (loadingTimerRef.current) clearTimeout(loadingTimerRef.current);
    setIsLoading(true);
    loadingTimerRef.current = setTimeout(() => {
      setIsLoading(false);
    }, 380);
  };

  const hasRealData = consultations.length > 0 || offlineSales.length > 0;

  // ── Derived KPIs ──
  const kpi = useMemo(() => {
    if (!hasRealData) {
      // Demo fallback scaled per selected timeRange
      const rangePresets: Record<
        TimeRange,
        { online: number; offline: number; tx: number; approved: number; growth: number }
      > = {
        '7d': { online: 7_450_000, offline: 3_820_000, tx: 26, approved: 19, growth: 14.2 },
        '30d': { online: 28_400_000, offline: 14_350_000, tx: 93, approved: 71, growth: 18.4 },
        bulan: { online: 24_150_000, offline: 12_600_000, tx: 81, approved: 61, growth: 16.8 },
        semua: { online: 72_800_000, offline: 38_450_000, tx: 244, approved: 182, growth: 24.6 },
      };
      const p = rangePresets[timeRange];
      const totalOmzet = p.online + p.offline;
      return {
        totalOmzet,
        onlineTotal: p.online,
        offlineTotal: p.offline,
        totalTransaksi: p.tx,
        approvedCount: p.approved,
        aov: Math.round(totalOmzet / p.tx),
        growthPct: p.growth,
      };
    }
    const approvedOnline = consultations.filter((c) => isApproved(c.status));
    const onlineTotal = approvedOnline.reduce((s, c) => s + parseNominal(c.estimasiHarga), 0);
    const offlineTotal = offlineSales.reduce((s, o) => s + (o.nominal || 0), 0);
    const totalOmzet = onlineTotal + offlineTotal;
    const totalTransaksi = approvedOnline.length + offlineSales.length;
    return {
      totalOmzet,
      onlineTotal,
      offlineTotal,
      totalTransaksi,
      approvedCount: approvedOnline.length,
      aov: totalTransaksi > 0 ? Math.round(totalOmzet / totalTransaksi) : 0,
      growthPct: 12.1,
    };
  }, [consultations, offlineSales, hasRealData, timeRange]);

  // ── Daily Series (Zero-Filled hingga Hari Ini) ──
  const dailySeries = useMemo((): DailySeries[] => {
    const today = startOfLocalDay(new Date());

    const getRangeStart = (earliestTxDate: Date | null): Date => {
      if (timeRange === '7d') {
        const d = new Date(today);
        d.setDate(d.getDate() - 6);
        return d;
      }
      if (timeRange === '30d') {
        const d = new Date(today);
        d.setDate(d.getDate() - 29);
        return d;
      }
      if (timeRange === 'bulan') {
        return new Date(today.getFullYear(), today.getMonth(), 1);
      }
      // 'semua'
      if (earliestTxDate && earliestTxDate <= today) {
        return startOfLocalDay(earliestTxDate);
      }
      const fallback = new Date(today);
      fallback.setDate(fallback.getDate() - (hasRealData ? 29 : 59));
      return fallback;
    };

    if (!hasRealData) {
      const startDate = getRangeStart(null);
      return buildDemoDailySeries(startDate, today);
    }

    // Agregasi transaksi aktual berdasarkan key lokal YYYY-MM-DD
    const map: Record<string, { online: number; offline: number }> = {};
    let earliestDate: Date | null = null;

    const trackEarliest = (dt: Date) => {
      if (!earliestDate || dt < earliestDate) {
        earliestDate = dt;
      }
    };

    consultations.forEach((c) => {
      if (!isApproved(c.status)) return;
      const dt = parseTransactionDate(c.submittedAt);
      if (!dt) return;
      trackEarliest(dt);
      const key = toDayKey(dt);
      if (!map[key]) map[key] = { online: 0, offline: 0 };
      map[key].online += parseNominal(c.estimasiHarga);
    });

    offlineSales.forEach((o) => {
      const dt = parseTransactionDate(o.tanggal);
      if (!dt) return;
      trackEarliest(dt);
      const key = toDayKey(dt);
      if (!map[key]) map[key] = { online: 0, offline: 0 };
      map[key].offline += o.nominal || 0;
    });

    const startDate = getRangeStart(earliestDate);
    const result: DailySeries[] = [];
    const cursor = startOfLocalDay(startDate);

    while (cursor <= today) {
      const key = toDayKey(cursor);
      const bucket = map[key];
      result.push({
        date: formatDayLabel(cursor),
        online: bucket ? bucket.online : 0,
        offline: bucket ? bucket.offline : 0,
      });
      cursor.setDate(cursor.getDate() + 1);
    }

    return result;
  }, [consultations, offlineSales, timeRange, hasRealData]);

  // ── Combined Recent Transactions (Online Approved + Offline Imported) ──
  const recentTransactions = useMemo((): RecentTransaction[] => {
    const today = startOfLocalDay(new Date());
    const combined: RecentTransaction[] = [];

    consultations.forEach((c) => {
      if (!isApproved(c.status)) return;
      const nominal = parseNominal(c.estimasiHarga);
      if (nominal <= 0) return;

      const rawDate = c.submittedAt || c.reviewedAt;
      const parsedDay = parseTransactionDate(rawDate);
      if (!parsedDay || !isWithinTimeRange(parsedDay, timeRange, today)) return;

      combined.push({
        id: `online-${c.consultationId}`,
        displayCode: c.consultationId,
        customerName: c.customerName?.trim() || 'Customer Online',
        itemName: c.designName?.trim() || c.serviceType?.trim() || 'Custom Press-On Nails',
        channel: 'Online',
        nominal,
        dateLabel: formatShortDate(parsedDay),
        sortTimestamp: parseTransactionSortTime(rawDate, c.reviewedAt),
      });
    });

    offlineSales.forEach((o) => {
      const nominal = o.nominal || 0;
      if (nominal <= 0) return;

      const parsedDay = parseTransactionDate(o.tanggal) ?? parseTransactionDate(o.createdAt);
      if (!parsedDay || !isWithinTimeRange(parsedDay, timeRange, today)) return;

      combined.push({
        id: `offline-${o.id}`,
        displayCode: o.id,
        customerName: o.namaPelanggan?.trim() || 'Pelanggan Offline',
        itemName: o.itemDesain?.trim() || 'Press-On Nails Offline',
        channel: 'Offline',
        nominal,
        dateLabel: formatShortDate(parsedDay),
        sortTimestamp: parseTransactionSortTime(o.tanggal, o.createdAt),
      });
    });

    combined.sort((a, b) => b.sortTimestamp - a.sortTimestamp);
    return combined;
  }, [consultations, offlineSales, timeRange]);

  const forecastSeries = useMemo(() => buildForecastSeries(), []);

  // ── Shared styles ──
  const sidebarItemBase: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '10px 14px',
    borderRadius: 8,
    fontSize: 13.5,
    fontWeight: 500,
    cursor: 'pointer',
    border: 'none',
    background: 'transparent',
    textAlign: 'left',
    width: '100%',
    transition: 'background 0.15s, color 0.15s',
    fontFamily: 'inherit',
  };

  const timeRangePills: { label: string; value: TimeRange }[] = [
    { label: '7 Hari', value: '7d' },
    { label: '30 Hari', value: '30d' },
    { label: 'Bulan Ini', value: 'bulan' },
    { label: 'Semua Waktu', value: 'semua' },
  ];

  const executiveNavItems: { key: OwnerMenu; label: string; icon: React.ReactNode }[] = [
    { key: 'penjualan', label: 'Dashboard Penjualan', icon: <IconTrendLine /> },
    { key: 'insight', label: 'Insight Data Science', icon: <IconTarget /> },
  ];

  const operationalNavItems: { key: OwnerMenu; label: string; icon: React.ReactNode; badge?: number }[] = [
    { key: 'orderan', label: 'Status Orderan', icon: <IconClipboard size={17} />, badge: antrianCount },
    { key: 'import', label: 'Import Penjualan Offline', icon: <IconUploadCloud size={17} /> },
  ];

  const isOperationalTab = activeMenu === 'orderan' || activeMenu === 'import';

  const headerMeta: Record<OwnerMenu, { title: string; subtitle: string }> = {
    penjualan: {
      title: 'Dashboard Penjualan',
      subtitle: 'Monitoring omzet & performa Online + Offline',
    },
    insight: {
      title: 'Insight Data Science',
      subtitle: 'Analisis & prediksi tim Data Science',
    },
    orderan: {
      title: 'Kelola Status Orderan',
      subtitle: 'Tinjau referensi desain kuku customer, kelola status, dan kirimkan feedback',
    },
    import: {
      title: 'Import Penjualan Offline',
      subtitle: 'Unggah laporan penjualan offline dari event/bazaar dalam format CSV atau Excel (.xlsx)',
    },
  };

  if (isAuthLoading || isAdminRole) {
    return (
      <div
        aria-busy="true"
        aria-label="Memuat halaman"
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#F3F0EE',
          fontFamily: 'var(--font-sans), sans-serif',
        }}
      >
        <div
          style={{
            width: 32,
            height: 32,
            border: '2.5px solid #E5E0DA',
            borderTopColor: '#141413',
            borderRadius: '50%',
            animation: 'spin 0.8s linear infinite',
          }}
        />
      </div>
    );
  }

  if (!canAccessOwner) {
    notFound();
  }

  return (
    <div
      className="dashboard-shell min-h-screen lg:h-screen lg:overflow-hidden flex flex-col lg:flex-row"
      style={{
        minHeight: '100vh',
        width: '100%',
        maxWidth: '100%',
        background: '#F3F0EE',
        fontFamily: 'var(--font-sans), sans-serif',
      }}
    >
      {/* ── Sidebar (Desktop >= 1024px) ── */}
      <aside
        className="hidden lg:flex lg:flex-col lg:h-screen lg:shrink-0 lg:sticky lg:top-0 overflow-y-auto dashboard-sidebar-desktop"
        style={{
          width: 240,
          minWidth: 240,
          flexShrink: 0,
          background: '#FFFFFF',
          borderRight: '1px solid #EAE6E1',
          display: 'flex',
          flexDirection: 'column',
          position: 'sticky',
          top: 0,
          height: '100vh',
          overflowY: 'auto',
        }}
      >
        {/* Brand / Logo Header (Selaras dengan Admin Panel) */}
        <div style={{ padding: '24px 20px 18px', borderBottom: '1px solid #ECE6E0' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: '50%',
                overflow: 'hidden',
                flexShrink: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: '1px solid #ECE6E0',
                backgroundColor: '#FAF8F5',
              }}
            >
              <Image
                src={DINAIL_ASSETS.logo}
                alt="Logo dinail.co"
                width={34}
                height={34}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            </div>
            <span style={{ fontSize: 19, fontWeight: 600, letterSpacing: '-0.03em', color: '#141413' }}>
              dinail.co
            </span>
          </div>
          <span
            style={{
              display: 'inline-block',
              fontSize: 10,
              fontWeight: 600,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              color: '#F37338',
              backgroundColor: 'rgba(243, 115, 56, 0.08)',
              padding: '3px 8px',
              borderRadius: 4,
            }}
          >
            Owner Panel
          </span>
        </div>

        {/* Nav (4 Menu dalam 2 Grup: Executive & Operasional) */}
        <nav style={{ padding: '14px 12px', flex: 1, display: 'flex', flexDirection: 'column' }}>
          <span
            style={{
              fontSize: 10,
              fontWeight: 700,
              letterSpacing: '0.09em',
              textTransform: 'uppercase',
              color: '#9B978F',
              padding: '4px 14px 6px',
              display: 'block',
            }}
          >
            Executive
          </span>
          {executiveNavItems.map((item) => {
            const isActive = activeMenu === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleSelectMenu(item.key)}
                style={{
                  ...sidebarItemBase,
                  position: 'relative',
                  color: isActive ? '#141413' : '#6B6760',
                  background: 'transparent',
                  fontWeight: isActive ? 600 : 500,
                  marginBottom: 4,
                }}
              >
                {isActive && (
                  <motion.div
                    layoutId="owner-sidebar-active"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    style={{
                      position: 'absolute',
                      inset: 0,
                      borderRadius: 8,
                      backgroundColor: '#F3F0EE',
                      borderLeft: '3px solid #F37338',
                      zIndex: 0,
                    }}
                  />
                )}
                <span style={{ position: 'relative', zIndex: 1, color: isActive ? '#F37338' : '#9B978F', flexShrink: 0, display: 'flex' }}>{item.icon}</span>
                <span style={{ position: 'relative', zIndex: 1, flex: 1 }}>{item.label}</span>
              </button>
            );
          })}

          <div style={{ height: 1, backgroundColor: '#ECE6E0', margin: '10px 10px 12px' }} />

          <span
            style={{
              fontSize: 10,
              fontWeight: 700,
              letterSpacing: '0.09em',
              textTransform: 'uppercase',
              color: '#9B978F',
              padding: '2px 14px 6px',
              display: 'block',
            }}
          >
            Operasional
          </span>
          {operationalNavItems.map((item) => {
            const isActive = activeMenu === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleSelectMenu(item.key)}
                style={{
                  ...sidebarItemBase,
                  position: 'relative',
                  color: isActive ? '#141413' : '#6B6760',
                  background: 'transparent',
                  fontWeight: isActive ? 600 : 500,
                  marginBottom: 4,
                }}
              >
                {isActive && (
                  <motion.div
                    layoutId="owner-sidebar-active"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    style={{
                      position: 'absolute',
                      inset: 0,
                      borderRadius: 8,
                      backgroundColor: '#F3F0EE',
                      borderLeft: '3px solid #F37338',
                      zIndex: 0,
                    }}
                  />
                )}
                <span style={{ position: 'relative', zIndex: 1, color: isActive ? '#F37338' : '#9B978F', flexShrink: 0, display: 'flex' }}>{item.icon}</span>
                <span style={{ position: 'relative', zIndex: 1, flex: 1 }}>{item.label}</span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span
                    style={{
                      position: 'relative',
                      zIndex: 1,
                      fontSize: 11,
                      fontWeight: 700,
                      backgroundColor: '#F37338',
                      color: '#FFFFFF',
                      padding: '2px 8px',
                      borderRadius: 12,
                    }}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Footer Sidebar: Tombol Kembali ke Beranda (Jarak aman bawah agar tidak tertutup floating indicator) */}
        <div
          className="mt-auto pb-14"
          style={{
            marginTop: 'auto',
            padding: '14px 12px 56px',
            borderTop: '1px solid #ECE6E0',
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
          }}
        >
          <Link
            href="/"
            style={{
              ...sidebarItemBase,
              color: '#52525B',
              textDecoration: 'none',
              fontSize: 13,
              display: 'flex',
              transition: 'color 0.15s ease, background-color 0.15s ease',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.color = '#141413';
              e.currentTarget.style.backgroundColor = '#F8F5F2';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.color = '#52525B';
              e.currentTarget.style.backgroundColor = 'transparent';
            }}
          >
            <span style={{ color: 'currentColor', flexShrink: 0, display: 'flex' }}>
              <IconArrowLeft size={16} />
            </span>
            <span>Kembali ke Beranda</span>
          </Link>
        </div>
      </aside>

      {/* ── Mobile Slide-Over Drawer (< 1024px) ── */}
      <AnimatePresence>
        {mobileDrawerOpen && (
          <motion.div
            key="owner-mobile-drawer-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setMobileDrawerOpen(false)}
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 9000,
              backgroundColor: 'rgba(20, 20, 19, 0.45)',
              backdropFilter: 'blur(4px)',
              WebkitBackdropFilter: 'blur(4px)',
              display: 'flex',
            }}
          >
            <motion.aside
              key="owner-mobile-drawer-panel"
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              style={{
                width: 264,
                maxWidth: '82vw',
                height: '100%',
                background: '#FFFFFF',
                borderRight: '1px solid #EAE6E1',
                display: 'flex',
                flexDirection: 'column',
                boxShadow: '0 20px 50px rgba(0, 0, 0, 0.18)',
              }}
            >
              <div
                style={{
                  padding: '22px 18px 18px',
                  borderBottom: '1px solid #EAE6E1',
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: 'space-between',
                  gap: 12,
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 7 }}>
                    <div
                      style={{
                        width: 30,
                        height: 30,
                        borderRadius: '50%',
                        overflow: 'hidden',
                        flexShrink: 0,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        border: '1px solid #ECE6E0',
                        backgroundColor: '#FAF8F5',
                      }}
                    >
                      <Image
                        src={DINAIL_ASSETS.logo}
                        alt="Logo dinail.co"
                        width={30}
                        height={30}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                    </div>
                    <span style={{ fontSize: 18, fontWeight: 600, letterSpacing: '-0.03em', color: '#141413' }}>dinail.co</span>
                  </div>
                  <span style={{
                    display: 'inline-block',
                    fontSize: 10,
                    fontWeight: 600,
                    letterSpacing: '0.08em',
                    textTransform: 'uppercase',
                    color: '#F37338',
                    background: 'rgba(243,115,56,0.08)',
                    padding: '3px 8px',
                    borderRadius: 4,
                  }}>
                    Owner Panel
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  aria-label="Tutup menu navigasi"
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 8,
                    border: '1px solid #EAE6E1',
                    backgroundColor: '#F3F0EE',
                    color: '#141413',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>

              <nav style={{ padding: '14px 12px', flex: 1, overflowY: 'auto' }}>
                <span
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    letterSpacing: '0.09em',
                    textTransform: 'uppercase',
                    color: '#9B978F',
                    padding: '4px 14px 6px',
                    display: 'block',
                  }}
                >
                  Executive
                </span>
                {executiveNavItems.map((item) => {
                  const isActive = activeMenu === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        handleSelectMenu(item.key);
                        setMobileDrawerOpen(false);
                      }}
                      style={{
                        ...sidebarItemBase,
                        color: isActive ? '#141413' : '#6B6760',
                        background: isActive ? '#F3F0EE' : 'transparent',
                        borderLeft: isActive ? '3px solid #F37338' : '3px solid transparent',
                        fontWeight: isActive ? 600 : 500,
                        marginBottom: 4,
                      }}
                    >
                      <span style={{ color: isActive ? '#F37338' : '#9B978F', flexShrink: 0, display: 'flex' }}>{item.icon}</span>
                      <span style={{ flex: 1 }}>{item.label}</span>
                    </button>
                  );
                })}

                <div style={{ height: 1, backgroundColor: '#ECE6E0', margin: '10px 10px 12px' }} />

                <span
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    letterSpacing: '0.09em',
                    textTransform: 'uppercase',
                    color: '#9B978F',
                    padding: '2px 14px 6px',
                    display: 'block',
                  }}
                >
                  Operasional
                </span>
                {operationalNavItems.map((item) => {
                  const isActive = activeMenu === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        handleSelectMenu(item.key);
                        setMobileDrawerOpen(false);
                      }}
                      style={{
                        ...sidebarItemBase,
                        color: isActive ? '#141413' : '#6B6760',
                        background: isActive ? '#F3F0EE' : 'transparent',
                        borderLeft: isActive ? '3px solid #F37338' : '3px solid transparent',
                        fontWeight: isActive ? 600 : 500,
                        marginBottom: 4,
                      }}
                    >
                      <span style={{ color: isActive ? '#F37338' : '#9B978F', flexShrink: 0, display: 'flex' }}>{item.icon}</span>
                      <span style={{ flex: 1 }}>{item.label}</span>
                      {typeof item.badge === 'number' && item.badge > 0 && (
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 700,
                            backgroundColor: '#F37338',
                            color: '#FFFFFF',
                            padding: '2px 8px',
                            borderRadius: 12,
                          }}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>

              <div className="pb-14" style={{ padding: '14px 12px 56px', borderTop: '1px solid #ECE6E0', display: 'flex', flexDirection: 'column', gap: 4 }}>
                <Link
                  href="/"
                  onClick={() => setMobileDrawerOpen(false)}
                  style={{ ...sidebarItemBase, color: '#52525B', textDecoration: 'none', fontSize: 13, display: 'flex' }}
                >
                  <span style={{ color: '#71717A', flexShrink: 0, display: 'flex' }}><IconArrowLeft size={16} /></span>
                  <span>Kembali ke Beranda</span>
                </Link>
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Main Content ── */}
      <main
        ref={mainScrollRef}
        className="dashboard-main-scroll scroll-smooth flex-1 min-w-0 lg:h-screen lg:overflow-y-auto"
        style={{ flex: 1, minWidth: 0, width: '100%', display: 'flex', flexDirection: 'column' }}
      >
        {/* Header (Ringkas & Sticky di Mobile < 1024px, Utuh di Desktop >= 1024px) */}
        <div
          className={
            isOperationalTab
              ? 'dashboard-header admin-header-bar flex flex-row lg:items-center lg:justify-between gap-3'
              : 'dashboard-header flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3'
          }
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '20px 32px',
            background: '#FFFFFF',
            borderBottom: '1px solid #EAE6E1',
            gap: 16,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: '1 1 auto' }}>
            <button
              type="button"
              className="dashboard-mobile-menu-btn"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Buka menu navigasi Owner"
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                border: '1px solid #EAE6E1',
                backgroundColor: '#F8F5F2',
                color: '#141413',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            </button>
            <div style={{ minWidth: 0 }}>
              <h1 style={{ fontSize: 16.5, fontWeight: 700, color: '#141413', margin: 0, letterSpacing: '-0.02em', lineHeight: 1.25, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {headerMeta[activeMenu].title}
              </h1>
              <p
                className={isOperationalTab ? 'admin-header-subtitle' : undefined}
                style={{ fontSize: 11.5, color: '#9B978F', margin: '2px 0 0', lineHeight: 1.35 }}
              >
                {headerMeta[activeMenu].subtitle}
              </p>
            </div>
          </div>

          {isOperationalTab ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
              <button
                type="button"
                className="btn-secondary admin-refresh-btn px-3 py-1.5 text-[12px] lg:px-[18px] lg:py-2 lg:text-[13px]"
                onClick={refreshData}
                disabled={isRefreshing}
                title="Perbarui Data"
                style={{
                  padding: '8px 18px',
                  fontSize: 13,
                  fontWeight: 500,
                  fontFamily: 'inherit',
                  whiteSpace: 'nowrap',
                }}
              >
                <span
                  className={isRefreshing ? 'animate-spin' : undefined}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    animation: isRefreshing ? 'spin 0.7s linear infinite' : undefined,
                  }}
                >
                  <IconRefresh size={14} />
                </span>
                <span>{isRefreshing ? 'Memperbarui...' : 'Muat Ulang'}</span>
              </button>
            </div>
          ) : activeMenu === 'insight' ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', flexShrink: 0 }}>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 7,
                  padding: '6px 14px',
                  borderRadius: 9999,
                  backgroundColor: '#FAF8F5',
                  border: '1px solid #ECE6E0',
                  fontSize: 12,
                  fontWeight: 600,
                  color: '#52525B',
                  whiteSpace: 'nowrap',
                }}
              >
                <span style={{ color: '#F37338', display: 'inline-flex', alignItems: 'center' }}>
                  <IconClock size={13} />
                </span>
                <span>Periode Analisis: 30 Hari Terakhir</span>
              </div>
              <button
                type="button"
                className="btn-secondary admin-refresh-btn"
                onClick={refreshData}
                disabled={isRefreshing}
                title="Muat Ulang Data"
                style={{
                  padding: '6px 14px',
                  fontSize: 12,
                  fontWeight: 500,
                  fontFamily: 'inherit',
                  whiteSpace: 'nowrap',
                }}
              >
                <span
                  className={isRefreshing ? 'animate-spin' : undefined}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    animation: isRefreshing ? 'spin 0.7s linear infinite' : undefined,
                  }}
                >
                  <IconRefresh size={13} />
                </span>
                <span>{isRefreshing ? 'Memperbarui...' : 'Muat Ulang'}</span>
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', width: 'auto' }}>
              {/* Dropdown Filter Periode (Khusus Mobile & Tablet < 1024px) */}
              <div
                className="block lg:hidden owner-range-dropdown-mobile relative w-full"
                style={{ position: 'relative', width: '100%' }}
              >
                <select
                  aria-label="Pilih Periode Penjualan"
                  value={timeRange}
                  onChange={(e) => handleTimeRangeChange(e.target.value as TimeRange)}
                  className="dashboard-select-mobile w-full appearance-none bg-white border border-[#EAE6E1] rounded-xl px-3.5 py-2.5 pr-9 text-[13px] font-medium text-[#141413]"
                  style={{
                    width: '100%',
                    appearance: 'none',
                    WebkitAppearance: 'none',
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #EAE6E1',
                    borderRadius: 12,
                    padding: '10px 36px 10px 14px',
                    fontSize: 13,
                    fontWeight: 500,
                    color: '#141413',
                    fontFamily: 'inherit',
                    cursor: 'pointer',
                    outline: 'none',
                  }}
                >
                  {timeRangePills.map((p) => (
                    <option key={`mobile-range-opt-${p.value}`} value={p.value}>
                      Periode: {p.label}
                    </option>
                  ))}
                </select>
                <span
                  className="pointer-events-none"
                  style={{
                    position: 'absolute',
                    right: 12,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: '#6B6760',
                    pointerEvents: 'none',
                    display: 'inline-flex',
                    alignItems: 'center',
                  }}
                  aria-hidden="true"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </span>
              </div>

              {/* Time Range Filter Pills (Khusus Desktop >= 1024px — Utuh) */}
              <div className="hidden lg:inline-flex owner-range-bar scrollbar-hidden" style={{ display: 'flex', gap: 4, background: '#F3F0EE', borderRadius: 8, padding: 4 }}>
                {timeRangePills.map((p) => {
                  const isSelected = timeRange === p.value;
                  return (
                    <button
                      key={p.value}
                      type="button"
                      onClick={() => handleTimeRangeChange(p.value)}
                      style={{
                        position: 'relative',
                        padding: '5px 12px',
                        borderRadius: 6,
                        border: 'none',
                        fontSize: 12,
                        fontWeight: isSelected ? 600 : 400,
                        cursor: 'pointer',
                        background: 'transparent',
                        color: isSelected ? '#141413' : '#9B978F',
                        fontFamily: 'inherit',
                        transition: 'color 0.15s ease',
                      }}
                    >
                      {isSelected && (
                        <motion.div
                          layoutId="owner-range-active"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          style={{
                            position: 'absolute',
                            inset: 0,
                            borderRadius: 6,
                            backgroundColor: '#FFFFFF',
                            boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
                            zIndex: 0,
                          }}
                        />
                      )}
                      <span style={{ position: 'relative', zIndex: 1 }}>{p.label}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                className="btn-secondary admin-refresh-btn"
                onClick={refreshData}
                disabled={isRefreshing}
                title="Muat Ulang Data"
                style={{
                  padding: '6px 14px',
                  fontSize: 12,
                  fontWeight: 500,
                  fontFamily: 'inherit',
                  whiteSpace: 'nowrap',
                }}
              >
                <span
                  className={isRefreshing ? 'animate-spin' : undefined}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    animation: isRefreshing ? 'spin 0.7s linear infinite' : undefined,
                  }}
                >
                  <IconRefresh size={13} />
                </span>
                <span>{isRefreshing ? 'Memperbarui...' : 'Muat Ulang'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Pil Notifikasi Status Muat Ulang (Alur 3 Tahap) */}
        <AnimatePresence>
          {refreshNotice !== 'idle' && (
            <motion.div
              key="owner-refresh-notice-pill"
              role="status"
              aria-live="polite"
              initial={{ opacity: 0, y: -10, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.96 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              style={{
                position: 'fixed',
                top: 20,
                left: '50%',
                x: '-50%',
                zIndex: 10002,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '9px 18px',
                borderRadius: 9999,
                backgroundColor: '#141413',
                color: '#FFFFFF',
                fontSize: 12.5,
                fontWeight: 500,
                boxShadow: '0 8px 24px rgba(20, 20, 19, 0.18)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
              }}
            >
              {refreshNotice === 'loading' ? (
                <>
                  <span
                    className="animate-spin"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#F37338',
                      animation: 'spin 0.7s linear infinite',
                    }}
                  >
                    <IconRefresh size={14} />
                  </span>
                  <span>Memuat data...</span>
                </>
              ) : (
                <>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#22C55E',
                    }}
                  >
                    <IconCheck size={14} />
                  </span>
                  <span>Data berhasil diperbarui.</span>
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Page body */}
        <div
          ref={bodyScrollRef}
          className="dashboard-body scroll-smooth"
          style={{ flex: 1, padding: '24px 24px 60px', overflowY: 'auto' }}
        >
          <AnimatePresence mode="wait">
            {activeMenu === 'penjualan' && (
              <motion.div
                key="owner-tab-penjualan"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16, ease: 'easeOut' }}
              >
                <PenjualanTab
                  kpi={kpi}
                  dailySeries={dailySeries}
                  transactions={recentTransactions}
                  timeRange={timeRange}
                  isLoading={isLoading || isRefreshing || isTabSwitching}
                  onNavigateToOrders={() => handleSelectMenu('orderan')}
                />
              </motion.div>
            )}

            {activeMenu === 'insight' && (
              <motion.div
                key="owner-tab-insight"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16, ease: 'easeOut' }}
              >
                <InsightTab
                  forecastSeries={forecastSeries}
                  isLoading={isLoading || isRefreshing || isTabSwitching}
                />
              </motion.div>
            )}

            {activeMenu === 'orderan' && (
              <motion.div
                key="owner-tab-orderan"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16, ease: 'easeOut' }}
              >
                <OrderStatusView
                  orders={consultations}
                  isLoading={isLoading || isRefreshing || isTabSwitching}
                  onOrderSaved={handleOrderSaved}
                  onShowToast={showToast}
                  layoutIdPrefix="owner"
                />
              </motion.div>
            )}

            {activeMenu === 'import' && (
              <motion.div
                key="owner-tab-import"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16, ease: 'easeOut' }}
              >
                <OfflineSalesImportView
                  offlineSales={offlineSales}
                  offlineBatches={offlineBatches}
                  isLoading={isLoading || isRefreshing || isTabSwitching}
                  onOfflineDataChange={handleOfflineDataChange}
                  onShowToast={showToast}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>

      {/* ── Toast Notification ── */}
      {toastMessage && (
        <div
          style={{
            position: 'fixed',
            bottom: 24,
            right: 24,
            zIndex: 10003,
            background: '#18181B',
            color: '#FFFFFF',
            padding: '12px 20px',
            borderRadius: 12,
            boxShadow: '0 8px 24px rgba(24, 24, 27, 0.25)',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            fontSize: 13,
            fontWeight: 600,
          }}
        >
          <span style={{ color: '#22C55E' }}>
            <IconCheck size={16} />
          </span>
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}

// ─── Tab: Penjualan ───────────────────────────────────────────────────────────

interface KPIData {
  totalOmzet: number;
  onlineTotal: number;
  offlineTotal: number;
  totalTransaksi: number;
  approvedCount: number;
  aov: number;
  growthPct: number;
}

function PenjualanTab({
  kpi,
  dailySeries,
  transactions,
  timeRange,
  isLoading,
  onNavigateToOrders,
}: {
  kpi: KPIData;
  dailySeries: DailySeries[];
  transactions: RecentTransaction[];
  timeRange: TimeRange;
  isLoading: boolean;
  onNavigateToOrders: () => void;
}) {
  const [hoveredChannel, setHoveredChannel] = useState<string | null>(null);
  const [hoveredShape, setHoveredShape] = useState<string | null>(null);
  const [channelFilter, setChannelFilter] = useState<RecentChannelFilter>('Semua');

  const visibleTransactions = useMemo(() => {
    const filtered =
      channelFilter === 'Semua'
        ? transactions
        : transactions.filter((tx) => tx.channel === channelFilter);
    return filtered.slice(0, 6);
  }, [transactions, channelFilter]);

  const onlinePct = kpi.totalOmzet > 0 ? Math.round((kpi.onlineTotal / kpi.totalOmzet) * 100) : 0;
  const offlinePct = 100 - onlinePct;

  const kpiItems = [
    {
      label: 'Total Omzet Gabungan',
      value: formatRupiah(kpi.totalOmzet),
      sub: `+${kpi.growthPct}% vs periode lalu`,
      subColor: '#2E7D32',
    },
    {
      label: 'Penjualan Online',
      value: formatRupiah(kpi.onlineTotal),
      sub: `${onlinePct}% dari total omzet`,
      subColor: '#6B6760',
    },
    {
      label: 'Penjualan Offline',
      value: formatRupiah(kpi.offlineTotal),
      sub: `${offlinePct}% dari total omzet`,
      subColor: '#6B6760',
    },
    {
      label: 'Avg. Order Value',
      value: formatRupiah(kpi.aov),
      sub: `${kpi.totalTransaksi} transaksi tercatat`,
      subColor: '#6B6760',
    },
  ];

  const channelBars = [
    { label: 'Online', pct: onlinePct, amount: kpi.onlineTotal, count: kpi.approvedCount, color: '#141413' },
    { label: 'Offline', pct: offlinePct, amount: kpi.offlineTotal, count: Math.max(0, kpi.totalTransaksi - kpi.approvedCount), color: '#F37338' },
  ];
  const maxShapePct = Math.max(...DEMO_NAIL_SHAPES.map((s) => s.pct), 1);

  return (
    <AnimatePresence mode="wait">
      {isLoading ? (
        <motion.div
          key="penjualan-skeleton"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
          style={{ display: 'flex', flexDirection: 'column', gap: 32 }}
          aria-busy="true"
          aria-label="Memuat data penjualan"
        >
          {/* KPI Strip Skeleton (4 Metrik — Zero Layout Shift) */}
          <div
            className="owner-kpi-grid bg-white border border-[#ECE6E0] rounded-2xl"
            style={{
              background: '#FFFFFF',
              border: '1px solid #ECE6E0',
              borderRadius: 16,
              display: 'grid',
              gridTemplateColumns: 'repeat(4, 1fr)',
            }}
          >
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={`kpi-skel-${idx}`}
                style={{
                  padding: '22px 24px',
                  borderRight: idx < 3 ? '1px solid #ECE6E0' : 'none',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <WarmSkeleton style={{ width: '58%', height: 11, borderRadius: 5 }} />
                <WarmSkeleton style={{ width: '76%', height: 26, borderRadius: 7 }} />
                <WarmSkeleton style={{ width: '64%', height: 11, borderRadius: 5 }} />
              </div>
            ))}
          </div>

          {/* Grafik Tren Penjualan Harian Skeleton (h-[280px]) */}
          <div
            className="dashboard-card bg-white border border-[#ECE6E0] rounded-2xl h-[280px]"
            style={{
              background: '#FFFFFF',
              border: '1px solid #ECE6E0',
              borderRadius: 16,
              padding: '24px 24px 16px',
              minHeight: 280,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <WarmSkeleton style={{ width: 172, height: 15, borderRadius: 6 }} />
                <WarmSkeleton style={{ width: 236, height: 11, borderRadius: 5 }} />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <WarmSkeleton style={{ width: 64, height: 12, borderRadius: 5 }} />
                <WarmSkeleton style={{ width: 64, height: 12, borderRadius: 5 }} />
              </div>
            </div>
            <WarmSkeleton style={{ width: '100%', height: 200, borderRadius: 12 }} />
          </div>

          {/* 2-Col Charts Skeleton */}
          <div className="owner-two-col-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
            <div
              className="dashboard-card bg-white border border-[#ECE6E0] rounded-2xl"
              style={{ background: '#FFFFFF', border: '1px solid #ECE6E0', borderRadius: 16, padding: '24px' }}
            >
              <WarmSkeleton style={{ width: 192, height: 15, borderRadius: 6, marginBottom: 20 }} />
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(2, 1fr)',
                  gap: 24,
                  alignItems: 'flex-end',
                  height: 150,
                  padding: '12px 16px 0',
                  borderBottom: '1px solid #ECE6E0',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
                  <WarmSkeleton style={{ width: 32, height: 12, borderRadius: 5 }} />
                  <WarmSkeleton style={{ width: 64, height: 96, borderRadius: '6px 6px 0 0' }} />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
                  <WarmSkeleton style={{ width: 32, height: 12, borderRadius: 5 }} />
                  <WarmSkeleton style={{ width: 64, height: 58, borderRadius: '6px 6px 0 0' }} />
                </div>
              </div>
              <div style={{ marginTop: 22, paddingTop: 16, borderTop: '1px solid #ECE6E0', display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <WarmSkeleton style={{ width: 136, height: 12, borderRadius: 5 }} />
                  <WarmSkeleton style={{ width: 34, height: 12, borderRadius: 5 }} />
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <WarmSkeleton style={{ width: 118, height: 12, borderRadius: 5 }} />
                  <WarmSkeleton style={{ width: 34, height: 12, borderRadius: 5 }} />
                </div>
              </div>
            </div>

            <div
              className="dashboard-card bg-white border border-[#ECE6E0] rounded-2xl"
              style={{ background: '#FFFFFF', border: '1px solid #ECE6E0', borderRadius: 16, padding: '24px' }}
            >
              <WarmSkeleton style={{ width: 176, height: 15, borderRadius: 6, marginBottom: 20 }} />
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(5, 1fr)',
                  gap: 12,
                  alignItems: 'flex-end',
                  height: 180,
                  padding: '16px 6px 0',
                  borderBottom: '1px solid #ECE6E0',
                }}
              >
                {[118, 86, 68, 52, 38].map((h, idx) => (
                  <div key={`shape-skel-${idx}`} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
                    <WarmSkeleton style={{ width: 26, height: 11, borderRadius: 5 }} />
                    <WarmSkeleton style={{ width: 34, height: h, borderRadius: '5px 5px 0 0' }} />
                  </div>
                ))}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 12, padding: '12px 6px 0' }}>
                {[0, 1, 2, 3, 4].map((idx) => (
                  <WarmSkeleton key={`shape-lbl-${idx}`} style={{ width: '80%', height: 12, borderRadius: 5, margin: '0 auto' }} />
                ))}
              </div>
            </div>
          </div>

          {/* Recent Transactions Skeleton (5 Baris Tabel) */}
          <div
            className="dashboard-card bg-white border border-[#ECE6E0] rounded-2xl"
            style={{
              background: '#FFFFFF',
              border: '1px solid #ECE6E0',
              borderRadius: 16,
              padding: '24px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 20 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <WarmSkeleton style={{ width: 154, height: 15, borderRadius: 6 }} />
                <WarmSkeleton style={{ width: 228, height: 11, borderRadius: 5 }} />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <WarmSkeleton style={{ width: 172, height: 30, borderRadius: 9999 }} />
                <WarmSkeleton style={{ width: 138, height: 14, borderRadius: 6 }} />
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {[0, 1, 2, 3, 4].map((idx) => (
                <div
                  key={`tx-skel-${idx}`}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1.6fr 1.6fr 0.8fr 1fr',
                    gap: 16,
                    paddingBottom: idx < 4 ? 14 : 0,
                    borderBottom: idx < 4 ? '1px solid #F1ECE6' : 'none',
                    alignItems: 'center',
                  }}
                >
                  <WarmSkeleton style={{ width: 82, height: 12, borderRadius: 5 }} />
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <WarmSkeleton style={{ width: 124, height: 13, borderRadius: 5 }} />
                    <WarmSkeleton style={{ width: 96, height: 10, borderRadius: 4 }} />
                  </div>
                  <WarmSkeleton style={{ width: 136, height: 12, borderRadius: 5 }} />
                  <WarmSkeleton style={{ width: 62, height: 22, borderRadius: 9999 }} />
                  <WarmSkeleton style={{ width: 88, height: 13, borderRadius: 5, marginLeft: 'auto' }} />
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      ) : (
        <motion.div
          key={`penjualan-data-${timeRange}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
          style={{ display: 'flex', flexDirection: 'column', gap: 32 }}
        >
          {/* KPI Strip (4 Kartu Sebaris dengan Stagger 70ms) */}
          <div
            className="owner-kpi-grid grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 bg-white border border-[#ECE6E0] rounded-2xl"
            style={{
              background: '#FFFFFF',
              border: '1px solid #ECE6E0',
              borderRadius: 16,
              display: 'grid',
              gridTemplateColumns: 'repeat(4, 1fr)',
            }}
          >
            {kpiItems.map((item, i) => (
              <DashboardReveal
                key={item.label}
                delayMs={i * 70}
                className="p-3.5 sm:p-5"
                style={{
                  padding: '22px 24px',
                  borderRight: i < kpiItems.length - 1 ? '1px solid #ECE6E0' : 'none',
                }}
              >
                <p className="owner-kpi-label" style={{ fontSize: 11.5, fontWeight: 600, letterSpacing: '0.07em', textTransform: 'uppercase', color: '#9B978F', margin: '0 0 8px' }}>
                  {item.label}
                </p>
                <AnimatePresence mode="wait">
                  <motion.p
                    key={`${timeRange}-${item.label}`}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.22, ease: 'easeOut' }}
                    className="owner-kpi-value text-[16px] sm:text-[24px] font-bold tracking-tight whitespace-nowrap"
                    style={{ fontSize: 20, fontWeight: 700, color: '#141413', margin: '0 0 4px', letterSpacing: '-0.02em', whiteSpace: 'nowrap' }}
                  >
                    {item.value}
                  </motion.p>
                </AnimatePresence>
                <p className="owner-kpi-sub" style={{ fontSize: 11.5, color: item.subColor, margin: 0 }}>{item.sub}</p>
              </DashboardReveal>
            ))}
          </div>

          {/* Trend Chart */}
          <DashboardReveal delayMs={60}>
            <div
              className="dashboard-card bg-white border border-[#ECE6E0] rounded-2xl"
              style={{ background: '#FFFFFF', border: '1px solid #ECE6E0', borderRadius: 16, padding: '24px 24px 16px' }}
            >
              <div className="owner-chart-header flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
                <div>
                  <h2 style={{ fontSize: 13.5, fontWeight: 700, color: '#141413', margin: 0 }}>Tren Penjualan Harian</h2>
                  <p style={{ fontSize: 11.5, color: '#9B978F', margin: '2px 0 0' }}>Nominal penjualan per hari (Online + Offline)</p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ width: 20, height: 2, background: '#141413', display: 'inline-block', borderRadius: 1 }} />
                    <span style={{ fontSize: 11.5, color: '#6B6760' }}>Online</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ width: 20, height: 2, background: '#F37338', display: 'inline-block', borderRadius: 1 }} />
                    <span style={{ fontSize: 11.5, color: '#6B6760' }}>Offline</span>
                  </div>
                </div>
              </div>
              <AreaLineChart key={timeRange} series={dailySeries} height={200} />
            </div>
          </DashboardReveal>

          {/* Channel Split + Nail Shape — 2 cols */}
          <div className="owner-two-col-grid grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
            {/* Channel split bar chart */}
            <DashboardReveal
              delayMs={0}
              className="dashboard-card bg-white border border-[#ECE6E0] rounded-2xl"
              style={{ background: '#FFFFFF', border: '1px solid #ECE6E0', borderRadius: 16, padding: '24px' }}
            >
              <h2 style={{ fontSize: 13.5, fontWeight: 700, color: '#141413', margin: '0 0 18px' }}>Komposisi Channel Penjualan</h2>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(2, 1fr)',
                  gap: 24,
                  alignItems: 'flex-end',
                  height: 150,
                  padding: '12px 16px 0',
                  borderBottom: '1px solid #EAE6E1',
                }}
              >
                {channelBars.map((ch, idx) => {
                  const barHeight = Math.max(8, Math.round((ch.pct / 100) * 108));
                  const isHovered = hoveredChannel === ch.label;
                  return (
                    <div
                      key={`${timeRange}-${ch.label}`}
                      onMouseEnter={() => setHoveredChannel(ch.label)}
                      onMouseLeave={() => setHoveredChannel(null)}
                      style={{
                        position: 'relative',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'flex-end',
                        height: '100%',
                        cursor: 'pointer',
                      }}
                    >
                      <AnimatePresence>
                        {isHovered && (
                          <motion.div
                            className="owner-chart-tooltip"
                            initial={{ opacity: 0, scale: 0.96 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.96 }}
                            transition={{ duration: 0.14, ease: 'easeOut' }}
                            style={{
                              position: 'absolute',
                              top: -6,
                              backgroundColor: '#141413',
                              color: '#FFFFFF',
                              border: '1px solid #2C2B29',
                              padding: '7px 11px',
                              borderRadius: 8,
                              fontSize: 11.5,
                              whiteSpace: 'nowrap',
                              pointerEvents: 'none',
                              boxShadow: '0 8px 20px rgba(20,20,19,0.24)',
                              zIndex: 10,
                            }}
                          >
                            <div className="text-white font-semibold" style={{ fontWeight: 600, color: '#FFFFFF', fontVariantNumeric: 'tabular-nums' }}>
                              {formatRupiah(ch.amount)}
                            </div>
                            <div className="text-neutral-300 text-xs" style={{ fontSize: 10.5, color: '#D4D4D8', marginTop: 1 }}>
                              {ch.count} transaksi ({ch.pct}%)
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      <span style={{ fontSize: 12, fontWeight: 700, color: ch.color, marginBottom: 6 }}>
                        {ch.pct}%
                      </span>
                      <motion.div
                        initial={{ scaleY: 0 }}
                        animate={{ scaleY: 1 }}
                        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1], delay: idx * 0.04 }}
                        style={{
                          width: '68%',
                          maxWidth: 76,
                          height: barHeight,
                          background: ch.color,
                          borderRadius: '6px 6px 0 0',
                          transformOrigin: 'bottom',
                          opacity: hoveredChannel && !isHovered ? 0.65 : 1,
                        }}
                      />
                    </div>
                  );
                })}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 24, padding: '8px 16px 0', textAlign: 'center' }}>
                {channelBars.map((ch) => (
                  <span key={ch.label} style={{ fontSize: 12, fontWeight: 600, color: '#141413' }}>
                    {ch.label}
                  </span>
                ))}
              </div>

              <div style={{ marginTop: 18, paddingTop: 16, borderTop: '1px solid #EAE6E1' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: 12, color: '#9B978F' }}>Order Berhasil (Online)</span>
                  <span style={{ fontSize: 12, fontWeight: 600, color: '#141413' }}>{kpi.approvedCount}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6 }}>
                  <span style={{ fontSize: 12, color: '#9B978F' }}>Transaksi Offline</span>
                  <span style={{ fontSize: 12, fontWeight: 600, color: '#141413' }}>{kpi.totalTransaksi - kpi.approvedCount}</span>
                </div>
              </div>
            </DashboardReveal>

            {/* Nail shape distribution bar chart */}
            <DashboardReveal
              delayMs={75}
              className="dashboard-card bg-white border border-[#ECE6E0] rounded-2xl"
              style={{ background: '#FFFFFF', border: '1px solid #ECE6E0', borderRadius: 16, padding: '24px' }}
            >
              <h2 style={{ fontSize: 13.5, fontWeight: 700, color: '#141413', margin: '0 0 18px' }}>Distribusi Bentuk Kuku</h2>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: `repeat(${DEMO_NAIL_SHAPES.length}, 1fr)`,
                  gap: 12,
                  alignItems: 'flex-end',
                  height: 180,
                  padding: '16px 6px 0',
                  borderBottom: '1px solid #EAE6E1',
                }}
              >
                {DEMO_NAIL_SHAPES.map((shape, i) => {
                  const barHeight = Math.max(14, Math.round((shape.pct / maxShapePct) * 126));
                  const isHovered = hoveredShape === shape.shape;
                  return (
                    <div
                      key={shape.shape}
                      onMouseEnter={() => setHoveredShape(shape.shape)}
                      onMouseLeave={() => setHoveredShape(null)}
                      style={{
                        position: 'relative',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'flex-end',
                        height: '100%',
                        cursor: 'pointer',
                      }}
                    >
                      <AnimatePresence>
                        {isHovered && (
                          <motion.div
                            className="owner-chart-tooltip"
                            initial={{ opacity: 0, scale: 0.96 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.96 }}
                            transition={{ duration: 0.14, ease: 'easeOut' }}
                            style={{
                              position: 'absolute',
                              top: -4,
                              backgroundColor: '#141413',
                              color: '#FFFFFF',
                              border: '1px solid #2C2B29',
                              padding: '6px 10px',
                              borderRadius: 8,
                              fontSize: 11.5,
                              fontWeight: 600,
                              whiteSpace: 'nowrap',
                              pointerEvents: 'none',
                              boxShadow: '0 8px 18px rgba(20,20,19,0.24)',
                              zIndex: 10,
                            }}
                          >
                            <span className="text-neutral-300" style={{ color: '#D4D4D8', fontWeight: 500 }}>
                              {shape.shape}:{' '}
                            </span>
                            <span className="text-white font-semibold" style={{ color: '#FFFFFF', fontWeight: 600 }}>
                              {shape.pct}%
                            </span>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      <span style={{ fontSize: 11, fontWeight: 600, color: i === 0 ? '#F37338' : '#6B6760', marginBottom: 6 }}>
                        {shape.pct}%
                      </span>
                      <motion.div
                        initial={{ scaleY: 0 }}
                        animate={{ scaleY: 1 }}
                        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1], delay: i * 0.04 }}
                        style={{
                          width: '72%',
                          maxWidth: 40,
                          height: barHeight,
                          background: i === 0 ? '#F37338' : '#141413',
                          borderRadius: '5px 5px 0 0',
                          transformOrigin: 'bottom',
                          opacity: hoveredShape && !isHovered ? 0.55 : 1,
                        }}
                      />
                    </div>
                  );
                })}
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: `repeat(${DEMO_NAIL_SHAPES.length}, 1fr)`,
                  gap: 12,
                  padding: '10px 6px 0',
                  textAlign: 'center',
                }}
              >
                {DEMO_NAIL_SHAPES.map((shape) => (
                  <span key={shape.shape} style={{ fontSize: 11.5, fontWeight: 500, color: '#141413' }}>
                    {shape.shape}
                  </span>
                ))}
              </div>
            </DashboardReveal>
          </div>

          {/* Transaksi Terakhir (Recent Transactions) */}
          <DashboardReveal delayMs={60}>
            <div
              className="dashboard-card bg-white border border-[#ECE6E0] rounded-2xl"
              style={{
                background: '#FFFFFF',
                border: '1px solid #ECE6E0',
                borderRadius: 16,
                padding: '24px',
              }}
            >
            {/* Header Kartu & Filter Cepat */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 14,
                marginBottom: 18,
              }}
            >
              <div>
                <h2
                  className="font-semibold"
                  style={{
                    fontSize: 15,
                    fontWeight: 600,
                    fontStyle: 'normal',
                    letterSpacing: '-0.02em',
                    color: '#141413',
                    margin: 0,
                    lineHeight: 1.3,
                  }}
                >
                  Transaksi Terakhir
                </h2>
                <p
                  className="text-xs"
                  style={{
                    fontSize: 12,
                    color: '#71717A',
                    margin: '3px 0 0',
                    lineHeight: 1.4,
                  }}
                >
                  6 riwayat penjualan terbaru (Online &amp; Offline)
                </p>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 10,
                }}
              >
                {/* Filter Pil Cepat: Semua | Online | Offline */}
                <div
                  role="tablist"
                  aria-label="Filter channel transaksi terakhir"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 3,
                    backgroundColor: '#F3F0EE',
                    borderRadius: 9999,
                    padding: 3,
                  }}
                >
                  {(['Semua', 'Online', 'Offline'] as RecentChannelFilter[]).map((pill) => {
                    const isActive = channelFilter === pill;
                    return (
                      <button
                        key={pill}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => setChannelFilter(pill)}
                        style={{
                          padding: '4px 12px',
                          borderRadius: 9999,
                          border: 'none',
                          backgroundColor: isActive ? '#141413' : 'transparent',
                          color: isActive ? '#FFFFFF' : '#6B6760',
                          fontSize: 11.5,
                          fontWeight: isActive ? 600 : 500,
                          cursor: 'pointer',
                          fontFamily: 'inherit',
                          transition: 'background-color 0.16s ease, color 0.16s ease',
                          lineHeight: 1.4,
                        }}
                        onMouseEnter={(e) => {
                          if (!isActive) e.currentTarget.style.color = '#141413';
                        }}
                        onMouseLeave={(e) => {
                          if (!isActive) e.currentTarget.style.color = '#6B6760';
                        }}
                      >
                        {pill}
                      </button>
                    );
                  })}
                </div>

                {/* Garis Pemisah Vertikal */}
                <span
                  aria-hidden="true"
                  className="h-4 w-px bg-[#E5DFD7] mx-1"
                  style={{
                    width: 1,
                    height: 16,
                    backgroundColor: '#E5DFD7',
                    margin: '0 4px',
                    display: 'inline-block',
                    flexShrink: 0,
                  }}
                />

                {/* Tombol Navigasi ke Tab Status Orderan */}
                <button
                  type="button"
                  onClick={onNavigateToOrders}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    padding: '4px 2px',
                    fontSize: 12.5,
                    fontWeight: 600,
                    color: '#F37338',
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    transition: 'color 0.15s ease',
                    whiteSpace: 'nowrap',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.color = '#141413';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.color = '#F37338';
                  }}
                >
                  <span>Lihat Status Orderan</span>
                  <IconArrowRight size={14} />
                </button>
              </div>
            </div>

            {/* Tabel Ringkas / Empty State */}
            <div className="overflow-x-auto" style={{ width: '100%', overflowX: 'auto' }}>
              {visibleTransactions.length === 0 ? (
                <div
                  style={{
                    padding: '38px 16px',
                    textAlign: 'center',
                    fontSize: 13,
                    fontWeight: 400,
                    color: '#71717A',
                    borderTop: '1px solid #F1ECE6',
                  }}
                >
                  Belum ada transaksi tercatat pada periode ini.
                </div>
              ) : (
                <table
                  style={{
                    width: '100%',
                    minWidth: 620,
                    borderCollapse: 'collapse',
                    textAlign: 'left',
                  }}
                >
                  <thead>
                    <tr style={{ borderBottom: '1px solid #ECE6E0' }}>
                      <th
                        style={{
                          padding: '10px 12px 10px 8px',
                          fontSize: 11,
                          fontWeight: 600,
                          letterSpacing: '0.06em',
                          textTransform: 'uppercase',
                          color: '#71717A',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        Tanggal
                      </th>
                      <th
                        style={{
                          padding: '10px 12px',
                          fontSize: 11,
                          fontWeight: 600,
                          letterSpacing: '0.06em',
                          textTransform: 'uppercase',
                          color: '#71717A',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        ID / Pelanggan
                      </th>
                      <th
                        style={{
                          padding: '10px 12px',
                          fontSize: 11,
                          fontWeight: 600,
                          letterSpacing: '0.06em',
                          textTransform: 'uppercase',
                          color: '#71717A',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        Item / Desain
                      </th>
                      <th
                        style={{
                          padding: '10px 12px',
                          fontSize: 11,
                          fontWeight: 600,
                          letterSpacing: '0.06em',
                          textTransform: 'uppercase',
                          color: '#71717A',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        Channel
                      </th>
                      <th
                        style={{
                          padding: '10px 8px 10px 12px',
                          fontSize: 11,
                          fontWeight: 600,
                          letterSpacing: '0.06em',
                          textTransform: 'uppercase',
                          color: '#71717A',
                          textAlign: 'right',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        Nominal
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleTransactions.map((tx, idx) => {
                      const isLast = idx === visibleTransactions.length - 1;
                      const isOnline = tx.channel === 'Online';
                      return (
                        <tr
                          key={tx.id}
                          className={isLast ? undefined : 'border-b border-[#F1ECE6]'}
                          style={{
                            borderBottom: isLast ? 'none' : '1px solid #F1ECE6',
                            transition: 'background-color 0.14s ease',
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.backgroundColor = '#FAF8F6';
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.backgroundColor = 'transparent';
                          }}
                        >
                          <td
                            style={{
                              padding: '13px 12px 13px 8px',
                              fontSize: 12.5,
                              fontWeight: 500,
                              color: '#52525B',
                              whiteSpace: 'nowrap',
                              verticalAlign: 'middle',
                            }}
                          >
                            {tx.dateLabel}
                          </td>
                          <td
                            style={{
                              padding: '13px 12px',
                              verticalAlign: 'middle',
                            }}
                          >
                            <div
                              style={{
                                fontSize: 13,
                                fontWeight: 600,
                                color: '#141413',
                                lineHeight: 1.3,
                              }}
                            >
                              {tx.customerName}
                            </div>
                            <div
                              style={{
                                fontSize: 11,
                                fontWeight: 500,
                                color: '#71717A',
                                marginTop: 2,
                                letterSpacing: '0.01em',
                              }}
                            >
                              {tx.displayCode}
                            </div>
                          </td>
                          <td
                            style={{
                              padding: '13px 12px',
                              fontSize: 13,
                              fontWeight: 500,
                              color: '#141413',
                              maxWidth: 240,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                              verticalAlign: 'middle',
                            }}
                            title={tx.itemName}
                          >
                            {tx.itemName}
                          </td>
                          <td
                            style={{
                              padding: '13px 12px',
                              verticalAlign: 'middle',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            <span
                              className={isOnline ? undefined : 'bg-[#F37338]/12'}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                padding: '3px 10px',
                                borderRadius: 9999,
                                fontSize: 11.5,
                                fontWeight: 600,
                                lineHeight: 1.35,
                                backgroundColor: isOnline ? '#141413' : 'rgba(243, 115, 56, 0.12)',
                                color: isOnline ? '#FFFFFF' : '#F37338',
                              }}
                            >
                              {tx.channel}
                            </span>
                          </td>
                          <td
                            className="font-semibold"
                            style={{
                              padding: '13px 8px 13px 12px',
                              fontSize: 13,
                              fontWeight: 600,
                              color: '#141413',
                              textAlign: 'right',
                              whiteSpace: 'nowrap',
                              fontVariantNumeric: 'tabular-nums',
                              verticalAlign: 'middle',
                            }}
                          >
                            {formatRupiah(tx.nominal)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
            </div>
          </DashboardReveal>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ─── Tab: Insight ─────────────────────────────────────────────────────────────

function InsightTab({
  forecastSeries,
  isLoading,
}: {
  forecastSeries: { date: string; actual: number | null; predicted: number | null; lo: number | null; hi: number | null }[];
  isLoading: boolean;
}) {
  const segItems = [
    { icon: <IconRepeat size={15} />, label: 'Repeat Order Rate', value: '34%', note: 'Pelanggan yang kembali memesan dalam 60 hari' },
    { icon: <IconClock size={15} />, label: 'Jam Puncak Order', value: '19:00–21:00', note: 'Waktu lonjakan permintaan terbesar' },
    { icon: <IconStar size={15} />, label: 'Avg. Hari Re-order', value: '28 hari', note: 'Rata-rata jeda antar pesanan pelanggan' },
  ];

  const actionableInsights = [
    { icon: <IconTrendLine size={14} />, text: 'Siapkan stok nail tips Almond ukuran M — permintaan naik 22% bulan ini.' },
    { icon: <IconUsers size={14} />, text: 'Segmen pelanggan usia 20–25 menunjukkan repeat order tertinggi; pertimbangkan program loyalitas.' },
    { icon: <IconStar size={14} />, text: 'Glazed Donut dan Blush Chrome mendominasi trending — prioritaskan ketersediaan bahan.' },
    { icon: <IconClock size={14} />, text: 'Puncak pesanan 19:00–21:00 WIB; jadwalkan posting konten promosi di jam tersebut.' },
    { icon: <IconRepeat size={14} />, text: 'Forecasting menunjukkan lonjakan omzet +12% dalam 14 hari ke depan — pastikan kapasitas produksi siap.' },
  ];

  return (
    <AnimatePresence mode="wait">
      {isLoading ? (
        <motion.div
          key="insight-skeleton"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
          style={{ display: 'flex', flexDirection: 'column', gap: 28 }}
          aria-busy="true"
          aria-label="Memuat insight data science"
        >
          {/* Forecasting Skeleton (h-[280px]) */}
          <div
            className="dashboard-card bg-white border border-[#ECE6E0] rounded-2xl h-[280px]"
            style={{
              background: '#FFFFFF',
              border: '1px solid #ECE6E0',
              borderRadius: 16,
              padding: '24px 24px 16px',
              minHeight: 280,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <WarmSkeleton style={{ width: 174, height: 15, borderRadius: 6 }} />
                <WarmSkeleton style={{ width: 282, maxWidth: '85vw', height: 11, borderRadius: 5 }} />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <WarmSkeleton style={{ width: 64, height: 12, borderRadius: 5 }} />
                <WarmSkeleton style={{ width: 68, height: 12, borderRadius: 5 }} />
              </div>
            </div>
            <WarmSkeleton style={{ width: '100%', height: 200, borderRadius: 12 }} />
          </div>

          {/* Design Trends + Size Distribution Skeleton */}
          <div className="owner-two-col-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
            <div
              className="dashboard-card bg-white border border-[#ECE6E0] rounded-2xl"
              style={{ background: '#FFFFFF', border: '1px solid #ECE6E0', borderRadius: 16, padding: '24px' }}
            >
              <WarmSkeleton style={{ width: 164, height: 15, borderRadius: 6, marginBottom: 22 }} />
              {[92, 84, 76, 68, 55].map((w, idx) => (
                <div
                  key={`trend-skel-${idx}`}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    paddingBottom: idx < 4 ? 14 : 0,
                    marginBottom: idx < 4 ? 14 : 0,
                    borderBottom: idx < 4 ? '1px solid #EAE6E1' : 'none',
                  }}
                >
                  <WarmSkeleton style={{ width: 20, height: 12, borderRadius: 4, flexShrink: 0 }} />
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <WarmSkeleton style={{ width: `${Math.round(w * 0.58)}%`, height: 13, borderRadius: 5 }} />
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <WarmSkeleton style={{ width: 62, height: 12, borderRadius: 4 }} />
                        <WarmSkeleton style={{ width: 52, height: 20, borderRadius: 999 }} />
                      </div>
                    </div>
                    <WarmSkeleton style={{ width: `${w}%`, height: 4, borderRadius: 999 }} />
                  </div>
                </div>
              ))}
            </div>

            <div
              className="dashboard-card bg-white border border-[#ECE6E0] rounded-2xl"
              style={{ background: '#FFFFFF', border: '1px solid #ECE6E0', borderRadius: 16, padding: '24px' }}
            >
              <WarmSkeleton style={{ width: 172, height: 15, borderRadius: 6, marginBottom: 20 }} />
              <WarmSkeleton style={{ width: '100%', height: 26, borderRadius: 6, marginBottom: 20 }} />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {[0, 1, 2, 3].map((idx) => (
                  <div key={`size-skel-${idx}`} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <WarmSkeleton style={{ width: 92, height: 13, borderRadius: 5 }} />
                    <WarmSkeleton style={{ width: 38, height: 13, borderRadius: 5 }} />
                  </div>
                ))}
              </div>
              <div style={{ marginTop: 24, paddingTop: 20, borderTop: '1px solid #EAE6E1', display: 'flex', flexDirection: 'column', gap: 12 }}>
                <WarmSkeleton style={{ width: 156, height: 12, borderRadius: 5 }} />
                {[0, 1, 2].map((idx) => (
                  <div key={`seg-skel-${idx}`} style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                    <WarmSkeleton style={{ width: '62%', height: 13, borderRadius: 5 }} />
                    <WarmSkeleton style={{ width: '82%', height: 11, borderRadius: 5 }} />
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Actionable Insights Skeleton (5 Baris List) */}
          <div
            className="dashboard-card bg-white border border-[#ECE6E0] rounded-2xl"
            style={{ background: '#FFFFFF', border: '1px solid #ECE6E0', borderRadius: 16, padding: '24px' }}
          >
            <WarmSkeleton style={{ width: 186, height: 15, borderRadius: 6, marginBottom: 18 }} />
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {[84, 92, 78, 86, 90].map((w, idx) => (
                <div
                  key={`rec-skel-${idx}`}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    padding: '15px 0',
                    borderBottom: idx < 4 ? '1px solid #EAE6E1' : 'none',
                  }}
                >
                  <WarmSkeleton style={{ width: 16, height: 16, borderRadius: 999, flexShrink: 0 }} />
                  <WarmSkeleton style={{ width: `${w}%`, height: 14, borderRadius: 6 }} />
                </div>
              ))}
            </div>
          </div>

          {/* Data Science Status Footer Skeleton */}
          <div
            className="bg-white border border-[#ECE6E0] rounded-2xl"
            style={{
              background: '#FFFFFF',
              border: '1px solid #ECE6E0',
              borderRadius: 16,
              padding: '14px 24px',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
            }}
          >
            <WarmSkeleton style={{ width: 16, height: 16, borderRadius: '50%', flexShrink: 0 }} />
            <WarmSkeleton style={{ width: 340, maxWidth: '80%', height: 12, borderRadius: 5 }} />
          </div>
        </motion.div>
      ) : (
        <motion.div
          key="insight-data"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
          style={{ display: 'flex', flexDirection: 'column', gap: 28 }}
        >
          {/* Forecasting Chart */}
          <DashboardReveal delayMs={0}>
            <div
              className="dashboard-card bg-white border border-[#ECE6E0] rounded-2xl"
              style={{ background: '#FFFFFF', border: '1px solid #ECE6E0', borderRadius: 16, padding: '24px 24px 16px' }}
            >
              <div className="owner-chart-header flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
                <div>
                  <h2 style={{ fontSize: 13.5, fontWeight: 700, color: '#141413', margin: 0 }}>Forecasting Penjualan</h2>
                  <p style={{ fontSize: 11.5, color: '#9B978F', margin: '2px 0 0' }}>30 hari aktual + prediksi 14 hari ke depan (Tim Data Science)</p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ width: 20, height: 2, background: '#141413', display: 'inline-block', borderRadius: 1 }} />
                    <span style={{ fontSize: 11.5, color: '#6B6760' }}>Aktual</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <svg width="20" height="4" style={{ display: 'block' }}>
                      <line x1="0" y1="2" x2="20" y2="2" stroke="#F37338" strokeWidth="2" strokeDasharray="4 2" />
                    </svg>
                    <span style={{ fontSize: 11.5, color: '#6B6760' }}>Prediksi</span>
                  </div>
                </div>
              </div>
              <ForecastChart series={forecastSeries} height={200} />
            </div>
          </DashboardReveal>

          {/* Design Trends + Size Distribution — 2 cols */}
          <div className="owner-two-col-grid grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
            {/* Design Trends */}
            <DashboardReveal
              delayMs={0}
              className="dashboard-card bg-white border border-[#ECE6E0] rounded-2xl"
              style={{ background: '#FFFFFF', border: '1px solid #ECE6E0', borderRadius: 16, padding: '24px' }}
            >
              <h2 style={{ fontSize: 13.5, fontWeight: 700, color: '#141413', margin: '0 0 20px' }}>Tren Desain Teratas</h2>
              {DEMO_DESIGN_TRENDS.map((trend, i) => {
                const badgeStyle =
                  trend.delta === 'up'
                    ? { bg: '#ECFDF5', border: '1px solid #BBF7D0', color: '#15803D', label: 'Naik' }
                    : trend.delta === 'down'
                    ? { bg: '#FFF1F2', border: '1px solid #FECDD3', color: '#BE123C', label: 'Turun' }
                    : { bg: '#F4F4F5', border: '1px solid #E4E4E7', color: '#52525B', label: 'Stabil' };

                return (
                  <div
                    key={trend.name}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 12,
                      paddingBottom: i < DEMO_DESIGN_TRENDS.length - 1 ? 14 : 0,
                      marginBottom: i < DEMO_DESIGN_TRENDS.length - 1 ? 14 : 0,
                      borderBottom: i < DEMO_DESIGN_TRENDS.length - 1 ? '1px solid #EAE6E1' : 'none',
                    }}
                  >
                    <span style={{ fontSize: 11, fontWeight: 600, color: '#9B978F', width: 20, textAlign: 'right', flexShrink: 0 }}>
                      #{i + 1}
                    </span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6 }}>
                        <span
                          style={{
                            fontSize: 13,
                            fontWeight: 600,
                            color: '#141413',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {trend.name}
                        </span>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                          <span
                            style={{
                              fontSize: 11.5,
                              fontWeight: 600,
                              color: '#52525B',
                              fontVariantNumeric: 'tabular-nums',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {trend.soldSets} set{' '}
                            <span style={{ color: '#8A857D', fontWeight: 500 }}>({trend.sharePct}%)</span>
                          </span>
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 3,
                              padding: '2px 7px',
                              borderRadius: 999,
                              backgroundColor: badgeStyle.bg,
                              border: badgeStyle.border,
                              color: badgeStyle.color,
                              fontSize: 10.5,
                              fontWeight: 600,
                              lineHeight: 1.3,
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {trend.delta === 'up' ? (
                              <IconTrendUpBadge size={11} />
                            ) : trend.delta === 'down' ? (
                              <IconTrendDownBadge size={11} />
                            ) : (
                              <IconTrendFlatBadge size={11} />
                            )}
                            <span>{badgeStyle.label}</span>
                          </span>
                        </div>
                      </div>
                      <div style={{ height: 4, background: '#F3F0EE', borderRadius: 999, overflow: 'hidden' }}>
                        <motion.div
                          initial={{ scaleX: 0 }}
                          animate={{ scaleX: 1 }}
                          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1], delay: i * 0.04 }}
                          style={{
                            width: `${trend.score}%`,
                            height: '100%',
                            background: i === 0 ? '#F37338' : '#141413',
                            borderRadius: 999,
                            transformOrigin: 'left',
                          }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </DashboardReveal>

            {/* Size Distribution */}
            <DashboardReveal
              delayMs={75}
              className="dashboard-card bg-white border border-[#ECE6E0] rounded-2xl"
              style={{ background: '#FFFFFF', border: '1px solid #ECE6E0', borderRadius: 16, padding: '24px' }}
            >
              <h2 style={{ fontSize: 13.5, fontWeight: 700, color: '#141413', margin: '0 0 20px' }}>Distribusi Ukuran Kuku</h2>
              {/* Proportional bar */}
              <div style={{ display: 'flex', borderRadius: 6, overflow: 'hidden', height: 26, marginBottom: 20 }}>
                {DEMO_SIZE_SHARES.map((s, i) => {
                  const barBg = i === 0 ? '#DDD8D0' : i === 1 ? '#8C867E' : i === 2 ? '#57534E' : '#141413';
                  const barTextColor = i === 0 ? '#141413' : '#FFFFFF';
                  return (
                    <motion.div
                      key={s.label}
                      title={`${s.label}: ${s.pct}%`}
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1], delay: i * 0.04 }}
                      style={{
                        width: `${s.pct}%`,
                        background: barBg,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        transformOrigin: 'left',
                      }}
                    >
                      {s.pct > 8 && (
                        <span style={{ fontSize: 10, fontWeight: 700, color: barTextColor, letterSpacing: '0.02em' }}>
                          {s.label}
                        </span>
                      )}
                    </motion.div>
                  );
                })}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {DEMO_SIZE_SHARES.map((s, i) => (
                  <div key={s.label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span
                        style={{
                          width: 10,
                          height: 10,
                          borderRadius: 2,
                          flexShrink: 0,
                          background: i === 0 ? '#DDD8D0' : i === 1 ? '#8C867E' : i === 2 ? '#57534E' : '#141413',
                          border: i === 0 ? '1px solid #C8C2B8' : 'none',
                        }}
                      />
                      <span style={{ fontSize: 13, color: '#141413' }}>Size {s.label}</span>
                    </div>
                    <span style={{ fontSize: 13, fontWeight: 600, color: '#141413', fontVariantNumeric: 'tabular-nums' }}>{s.pct}%</span>
                  </div>
                ))}
              </div>

              {/* Customer Segmentation summary */}
              <div style={{ marginTop: 24, paddingTop: 20, borderTop: '1px solid #EAE6E1', display: 'flex', flexDirection: 'column', gap: 10 }}>
                <h3 style={{ fontSize: 12.5, fontWeight: 700, color: '#141413', margin: '0 0 4px', textTransform: 'uppercase', letterSpacing: '0.07em' }}>Segmentasi Pelanggan</h3>
                {segItems.map((s) => (
                  <div key={s.label} style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                    <span style={{ color: '#F37338', flexShrink: 0, marginTop: 1 }}>{s.icon}</span>
                    <div>
                      <p style={{ fontSize: 12, fontWeight: 600, color: '#141413', margin: 0 }}>{s.value} — {s.label}</p>
                      <p style={{ fontSize: 11, color: '#9B978F', margin: '1px 0 0' }}>{s.note}</p>
                    </div>
                  </div>
                ))}
              </div>
            </DashboardReveal>
          </div>

          {/* Actionable Insights */}
          <DashboardReveal
            delayMs={50}
            className="dashboard-card bg-white border border-[#ECE6E0] rounded-2xl"
            style={{ background: '#FFFFFF', border: '1px solid #ECE6E0', borderRadius: 16, padding: '24px' }}
          >
            <h2 style={{ fontSize: 13.5, fontWeight: 700, color: '#141413', margin: '0 0 18px' }}>Rekomendasi Actionable</h2>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {actionableInsights.map((item, i) => (
                <div
                  key={i}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 12,
                    padding: '14px 0',
                    borderBottom: i < actionableInsights.length - 1 ? '1px solid #EAE6E1' : 'none',
                  }}
                >
                  <span style={{ color: '#F37338', flexShrink: 0, marginTop: 1 }}>{item.icon}</span>
                  <p style={{ fontSize: 13.5, color: '#141413', margin: 0, lineHeight: 1.55 }}>{item.text}</p>
                </div>
              ))}
            </div>
          </DashboardReveal>

          {/* Data Science Status Footer */}
          <DashboardReveal
            delayMs={80}
            className="bg-white border border-[#ECE6E0] rounded-2xl"
            style={{
              background: '#FFFFFF',
              border: '1px solid #ECE6E0',
              borderRadius: 16,
              padding: '14px 24px',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
            }}
          >
            <span style={{ color: '#9B978F', flexShrink: 0 }}><IconInfo /></span>
            <p style={{ fontSize: 12, color: '#9B978F', margin: 0 }}>
              <strong style={{ color: '#6B6760' }}>Data Science Model</strong>
              {' '}·{' '}Terakhir diperbarui: 25 Nov 2026
              {' '}·{' '}Siap integrasi endpoint API
            </p>
          </DashboardReveal>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
