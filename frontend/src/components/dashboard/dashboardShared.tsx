'use client';

import { useState } from 'react';
import { auth } from '@/config/firebase';
import { apiClient, BACKEND_URL } from '@/lib/apiClient';
import { formatNailSizeSummary, getNailSizeData } from '@/services/nailSizeService';
import { normalizeConsultationStatus } from '@/services/consultationService';
import type {
  ConsultationNailPhotos,
  ConsultationOrderStatus,
  NailMeasurementMethod,
  NailMeasurements,
} from '@/types';

export { BACKEND_URL };
export { DashboardReveal, type DashboardRevealProps } from './DashboardMotionSkeleton';
export const LS_KEY_OFFLINE_SALES = 'dinail_offline_sales';
export const LS_KEY_OFFLINE_BATCHES = 'dinail_offline_batches';
const LS_KEY_ADMIN_ORDERS_CACHE = 'dinail_admin_orders_cache';

export type AdminOrderStatus = ConsultationOrderStatus;

export const ADMIN_STATUS_LABEL: Record<AdminOrderStatus, string> = {
  menunggu: 'Dalam Antrian',
  disetujui: 'Disetujui',
  ditolak: 'Ditolak',
};

export const ADMIN_STATUS_TABS: Array<{ key: 'Semua' | AdminOrderStatus; label: string }> = [
  { key: 'Semua', label: 'Semua' },
  { key: 'menunggu', label: 'Dalam Antrian' },
  { key: 'disetujui', label: 'Disetujui' },
  { key: 'ditolak', label: 'Ditolak' },
];

export interface AdminOrder {
  consultationId: string;
  userId?: string;
  customerName?: string;
  nailSizeSummary?: string;
  measurementMethod?: NailMeasurementMethod;
  nailMeasurements?: {
    leftHand: NailMeasurements;
    rightHand?: NailMeasurements;
    unit?: string;
  };
  nailPhotos?: ConsultationNailPhotos;
  aiConfidenceScore?: number;
  referenceLink?: string;
  submittedAt: string;
  createdAtIso?: string;
  status: string;
  serviceType: string;
  designName: string;
  variant: string;
  notes: string;
  estimasiHarga: string;
  photoUrl: string;
  shopeeUrl?: string;
  adminFeedback?: string;
  reviewedAt?: string;
  storageKey: string;
}

export interface OfflineSaleItem {
  id: string;
  batchId: string;
  batchFileName: string;
  tanggal: string;
  namaPelanggan: string;
  itemDesain: string;
  nominal: number;
  channel: 'Offline';
  createdAt: string;
}

export interface OfflineBatch {
  batchId: string;
  fileName: string;
  importedAt: string;
  importedAtIso?: string;
  rowCount: number;
  totalNominal: number;
}

export interface BackendConsultationAdmin {
  consultationCode?: string;
  id?: string;
  userId?: string;
  user?: {
    id?: string;
    name?: string;
    email?: string;
    savedSizePreset?: string;
    savedMeasurements?: {
      leftHand?: NailMeasurements;
      rightHand?: NailMeasurements;
      unit?: string;
    } | null;
  };
  confirmedSize?: string;
  aiSuggestedSize?: string;
  referenceLink?: string;
  createdAt?: string;
  status?: string;
  serviceType?: string;
  designName?: string;
  variant?: string;
  customerNotes?: string;
  estimatedPrice?: string;
  photoUrl?: string;
  nailPhotos?: ConsultationNailPhotos;
  aiConfidenceScore?: number;
  aiMeasurements?: {
    leftHand?: NailMeasurements;
    rightHand?: NailMeasurements;
    unit?: string;
    measurementMethod?: NailMeasurementMethod;
    nailPhotos?: ConsultationNailPhotos;
    confidenceScore?: number;
  } | null;
  shopeeUrl?: string;
  adminFeedback?: string;
  reviewedAt?: string;
}

export function formatRupiah(amount: number): string {
  return 'Rp ' + amount.toLocaleString('id-ID');
}

export function parseNominal(str: string | number | undefined): number {
  if (typeof str === 'number') return isNaN(str) ? 0 : str;
  if (!str) return 0;
  const cleaned = String(str).replace(/[^0-9]/g, '');
  const val = parseInt(cleaned, 10);
  return isNaN(val) ? 0 : val;
}

const ID_MONTH_LOOKUP: Record<string, number> = {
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
  des: 11, december: 11, desember: 11, dec: 11,
};

export function parseDashboardTimestamp(dateStr?: string, fallbackCode?: string): number {
  if (dateStr) {
    const trimmed = String(dateStr).trim();
    // 1. Format lokal Indonesia: "27 Nov 2026, 14:30" atau "27 Nov 2026, 14.30" atau "27 Nov 2026"
    const idMatch = trimmed.match(/(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})(?:[,\s]+(\d{1,2})[:.](\d{2}))?/);
    if (idMatch) {
      const monthIdx = ID_MONTH_LOOKUP[idMatch[2].toLowerCase()];
      if (monthIdx !== undefined) {
        const h = idMatch[4] !== undefined ? Math.min(23, Number(idMatch[4])) : 0;
        const m = idMatch[5] !== undefined ? Math.min(59, Number(idMatch[5])) : 0;
        const dt = new Date(Number(idMatch[3]), monthIdx, Number(idMatch[1]), h, m, 0);
        if (!isNaN(dt.getTime())) return dt.getTime();
      }
    }

    // 2. Format DD/MM/YYYY atau DD-MM-YYYY
    const dmyMatch = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:[,\s]+(\d{1,2})[:.](\d{2}))?/);
    if (dmyMatch) {
      const h = dmyMatch[4] !== undefined ? Math.min(23, Number(dmyMatch[4])) : 0;
      const m = dmyMatch[5] !== undefined ? Math.min(59, Number(dmyMatch[5])) : 0;
      const dt = new Date(Number(dmyMatch[3]), Number(dmyMatch[2]) - 1, Number(dmyMatch[1]), h, m, 0);
      if (!isNaN(dt.getTime())) return dt.getTime();
    }

    // 3. ISO timestamp atau Date standar
    const direct = new Date(trimmed);
    if (!isNaN(direct.getTime())) return direct.getTime();
  }

  // 4. Fallback dari pola ID DNL-KNS-YYYYMMDD-XX
  if (fallbackCode) {
    const codeMatch = fallbackCode.match(/(\d{4})(\d{2})(\d{2})-(\d+)/);
    if (codeMatch) {
      const dt = new Date(
        Number(codeMatch[1]),
        Number(codeMatch[2]) - 1,
        Number(codeMatch[3]),
        0,
        0,
        Number(codeMatch[4]) % 60
      );
      if (!isNaN(dt.getTime())) return dt.getTime();
    }
  }

  return 0;
}

export function sortOrdersNewestFirst(list: AdminOrder[]): AdminOrder[] {
  return [...list].sort((a, b) => {
    const tA = a.createdAtIso
      ? parseDashboardTimestamp(a.createdAtIso, a.consultationId)
      : parseDashboardTimestamp(a.submittedAt, a.consultationId);
    const tB = b.createdAtIso
      ? parseDashboardTimestamp(b.createdAtIso, b.consultationId)
      : parseDashboardTimestamp(b.submittedAt, b.consultationId);
    if (tB !== tA) return tB - tA;
    return b.consultationId.localeCompare(a.consultationId);
  });
}

export function normalizeOrderStatus(status: string): AdminOrderStatus {
  return normalizeConsultationStatus(status);
}

export function mapBackendConsultation(c: BackendConsultationAdmin): AdminOrder {
  const createdAtDate = c.createdAt ? new Date(c.createdAt) : new Date();
  const dateLabel = createdAtDate.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const timeLabel = createdAtDate.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const resolvedUserId = c.userId || c.user?.id;
  const localNailFallback = typeof window !== 'undefined' ? getNailSizeData(resolvedUserId) : null;
  const backendNailPhotos = c.nailPhotos || c.aiMeasurements?.nailPhotos;
  const nailPhotos: ConsultationNailPhotos | undefined =
    backendNailPhotos && (backendNailPhotos.fourFingersUrl || backendNailPhotos.thumbUrl)
      ? backendNailPhotos
      : localNailFallback && (localNailFallback.fourFingersPhotoUrl || localNailFallback.thumbPhotoUrl)
      ? {
          fourFingersUrl: localNailFallback.fourFingersPhotoUrl,
          thumbUrl: localNailFallback.thumbPhotoUrl,
        }
      : undefined;

  const rawLeft =
    c.aiMeasurements?.leftHand ||
    c.user?.savedMeasurements?.leftHand ||
    localNailFallback?.leftHand;
  const rawRight =
    c.aiMeasurements?.rightHand ||
    c.user?.savedMeasurements?.rightHand ||
    localNailFallback?.rightHand ||
    rawLeft;

  const presetLabel =
    c.aiSuggestedSize || c.user?.savedSizePreset || c.confirmedSize || localNailFallback?.preset || 'M';
  const normalizedPreset =
    presetLabel === 'XS' || presetLabel === 'S' || presetLabel === 'M' || presetLabel === 'L' || presetLabel === 'Custom'
      ? presetLabel
      : 'Custom';

  let nailSizeSummary = `Size ${presetLabel}`;
  if (rawLeft && typeof rawLeft.thumb === 'number') {
    nailSizeSummary = formatNailSizeSummary({
      preset: normalizedPreset,
      leftHand: rawLeft,
      rightHand: rawRight || rawLeft,
      syncHands: !rawRight || JSON.stringify(rawLeft) === JSON.stringify(rawRight),
      photoUrl: null,
    });
  } else if (c.confirmedSize) {
    nailSizeSummary = c.confirmedSize;
  }

  const hasPhotos = Boolean(nailPhotos?.fourFingersUrl || nailPhotos?.thumbUrl);
  const measurementMethod: NailMeasurementMethod = hasPhotos
    ? 'ai_photo'
    : c.aiMeasurements?.measurementMethod === 'ai_photo'
      ? 'ai_photo'
      : 'manual';

  return {
    consultationId: c.consultationCode || c.id || 'DNL-ORD-UNKNOWN',
    userId: resolvedUserId,
    customerName: c.user?.name || c.user?.email || 'Customer',
    nailSizeSummary,
    measurementMethod,
    nailMeasurements: rawLeft
      ? {
          leftHand: rawLeft,
          rightHand: rawRight || rawLeft,
          unit: 'mm',
        }
      : undefined,
    nailPhotos,
    aiConfidenceScore: c.aiConfidenceScore ?? c.aiMeasurements?.confidenceScore ?? localNailFallback?.aiConfidenceScore,
    referenceLink: c.referenceLink || undefined,
    submittedAt: `${dateLabel}, ${timeLabel}`,
    createdAtIso: c.createdAt,
    status: normalizeOrderStatus(c.status || 'menunggu'),
    serviceType: c.serviceType || 'Custom Press-On Nails',
    designName: c.designName || 'Custom Press-On Nails',
    variant: c.variant || 'Custom',
    notes: c.customerNotes || '',
    estimasiHarga: c.estimatedPrice || 'Menunggu estimasi',
    photoUrl: c.photoUrl || '',
    shopeeUrl: c.shopeeUrl || undefined,
    adminFeedback: c.adminFeedback || undefined,
    reviewedAt: c.reviewedAt || undefined,
    storageKey: 'backend_api',
  };
}

export function loadAllConsultations(): AdminOrder[] {
  if (typeof window === 'undefined') return [];
  const results: AdminOrder[] = [];
  const seenIds = new Set<string>();
  try {
    const cachedRaw = localStorage.getItem(LS_KEY_ADMIN_ORDERS_CACHE);
    if (cachedRaw) {
      const cachedList = JSON.parse(cachedRaw);
      if (Array.isArray(cachedList)) {
        cachedList.forEach((ord) => {
          if (ord && ord.consultationId && !seenIds.has(ord.consultationId)) {
            seenIds.add(ord.consultationId);
            results.push(ord);
          }
        });
      }
    }

    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith('dinail_consultations_')) {
        const raw = localStorage.getItem(key);
        if (raw) {
          const list = JSON.parse(raw);
          if (Array.isArray(list)) {
            list.forEach((ord) => {
              if (ord && ord.consultationId && !seenIds.has(ord.consultationId)) {
                seenIds.add(ord.consultationId);
                const hasOwnPhotos = Boolean(
                  ord.nailPhotos?.fourFingersUrl || ord.nailPhotos?.thumbUrl
                );
                const fallbackNail = !hasOwnPhotos ? getNailSizeData(ord.userId) : null;
                const nailPhotos: ConsultationNailPhotos | undefined = hasOwnPhotos
                  ? ord.nailPhotos
                  : fallbackNail && (fallbackNail.fourFingersPhotoUrl || fallbackNail.thumbPhotoUrl)
                  ? {
                      fourFingersUrl: fallbackNail.fourFingersPhotoUrl,
                      thumbUrl: fallbackNail.thumbPhotoUrl,
                    }
                  : undefined;

                results.push({
                  ...ord,
                  nailPhotos,
                  aiConfidenceScore: ord.aiConfidenceScore ?? fallbackNail?.aiConfidenceScore,
                  storageKey: key,
                });
              }
            });
          }
        }
      }
    }
  } catch (err) {
    console.error('Failed to read consultations:', err);
  }
  return sortOrdersNewestFirst(results);
}

export function saveOrderUpdate(
  storageKey: string,
  consultationId: string,
  newStatus: AdminOrderStatus,
  feedback?: string,
  estimasiHarga?: string,
  shopeeUrl?: string
) {
  if (typeof window === 'undefined') return;
  try {
    const now = new Date();
    const dateLabel = now.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });

    const targetKeys: string[] = [];
    if (storageKey && storageKey !== 'backend_api') {
      targetKeys.push(storageKey);
    } else {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith('dinail_consultations_')) {
          targetKeys.push(key);
        }
      }
    }

    targetKeys.forEach((key) => {
      const raw = localStorage.getItem(key);
      if (!raw) return;
      const list = JSON.parse(raw);
      if (!Array.isArray(list)) return;

      let matched = false;
      const updated = list.map((item) => {
        if (item.consultationId === consultationId) {
          matched = true;
          return {
            ...item,
            status: newStatus,
            adminFeedback: feedback !== undefined ? feedback : item.adminFeedback,
            estimasiHarga: estimasiHarga || item.estimasiHarga || 'Rp 145.000',
            shopeeUrl: shopeeUrl !== undefined ? shopeeUrl : item.shopeeUrl,
            reviewedAt: dateLabel,
          };
        }
        return item;
      });

      if (matched) {
        localStorage.setItem(key, JSON.stringify(updated));
      }
    });
  } catch (err) {
    console.error('Failed to update consultation:', err);
  }
}

export function loadOfflineSales(): OfflineSaleItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(LS_KEY_OFFLINE_SALES);
    if (raw) return JSON.parse(raw);
  } catch {}
  return [];
}

export function saveOfflineSales(sales: OfflineSaleItem[]) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LS_KEY_OFFLINE_SALES, JSON.stringify(sales));
  } catch {}
}

export function loadOfflineBatches(): OfflineBatch[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(LS_KEY_OFFLINE_BATCHES);
    if (raw) return JSON.parse(raw);
  } catch {}
  return [];
}

export function saveOfflineBatches(batches: OfflineBatch[]) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LS_KEY_OFFLINE_BATCHES, JSON.stringify(batches));
  } catch {}
}

export async function getAuthHeaders(): Promise<Record<string, string>> {
  try {
    const token = await auth.currentUser?.getIdToken();
    if (token) {
      return { Authorization: `Bearer ${token}` };
    }
  } catch {
    // Ignore token acquisition failure and fall back to local storage
  }
  return {};
}

export async function fetchConsultationsWithAuth(): Promise<AdminOrder[] | null> {
  try {
    const authHeaders = await getAuthHeaders();
    const { data: json } = await apiClient.get('/api/v1/consultations', {
      headers: authHeaders,
    });
    if (json.success && Array.isArray(json.data)) {
      const backendOrders = sortOrdersNewestFirst(json.data.map(mapBackendConsultation));
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(LS_KEY_ADMIN_ORDERS_CACHE, JSON.stringify(backendOrders));
        } catch {
          // Ignore quota error on cache sync
        }
      }
      return backendOrders;
    }
  } catch {
    // Local fallback silently used if backend is temporarily offline
  }
  return null;
}

export async function patchConsultationWithAuth(
  order: AdminOrder,
  newStatus: AdminOrderStatus,
  feedback?: string,
  estimasiHarga?: string,
  shopeeUrl?: string
): Promise<void> {
  saveOrderUpdate(order.storageKey, order.consultationId, newStatus, feedback, estimasiHarga, shopeeUrl);
  try {
    const authHeaders = await getAuthHeaders();
    await apiClient.patch(
      `/api/v1/consultations/${encodeURIComponent(order.consultationId)}`,
      {
        status: newStatus,
        adminFeedback: feedback,
        estimatedPrice: estimasiHarga,
        shopeeUrl,
      },
      {
        headers: authHeaders,
      }
    );
  } catch {
    // Local update applied as fallback
  }
}

// ─── Shared SVG Icons ────────────────────────────────────────────────────────

export function IconClipboard({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
      <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
    </svg>
  );
}

export function IconUploadCloud({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="16 16 12 12 8 16" />
      <line x1="12" y1="12" x2="12" y2="21" />
      <path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3" />
    </svg>
  );
}

export function IconArrowLeft({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="19" y1="12" x2="5" y2="12" />
      <polyline points="12 19 5 12 12 5" />
    </svg>
  );
}

export function IconCopy({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  );
}

export function IconDownload({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  );
}

export function IconTrash({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
    </svg>
  );
}

export function IconRefresh({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="23 4 23 10 17 10" />
      <polyline points="1 20 1 14 7 14" />
      <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
    </svg>
  );
}

export function IconCheck({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

export function IconInboxEmpty({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="22 12 16 12 14 15 10 15 8 12 2 12" />
      <path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" />
      <line x1="12" y1="9" x2="12.01" y2="9" />
    </svg>
  );
}

export function IconInfo({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="16" x2="12" y2="12" />
      <line x1="12" y1="8" x2="12.01" y2="8" />
    </svg>
  );
}

export function CopyPill({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };
  return (
    <button
      type="button"
      onClick={handleCopy}
      title={copied ? 'ID tersalin' : 'Salin ID'}
      aria-label={copied ? 'ID tersalin' : 'Salin ID'}
      style={{
        background: 'none',
        border: 'none',
        cursor: 'pointer',
        padding: 2,
        color: copied ? '#16A34A' : '#767676',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        lineHeight: 1,
      }}
    >
      {copied ? <IconCheck size={12} /> : <IconCopy size={12} />}
    </button>
  );
}
