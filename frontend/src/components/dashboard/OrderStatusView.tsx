'use client';

import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import ConfirmModal from '@/components/ui/ConfirmModal';
import ReferenceDesignPreview from '@/components/ReferenceDesignPreview';
import { formatNailFingerDetail } from '@/services/nailSizeService';
import {
  DashboardReveal,
  OrderStatusSkeleton,
} from '@/components/dashboard/DashboardMotionSkeleton';
import {
  type AdminOrder,
  type AdminOrderStatus,
  ADMIN_STATUS_LABEL,
  ADMIN_STATUS_TABS,
  CopyPill,
  IconInboxEmpty,
  normalizeOrderStatus,
  patchConsultationWithAuth,
  sortOrdersNewestFirst,
} from '@/components/dashboard/dashboardShared';

export interface OrderStatusViewProps {
  orders: AdminOrder[];
  isLoading: boolean;
  onOrderSaved: (updatedOrder: AdminOrder) => Promise<void> | void;
  onShowToast: (message: string) => void;
  layoutIdPrefix?: string;
}

const ORDERS_PER_PAGE = 10;

const ADMIN_QUICK_FEEDBACKS = [
  'Ukuran kuku & foto sudah sesuai.',
  'Foto kurang jelas / koin tidak terbaca, mohon unggah ulang di menu Ukuran Kuku.',
  'Ukuran disesuaikan berdasarkan foto.',
] as const;

function getOrderPageNumbers(current: number, total: number): Array<number | 'ellipsis'> {
  if (total <= 6) return Array.from({ length: total }, (_, i) => i + 1);
  if (current <= 3) return [1, 2, 3, 4, 'ellipsis', total];
  if (current >= total - 2) return [1, 'ellipsis', total - 3, total - 2, total - 1, total];
  return [1, 'ellipsis', current - 1, current, current + 1, 'ellipsis', total];
}

function splitSubmittedDateTime(raw: string): { dateLabel: string; timeLabel: string } {
  const trimmed = (raw || '').trim();
  if (!trimmed) return { dateLabel: '-', timeLabel: '' };
  const commaIdx = trimmed.indexOf(',');
  if (commaIdx !== -1) {
    return {
      dateLabel: trimmed.slice(0, commaIdx).trim(),
      timeLabel: trimmed.slice(commaIdx + 1).trim(),
    };
  }
  const spaceTimeMatch = trimmed.match(/^(.+?)\s+(\d{1,2}[:.]\d{2}(?:\s*[APap][Mm])?)$/);
  if (spaceTimeMatch) {
    return {
      dateLabel: spaceTimeMatch[1].trim(),
      timeLabel: spaceTimeMatch[2].trim(),
    };
  }
  return { dateLabel: trimmed, timeLabel: '' };
}

function getStatusBadgeTheme(status: AdminOrderStatus): {
  bg: string;
  color: string;
  border: string;
} {
  switch (status) {
    case 'disetujui':
      return { bg: '#F0FDF4', color: '#16A34A', border: '1px solid #BBF7D0' };
    case 'ditolak':
      return { bg: '#FFF1F2', color: '#E11D48', border: '1px solid #FECDD3' };
    case 'menunggu':
    default:
      return { bg: '#FFF5EF', color: '#F37338', border: '1px solid #FDDCC8' };
  }
}

export default function OrderStatusView({
  orders,
  isLoading,
  onOrderSaved,
  onShowToast,
  layoutIdPrefix = 'admin',
}: OrderStatusViewProps) {
  const [orderStatusFilter, setOrderStatusFilter] = useState<'Semua' | AdminOrderStatus>('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedOrder, setSelectedOrder] = useState<AdminOrder | null>(null);

  const sortedOrders = useMemo(() => sortOrdersNewestFirst(orders), [orders]);

  const orderCounts = useMemo(() => {
    const counts: Record<'Semua' | AdminOrderStatus, number> = {
      Semua: sortedOrders.length,
      menunggu: 0,
      disetujui: 0,
      ditolak: 0,
    };
    sortedOrders.forEach((o) => {
      const s = normalizeOrderStatus(o.status);
      counts[s] += 1;
    });
    return counts;
  }, [sortedOrders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sortedOrders.filter((o) => {
      const matchStatus =
        orderStatusFilter === 'Semua' || normalizeOrderStatus(o.status) === orderStatusFilter;
      if (!matchStatus) return false;
      if (!q) return true;
      const idMatch = o.consultationId.toLowerCase().includes(q);
      const nameMatch = (o.customerName || '').toLowerCase().includes(q);
      return idMatch || nameMatch;
    });
  }, [sortedOrders, orderStatusFilter, searchQuery]);

  const totalFiltered = filteredOrders.length;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / ORDERS_PER_PAGE));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = (safePage - 1) * ORDERS_PER_PAGE;
  const paginatedOrders = filteredOrders.slice(startIndex, startIndex + ORDERS_PER_PAGE);
  const paginationItems = getOrderPageNumbers(safePage, totalPages);

  const handleStatusFilterChange = (nextStatus: 'Semua' | AdminOrderStatus) => {
    setOrderStatusFilter(nextStatus);
    setCurrentPage(1);
  };

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    setCurrentPage(1);
  };

  return (
    <>
      {isLoading ? (
        <OrderStatusSkeleton />
      ) : (
        <DashboardReveal>
          <div
            className="dashboard-card bg-white border border-[#ECE6E0] rounded-2xl"
            style={{
              backgroundColor: '#FFFFFF',
              border: '1px solid #ECE6E0',
              borderRadius: 16,
              padding: '22px 22px',
            }}
          >
        {/* Judul & Subjudul Kartu */}
        <div style={{ marginBottom: 16 }}>
          <h3 style={{ fontSize: 15, fontWeight: 600, letterSpacing: '-0.02em', color: '#141413', margin: 0 }}>
            Daftar Pengajuan Konsultasi &amp; Orderan Masuk
          </h3>
          <p style={{ fontSize: 12.5, color: '#71717A', margin: '4px 0 0', lineHeight: 1.5 }}>
            Data terhubung langsung dari halaman profil customer. Tinjau referensi desain dan perbarui status pesanan dari tabel di bawah.
          </p>
        </div>

        {/* Baris Filter Status (Kiri) & Pencarian Cepat (Kanan) */}
        <div
          className="admin-filter-header flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3"
          style={{
            marginBottom: 18,
          }}
        >
          {/* Dropdown Filter Status (Khusus Mobile & Tablet < 1024px) */}
          <div
            className="block lg:hidden admin-status-dropdown-mobile relative w-full"
            style={{ position: 'relative', width: '100%' }}
          >
            <select
              aria-label="Filter Status Orderan"
              value={orderStatusFilter}
              onChange={(e) => handleStatusFilterChange(e.target.value as 'Semua' | AdminOrderStatus)}
              className="dashboard-select-mobile w-full appearance-none bg-[#FAF9F7] border border-[#EAE6E1] rounded-xl px-3.5 py-2.5 pr-9 text-[13px] font-medium text-[#141413]"
              style={{
                width: '100%',
                appearance: 'none',
                WebkitAppearance: 'none',
                backgroundColor: '#FAF9F7',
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
              {ADMIN_STATUS_TABS.map((tab) => (
                <option key={`mobile-admin-opt-${tab.key}`} value={tab.key}>
                  {tab.label} ({orderCounts[tab.key]})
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
                color: '#6B6B6B',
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

          {/* Filter Status Tabs (Khusus Desktop >= 1024px) */}
          <div
            className="hidden lg:inline-flex admin-status-tabs scrollbar-hidden overflow-x-auto max-w-full min-w-0"
            style={{
              background: '#F8F5F2',
              border: '1px solid #ECE6E0',
              borderRadius: 10,
              padding: 3,
              gap: 2,
              minWidth: 0,
            }}
          >
            {ADMIN_STATUS_TABS.map((tab) => {
              const isActive = orderStatusFilter === tab.key;
              const count = orderCounts[tab.key];
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => handleStatusFilterChange(tab.key)}
                  style={{
                    position: 'relative',
                    border: 'none',
                    background: 'transparent',
                    color: isActive ? '#F37338' : '#6B6B6B',
                    fontWeight: isActive ? 600 : 500,
                    padding: '6px 10px',
                    borderRadius: 7,
                    fontSize: 12,
                    cursor: 'pointer',
                    transition: 'color 0.15s ease',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    fontFamily: 'inherit',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {isActive && (
                    <motion.div
                      layoutId={`${layoutIdPrefix}-status-tab`}
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      style={{
                        position: 'absolute',
                        inset: 0,
                        borderRadius: 7,
                        backgroundColor: '#FFFFFF',
                        boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
                        zIndex: 0,
                      }}
                    />
                  )}
                  <span style={{ position: 'relative', zIndex: 1 }}>{tab.label}</span>
                  <span
                    style={{
                      position: 'relative',
                      zIndex: 1,
                      fontSize: 10,
                      fontWeight: 700,
                      padding: '1px 5.5px',
                      borderRadius: 999,
                      backgroundColor: isActive ? '#F37338' : '#ECE6E0',
                      color: isActive ? '#FFFFFF' : '#6B6B6B',
                    }}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Input Pencarian Cepat */}
          <div
            className="admin-search-wrap w-full lg:w-64 relative shrink-0"
            style={{ position: 'relative' }}
          >
            <span
              style={{
                position: 'absolute',
                left: 12,
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#71717A',
                pointerEvents: 'none',
                display: 'inline-flex',
                alignItems: 'center',
              }}
              aria-hidden="true"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
            </span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Cari ID Konsultasi atau nama customer..."
              aria-label="Cari ID Konsultasi atau nama customer"
              className="w-full"
              style={{
                width: '100%',
                padding: '8px 30px 8px 34px',
                fontSize: 12.5,
                borderRadius: 10,
                border: '1px solid #E5DFD7',
                backgroundColor: '#FAF8F5',
                color: '#141413',
                outline: 'none',
                fontFamily: 'inherit',
                transition: 'border-color 0.18s ease, background-color 0.18s ease',
              }}
              onFocus={(e) => {
                e.currentTarget.style.borderColor = '#F37338';
                e.currentTarget.style.backgroundColor = '#FFFFFF';
              }}
              onBlur={(e) => {
                e.currentTarget.style.borderColor = '#E5DFD7';
                e.currentTarget.style.backgroundColor = '#FAF8F5';
              }}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => handleSearchChange('')}
                aria-label="Bersihkan pencarian"
                style={{
                  position: 'absolute',
                  right: 9,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'transparent',
                  border: 'none',
                  padding: 2,
                  cursor: 'pointer',
                  color: '#71717A',
                  fontSize: 12,
                  lineHeight: 1,
                }}
              >
                ✕
              </button>
            )}
          </div>
        </div>

        {/* Card View Orderan (Khusus Mobile & Tablet < 1024px) */}
        <div className="block lg:hidden admin-orders-cards-mobile space-y-3">
          {filteredOrders.length === 0 ? (
            <div style={{ padding: '40px 14px', textAlign: 'center', border: '1px solid #EAE6E1', borderRadius: 16, backgroundColor: '#FAF9F7' }}>
              <div
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: '50%',
                  backgroundColor: 'rgba(243, 115, 56, 0.1)',
                  color: '#F37338',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 10px',
                }}
              >
                <IconInboxEmpty size={24} />
              </div>
              <h4 style={{ fontSize: 14, fontWeight: 600, color: '#141413', margin: '0 0 4px' }}>
                {searchQuery.trim()
                  ? 'Pengajuan Tidak Ditemukan'
                  : orderStatusFilter === 'Semua'
                  ? 'Belum Ada Pengajuan Orderan'
                  : `Tidak Ada Orderan Berstatus ${ADMIN_STATUS_LABEL[orderStatusFilter]}`}
              </h4>
              <p style={{ fontSize: 12, color: '#71717A', maxWidth: 300, margin: '0 auto', lineHeight: 1.5 }}>
                {searchQuery.trim()
                  ? `Tidak ada ID konsultasi atau nama customer yang cocok dengan "${searchQuery.trim()}".`
                  : 'Pengajuan konsultasi dari customer akan otomatis tampil di sini.'}
              </p>
            </div>
          ) : (
            paginatedOrders.map((ord) => {
              const currentStatusNorm = normalizeOrderStatus(ord.status);
              const badgeTheme = getStatusBadgeTheme(currentStatusNorm);
              return (
                <div
                  key={`mobile-card-${ord.consultationId}`}
                  style={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #EAE6E1',
                    borderRadius: 16,
                    padding: 14,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                    minWidth: 0,
                  }}
                >
                  {/* Baris Atas Kartu: ID + Copy & Badge Status */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      paddingBottom: 10,
                      borderBottom: '1px solid #F3F0EE',
                    }}
                  >
                    <div className="whitespace-nowrap font-semibold" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, minWidth: 0, whiteSpace: 'nowrap' }}>
                      <span
                        className="text-[12px] font-mono font-semibold whitespace-nowrap"
                        style={{
                          fontSize: 12,
                          fontFamily: 'monospace',
                          fontWeight: 600,
                          color: '#141413',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {ord.consultationId}
                      </span>
                      <CopyPill text={ord.consultationId} />
                    </div>
                    <span
                      style={{
                        fontSize: 10.5,
                        fontWeight: 700,
                        padding: '3px 8px',
                        borderRadius: 6,
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                        whiteSpace: 'nowrap',
                        flexShrink: 0,
                        background: badgeTheme.bg,
                        color: badgeTheme.color,
                        border: badgeTheme.border,
                      }}
                    >
                      {ADMIN_STATUS_LABEL[currentStatusNorm]}
                    </span>
                  </div>

                  {/* Isi Kartu: Nama Customer, Tanggal, Ukuran & Catatan */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
                    <p style={{ fontSize: 14, fontWeight: 700, color: '#141413', margin: 0 }}>
                      {ord.customerName || 'Customer'}
                    </p>
                    <p className="text-[12px] text-[#71717A]" style={{ fontSize: 12, color: '#71717A', margin: 0 }}>
                      {ord.submittedAt}
                    </p>
                    <p
                      className="line-clamp-2"
                      style={{
                        fontSize: 12,
                        color: '#57534E',
                        margin: '4px 0 0',
                        lineHeight: 1.45,
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                      }}
                    >
                      <strong style={{ color: '#141413', fontWeight: 600 }}>
                        {ord.nailSizeSummary || 'Standar M'}
                      </strong>
                      {ord.notes ? ` · “${ord.notes}”` : ''}
                    </p>
                  </div>

                  {/* Footer Kartu: Tombol Aksi Penuh */}
                  <button
                    type="button"
                    onClick={() => setSelectedOrder(ord)}
                    className="w-full py-2.5 rounded-xl bg-[#141413] text-white text-[13px] font-medium"
                    style={{
                      width: '100%',
                      padding: '10px 14px',
                      borderRadius: 12,
                      backgroundColor: '#141413',
                      color: '#FFFFFF',
                      border: 'none',
                      fontSize: 13,
                      fontWeight: 500,
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                      marginTop: 2,
                    }}
                  >
                    Lihat Referensi &amp; Kelola
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Table Orderan (Khusus Desktop >= 1024px — Muat 100% Tanpa Horizontal Overflow) */}
        <div
          className="hidden lg:block admin-orders-table-desktop w-full overflow-x-auto rounded-2xl border border-[#EAE6E1]"
          style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch', width: '100%', borderRadius: 16, border: '1px solid #EAE6E1' }}
        >
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: 12.5 }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #ECE6E0', color: '#71717A', fontSize: 10.5, textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                <th className="pl-4 pr-3 py-3.5" style={{ padding: '12px 12px 12px 16px', fontWeight: 600, whiteSpace: 'nowrap' }}>ID Konsultasi</th>
                <th className="px-3 py-3.5" style={{ padding: '12px 12px', fontWeight: 600, whiteSpace: 'nowrap' }}>Tanggal Masuk</th>
                <th className="px-3 py-3.5 max-w-[170px]" style={{ padding: '12px 12px', fontWeight: 600, whiteSpace: 'nowrap', maxWidth: 170 }}>Customer</th>
                <th className="px-3 py-3.5 max-w-[130px]" style={{ padding: '12px 12px', fontWeight: 600, whiteSpace: 'nowrap', maxWidth: 130 }}>Ukuran Kuku</th>
                <th className="px-3 py-3.5" style={{ padding: '12px 12px', fontWeight: 600, whiteSpace: 'nowrap' }}>Referensi</th>
                <th className="px-3 py-3.5" style={{ padding: '12px 12px', fontWeight: 600, whiteSpace: 'nowrap' }}>Status</th>
                <th className="pl-3 pr-4 py-3.5 text-right whitespace-nowrap" style={{ padding: '12px 16px 12px 12px', fontWeight: 600, textAlign: 'right', whiteSpace: 'nowrap' }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              <AnimatePresence initial={false} mode="popLayout">
                {filteredOrders.length === 0 ? (
                  <motion.tr
                    key="orders-empty-state"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.18 }}
                  >
                    <td colSpan={7} style={{ padding: '56px 14px', textAlign: 'center' }}>
                      <div
                        style={{
                          width: 52,
                          height: 52,
                          borderRadius: '50%',
                          backgroundColor: 'rgba(243, 115, 56, 0.1)',
                          color: '#F37338',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          margin: '0 auto 12px',
                        }}
                      >
                        <IconInboxEmpty size={26} />
                      </div>
                      <h4 style={{ fontSize: 14, fontWeight: 600, color: '#141413', margin: '0 0 4px' }}>
                        {searchQuery.trim()
                          ? 'Pengajuan Tidak Ditemukan'
                          : orderStatusFilter === 'Semua'
                          ? 'Belum Ada Pengajuan Orderan'
                          : `Tidak Ada Orderan Berstatus ${ADMIN_STATUS_LABEL[orderStatusFilter]}`}
                      </h4>
                      <p style={{ fontSize: 12, color: '#71717A', maxWidth: 380, margin: '0 auto', lineHeight: 1.5 }}>
                        {searchQuery.trim()
                          ? `Tidak ada ID konsultasi atau nama customer yang cocok dengan "${searchQuery.trim()}".`
                          : 'Pengajuan konsultasi dari customer akan otomatis tercatat di sini sesuai dengan filter status yang dipilih.'}
                      </p>
                    </td>
                  </motion.tr>
                ) : (
                  paginatedOrders.map((ord) => {
                    const currentStatusNorm = normalizeOrderStatus(ord.status);
                    const badgeTheme = getStatusBadgeTheme(currentStatusNorm);
                    const { dateLabel, timeLabel } = splitSubmittedDateTime(ord.submittedAt);
                    const sizeText = ord.nailSizeSummary || 'Standar M';
                    return (
                      <motion.tr
                        layout
                        key={ord.consultationId}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: -12 }}
                        transition={{ duration: 0.2, ease: 'easeOut' }}
                        style={{
                          borderBottom: '1px solid #ECE6E0',
                          transition: 'background-color 0.15s ease',
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.backgroundColor = '#FAF7F5';
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.backgroundColor = 'transparent';
                        }}
                      >
                        <td
                          className="pl-4 pr-3 py-3.5 text-xs font-semibold whitespace-nowrap"
                          style={{
                            padding: '14px 12px 14px 16px',
                            fontSize: 12,
                            fontWeight: 600,
                            fontVariantNumeric: 'tabular-nums',
                            letterSpacing: '-0.01em',
                            color: '#141413',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          <div className="inline-flex items-center gap-1 whitespace-nowrap" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap' }}>
                            <span>{ord.consultationId}</span>
                            <CopyPill text={ord.consultationId} />
                          </div>
                        </td>
                        <td
                          className="px-3 py-3.5 text-xs whitespace-nowrap"
                          style={{ padding: '14px 12px', whiteSpace: 'nowrap' }}
                        >
                          <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.3 }}>
                            <span className="text-xs whitespace-nowrap" style={{ fontSize: 12, color: '#52525B', fontWeight: 500, whiteSpace: 'nowrap' }}>
                              {dateLabel}
                            </span>
                            {timeLabel && (
                              <span className="text-[11px] text-neutral-400 whitespace-nowrap" style={{ fontSize: 11, color: '#A1A1AA', marginTop: 1, whiteSpace: 'nowrap' }}>
                                {timeLabel}
                              </span>
                            )}
                          </div>
                        </td>
                        <td
                          className="px-3 py-3.5 max-w-[170px]"
                          style={{ padding: '14px 12px', maxWidth: 170 }}
                        >
                          <div style={{ maxWidth: 146, minWidth: 0 }}>
                            <p
                              className="truncate"
                              title={ord.customerName || 'Customer'}
                              style={{
                                fontWeight: 600,
                                color: '#141413',
                                margin: 0,
                                fontSize: 12.5,
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {ord.customerName || 'Customer'}
                            </p>
                            {ord.notes && (
                              <p
                                className="truncate"
                                title={ord.notes}
                                style={{
                                  fontSize: 11,
                                  color: '#71717A',
                                  margin: '2px 0 0',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                Catatan: &ldquo;{ord.notes}&rdquo;
                              </p>
                            )}
                          </div>
                        </td>
                        <td
                          className="px-3 py-3.5 max-w-[130px]"
                          style={{ padding: '14px 12px', maxWidth: 130 }}
                        >
                          <span
                            className="block truncate text-xs"
                            title={sizeText}
                            style={{
                              display: 'block',
                              maxWidth: 106,
                              color: '#141413',
                              fontSize: 12,
                              fontWeight: 500,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {sizeText}
                          </span>
                        </td>
                        <td className="px-3 py-3.5 whitespace-nowrap" style={{ padding: '14px 12px', whiteSpace: 'nowrap' }}>
                          <button
                            type="button"
                            onClick={() => setSelectedOrder(ord)}
                            className="text-xs font-medium text-neutral-700 hover:text-[#F37338] bg-[#FAF8F5] border border-[#E5DFD7] px-2.5 py-1 rounded-full whitespace-nowrap inline-flex items-center gap-1.5 transition-colors"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 5,
                              padding: '4px 10px',
                              borderRadius: 9999,
                              backgroundColor: '#FAF8F5',
                              border: '1px solid #E5DFD7',
                              color: '#404040',
                              fontSize: 12,
                              fontWeight: 500,
                              cursor: 'pointer',
                              fontFamily: 'inherit',
                              whiteSpace: 'nowrap',
                              transition: 'color 0.16s ease, border-color 0.16s ease, background-color 0.16s ease',
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.color = '#F37338';
                              e.currentTarget.style.borderColor = '#F37338';
                              e.currentTarget.style.backgroundColor = '#FFF5EF';
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.color = '#404040';
                              e.currentTarget.style.borderColor = '#E5DFD7';
                              e.currentTarget.style.backgroundColor = '#FAF8F5';
                            }}
                          >
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
                              <circle cx="12" cy="12" r="3" />
                            </svg>
                            <span>Referensi</span>
                          </button>
                        </td>
                        <td className="px-3 py-3.5 whitespace-nowrap" style={{ padding: '14px 12px', whiteSpace: 'nowrap' }}>
                          <span
                            style={{
                              display: 'inline-block',
                              fontSize: 10,
                              fontWeight: 700,
                              padding: '3px 7.5px',
                              borderRadius: 6,
                              textTransform: 'uppercase',
                              letterSpacing: '0.03em',
                              whiteSpace: 'nowrap',
                              background: badgeTheme.bg,
                              color: badgeTheme.color,
                              border: badgeTheme.border,
                            }}
                          >
                            {ADMIN_STATUS_LABEL[currentStatusNorm]}
                          </span>
                        </td>
                        <td
                          className="pl-3 pr-4 py-3.5 text-right whitespace-nowrap"
                          style={{ padding: '14px 16px 14px 12px', textAlign: 'right', whiteSpace: 'nowrap' }}
                        >
                          <button
                            type="button"
                            className="btn-primary px-3 py-1.5 text-xs whitespace-nowrap rounded-full"
                            onClick={() => setSelectedOrder(ord)}
                            style={{
                              padding: '6px 12px',
                              fontSize: 12,
                              fontWeight: 600,
                              fontFamily: 'inherit',
                              whiteSpace: 'nowrap',
                              borderRadius: 9999,
                            }}
                          >
                            <span>Kelola Status</span>
                          </button>
                        </td>
                      </motion.tr>
                    );
                  })
                )}
              </AnimatePresence>
            </tbody>
          </table>
        </div>

        {/* Info Jumlah & Pagination (10 Baris per Halaman) */}
        {!isLoading && totalFiltered > 0 && (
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
            <p style={{ fontSize: 12.5, color: '#71717A', margin: 0, fontWeight: 500 }}>
              Menampilkan{' '}
              <strong style={{ color: '#141413', fontWeight: 600 }}>
                {startIndex + 1}–{Math.min(startIndex + ORDERS_PER_PAGE, totalFiltered)}
              </strong>{' '}
              dari <strong style={{ color: '#141413', fontWeight: 600 }}>{totalFiltered}</strong> pengajuan
            </p>

            {totalPages > 1 && (
              <nav
                aria-label="Navigasi halaman orderan"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 6,
                }}
              >
                <button
                  type="button"
                  className="catalog-page-btn"
                  style={{ width: 36, height: 36, fontSize: 12.5 }}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={safePage <= 1}
                  aria-label="Sebelumnya"
                  title="Sebelumnya"
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ position: 'relative', zIndex: 2 }}>
                    <path d="M19 12H5M12 19l-7-7 7-7" />
                  </svg>
                </button>

                {paginationItems.map((entry, idx) =>
                  entry === 'ellipsis' ? (
                    <span
                      key={`admin-page-ellipsis-${idx}`}
                      aria-hidden="true"
                      style={{
                        minWidth: 20,
                        height: 36,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 12.5,
                        color: '#71717A',
                      }}
                    >
                      ...
                    </span>
                  ) : (
                    <button
                      key={`admin-page-${entry}`}
                      type="button"
                      className={entry === safePage ? 'catalog-page-btn is-active' : 'catalog-page-btn'}
                      style={{ width: 36, height: 36, fontSize: 12.5 }}
                      onClick={() => setCurrentPage(entry)}
                      aria-current={entry === safePage ? 'page' : undefined}
                    >
                      <span style={{ position: 'relative', zIndex: 2 }}>{entry}</span>
                    </button>
                  )
                )}

                <button
                  type="button"
                  className="catalog-page-btn"
                  style={{ width: 36, height: 36, fontSize: 12.5 }}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage >= totalPages}
                  aria-label="Berikutnya"
                  title="Berikutnya"
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ position: 'relative', zIndex: 2 }}>
                    <path d="M5 12h14M12 5l7 7-7 7" />
                  </svg>
                </button>
              </nav>
            )}
          </div>
        )}
          </div>
        </DashboardReveal>
      )}

      {/* ── MODAL POP-UP LIHAT REFERENSI & STATUS ORDERAN ── */}
      <AnimatePresence>
        {selectedOrder && (
          <ReferenceDetailModal
            key={selectedOrder.consultationId}
            order={selectedOrder}
            onClose={() => setSelectedOrder(null)}
            onSaveStatus={async (newStatus, feedback, estimasiHarga, shopeeUrl) => {
              const targetOrder = selectedOrder;
              await patchConsultationWithAuth(targetOrder, newStatus, feedback, estimasiHarga, shopeeUrl);
              const updatedOrder: AdminOrder = {
                ...targetOrder,
                status: newStatus,
                adminFeedback: feedback !== undefined ? feedback : targetOrder.adminFeedback,
                estimasiHarga: estimasiHarga || targetOrder.estimasiHarga || 'Rp 145.000',
                shopeeUrl: shopeeUrl !== undefined ? shopeeUrl : targetOrder.shopeeUrl,
                reviewedAt: new Date().toLocaleDateString('id-ID', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                }),
              };
              setSelectedOrder(null);
              await onOrderSaved(updatedOrder);
              onShowToast(`Status orderan ${targetOrder.consultationId} berhasil diperbarui menjadi ${ADMIN_STATUS_LABEL[newStatus]}.`);
            }}
          />
        )}
      </AnimatePresence>
    </>
  );
}

// ── DETAIL & STATUS MODAL COMPONENT ──

function ReferenceDetailModal({
  order,
  onClose,
  onSaveStatus,
}: {
  order: AdminOrder;
  onClose: () => void;
  onSaveStatus: (status: AdminOrderStatus, feedback?: string, estimasiHarga?: string, shopeeUrl?: string) => Promise<void> | void;
}) {
  const [selectedStatus, setSelectedStatus] = useState<AdminOrderStatus>(() => normalizeOrderStatus(order.status));
  const [feedback, setFeedback] = useState(order.adminFeedback || '');
  const [shopeeUrl, setShopeeUrl] = useState(order.shopeeUrl || '');
  const [feedbackError, setFeedbackError] = useState('');
  const [zoomPhoto, setZoomPhoto] = useState<{ url: string; label: string } | null>(null);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const handleApplyFeedbackTemplate = (text: string) => {
    setFeedback(text);
    setFeedbackError('');
  };

  const handleRequestSave = () => {
    if (selectedStatus === 'ditolak' && !feedback.trim()) {
      setFeedbackError('Feedback / alasan penolakan wajib diisi untuk menginformasikan kepada customer.');
      return;
    }
    setFeedbackError('');
    setIsConfirmOpen(true);
  };

  const handleConfirmedSave = async () => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      await onSaveStatus(
        selectedStatus,
        feedback.trim() || undefined,
        order.estimasiHarga,
        shopeeUrl.trim() || undefined
      );
      setIsConfirmOpen(false);
    } finally {
      setIsSaving(false);
    }
  };

  const statusConfirmMeta =
    selectedStatus === 'ditolak'
      ? {
          title: 'Tolak Orderan Ini?',
          description: `Orderan ${order.consultationId} (${order.customerName || 'Customer'}) akan ditandai Ditolak dan feedback penolakan akan dikirimkan ke halaman profil customer.`,
          confirmText: 'Ya, Tolak Orderan',
          variant: 'danger' as const,
        }
      : selectedStatus === 'disetujui'
      ? {
          title: 'Setujui Orderan Ini?',
          description: `Orderan ${order.consultationId} (${order.customerName || 'Customer'}) akan ditandai Disetujui agar customer dapat melanjutkan checkout.`,
          confirmText: 'Ya, Setujui',
          variant: 'primary' as const,
        }
      : {
          title: `Ubah Status ke ${ADMIN_STATUS_LABEL[selectedStatus]}?`,
          description: `Status orderan ${order.consultationId} (${order.customerName || 'Customer'}) akan diperbarui menjadi ${ADMIN_STATUS_LABEL[selectedStatus]} di halaman profil customer.`,
          confirmText: `Ya, Simpan Status`,
          variant: 'primary' as const,
        };

  const nailPhotoSlots: Array<{ key: string; label: string; url?: string }> = [
    {
      key: 'fourFingers',
      label: '4 Jari (Telunjuk – Kelingking)',
      url: order.nailPhotos?.fourFingersUrl,
    },
    {
      key: 'thumb',
      label: 'Ibu Jari (Jempol)',
      url: order.nailPhotos?.thumbUrl,
    },
  ];

  return (
    <motion.div
      onClick={() => {
        if (!isSaving && !isConfirmOpen) onClose();
      }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10001,
        backgroundColor: 'rgba(20, 20, 19, 0.45)',
        backdropFilter: 'blur(6px)',
        WebkitBackdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <motion.div
        onClick={(e) => e.stopPropagation()}
        className="dinail-modal-card max-w-[94vw] max-h-[90vh] overflow-y-auto"
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 6 }}
        transition={{ duration: 0.22, ease: 'easeOut' }}
        style={{
          backgroundColor: '#FFFFFF',
          borderRadius: 20,
          padding: '28px 32px',
          maxWidth: 'min(760px, 94vw)',
          width: '100%',
          maxHeight: '90vh',
          overflowY: 'auto',
          boxShadow: '0 24px 48px rgba(0, 0, 0, 0.16)',
          position: 'relative',
          boxSizing: 'border-box',
        }}
      >
        {/* Header Modal */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            paddingBottom: 16,
            borderBottom: '1px solid #ECE6E0',
            marginBottom: 20,
          }}
        >
          <div>
            <span style={{ fontSize: 11, fontWeight: 700, color: '#71717A', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Detail Pengajuan Desain &amp; Kelola Orderan
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 4 }}>
              <h2 style={{ fontSize: 17, fontWeight: 700, color: '#141413', fontFamily: 'monospace', margin: 0 }}>
                {order.consultationId}
              </h2>
              <CopyPill text={order.consultationId} />
            </div>
            <p style={{ fontSize: 12, color: '#71717A', margin: '4px 0 0' }}>
              Customer: <strong style={{ color: '#141413' }}>{order.customerName || 'Customer'}</strong> · Masuk pada: {order.submittedAt}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            style={{
              background: '#F8F5F2',
              border: '1px solid #ECE6E0',
              borderRadius: '50%',
              width: 32,
              height: 32,
              cursor: 'pointer',
              fontSize: 16,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#141413',
            }}
          >
            ✕
          </button>
        </div>

        {/* Content Body: Grid 2 Kolom */}
        <div
          className="profil-two-col-grid"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
            gap: 24,
            marginBottom: 24,
          }}
        >
          {/* Kolom Kiri: Foto Referensi & Link */}
          <div>
            <h4 style={{ fontSize: 13, fontWeight: 700, color: '#141413', marginBottom: 10 }}>
              Foto Referensi Desain
            </h4>
            <div style={{ marginBottom: 14 }}>
              <ReferenceDesignPreview
                key={order.consultationId}
                photoUrl={order.photoUrl}
                referenceLink={order.referenceLink}
                designName={order.designName}
                variant="detail"
                showAutoPreviewCaption={true}
                onZoom={(url, label) => setZoomPhoto({ url, label })}
              />
            </div>

            {/* Link Referensi Desain */}
            <div>
              <span style={{ fontSize: 11, fontWeight: 600, color: '#71717A', display: 'block', marginBottom: 4 }}>
                Tautan / Link Referensi:
              </span>
              {order.referenceLink ? (
                <div
                  style={{
                    padding: '8px 12px',
                    backgroundColor: '#F8F5F2',
                    border: '1px solid #ECE6E0',
                    borderRadius: 8,
                    fontSize: 12,
                    wordBreak: 'break-all',
                    overflowWrap: 'anywhere',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                  }}
                >
                  <a
                    href={order.referenceLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      color: '#141413',
                      fontWeight: 500,
                      textDecoration: 'underline',
                      textUnderlineOffset: 2,
                      flex: 1,
                      minWidth: 0,
                      wordBreak: 'break-all',
                      overflowWrap: 'anywhere',
                    }}
                  >
                    {order.referenceLink}
                  </a>
                  <CopyPill text={order.referenceLink} />
                </div>
              ) : (
                <span style={{ fontSize: 12, color: '#71717A' }}>
                  Customer tidak menyertakan link eksternal
                </span>
              )}
            </div>
          </div>

          {/* Kolom Kanan: Rincian Ukuran Kuku & Catatan */}
          <div>
            <h4 style={{ fontSize: 13, fontWeight: 700, color: '#141413', marginBottom: 10 }}>
              Informasi Kuku &amp; Kustomisasi
            </h4>

            {/* Ukuran Kuku */}
            <div
              style={{
                padding: '12px 14px',
                backgroundColor: '#F8F5F2',
                borderRadius: 10,
                border: '1px solid #ECE6E0',
                marginBottom: 14,
              }}
            >
              <span style={{ fontSize: 11, fontWeight: 600, color: '#71717A', textTransform: 'uppercase' }}>
                Ukuran Kuku Customer:
              </span>
              <p style={{ fontSize: 13, fontWeight: 700, color: '#141413', margin: '4px 0 0' }}>
                {order.nailSizeSummary || 'Standar M'}
              </p>
            </div>

            {/* Catatan Tambahan */}
            <div
              style={{
                padding: '12px 14px',
                backgroundColor: '#F8F5F2',
                borderRadius: 10,
                border: '1px solid #ECE6E0',
                marginBottom: 14,
              }}
            >
              <span style={{ fontSize: 11, fontWeight: 600, color: '#71717A', textTransform: 'uppercase' }}>
                Catatan Kustomisasi Customer:
              </span>
              <p style={{ fontSize: 13, color: '#141413', margin: '4px 0 0', lineHeight: 1.5 }}>
                {order.notes ? `“${order.notes}”` : '(Tidak ada catatan khusus)'}
              </p>
            </div>
          </div>
        </div>

        {/* ── VERIFIKASI UKURAN KUKU (HASIL AI) — 2 FOTO BERDAMPINGAN ── */}
        <div
          style={{
            padding: '16px 18px',
            backgroundColor: '#FAF7F5',
            border: '1px solid #ECE6E0',
            borderRadius: 14,
            marginBottom: 22,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              flexWrap: 'wrap',
              marginBottom: 8,
            }}
          >
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <h4 style={{ fontSize: 13.5, fontWeight: 700, color: '#141413', margin: 0 }}>
                Verifikasi Ukuran Kuku
              </h4>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  padding: '4px 10px',
                  borderRadius: 999,
                  backgroundColor:
                    order.nailPhotos?.fourFingersUrl || order.nailPhotos?.thumbUrl
                      ? '#F3F0EE'
                      : '#FFFFFF',
                  border: '1px solid #E2DFDA',
                  color: '#141413',
                  fontSize: 11,
                  fontWeight: 600,
                  whiteSpace: 'nowrap',
                }}
              >
                {order.nailPhotos?.fourFingersUrl || order.nailPhotos?.thumbUrl
                  ? 'Dengan Foto Referensi Koin'
                  : 'Input Manual (mm)'}
              </span>

              {typeof order.aiConfidenceScore === 'number' && (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '4px 10px',
                    borderRadius: 999,
                    backgroundColor: '#FFF5F0',
                    border: '1px solid rgba(243, 115, 56, 0.3)',
                    color: '#CF4500',
                    fontSize: 11,
                    fontWeight: 700,
                    whiteSpace: 'nowrap',
                  }}
                >
                  Akurasi AI {order.aiConfidenceScore}%
                </span>
              )}
            </div>
          </div>

          <div
            style={{
              backgroundColor: '#FFFFFF',
              border: '1px solid #ECE6E0',
              borderRadius: 10,
              padding: '10px 12px',
              marginBottom: 12,
            }}
          >
            <p style={{ fontSize: 12.5, color: '#57534E', margin: 0, lineHeight: 1.5 }}>
              Ringkasan ukuran aktif:{' '}
              <strong style={{ color: '#141413' }}>{order.nailSizeSummary || 'Size M'}</strong>
            </p>
            {order.nailMeasurements?.leftHand && (
              <p style={{ fontSize: 12, color: '#141413', margin: '4px 0 0', lineHeight: 1.5 }}>
                {formatNailFingerDetail(
                  order.nailMeasurements.leftHand,
                  order.nailMeasurements.rightHand,
                  !order.nailMeasurements.rightHand ||
                    JSON.stringify(order.nailMeasurements.leftHand) ===
                      JSON.stringify(order.nailMeasurements.rightHand)
                )}
              </p>
            )}
          </div>

          {order.nailPhotos?.fourFingersUrl || order.nailPhotos?.thumbUrl ? (
            <div className="admin-nail-photos-grid grid grid-cols-1 sm:grid-cols-2 gap-3">
              {nailPhotoSlots.map((slot) => (
                <div
                  key={slot.key}
                  style={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #ECE6E0',
                    borderRadius: 12,
                    padding: 10,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                    minWidth: 0,
                  }}
                >
                  <span style={{ fontSize: 11.5, fontWeight: 600, color: '#141413', lineHeight: 1.3 }}>
                    {slot.label}
                  </span>

                  {slot.url ? (
                    <button
                      type="button"
                      onClick={() => setZoomPhoto({ url: slot.url!, label: slot.label })}
                      aria-label={`Perbesar foto ${slot.label}`}
                      style={{
                        position: 'relative',
                        width: '100%',
                        aspectRatio: '4 / 3',
                        borderRadius: 10,
                        overflow: 'hidden',
                        border: '1px solid #ECE6E0',
                        padding: 0,
                        backgroundColor: '#F3F0EE',
                        cursor: 'zoom-in',
                        display: 'block',
                      }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={slot.url}
                        alt={slot.label}
                        style={{
                          width: '100%',
                          height: '100%',
                          objectFit: 'cover',
                          display: 'block',
                        }}
                      />
                      <span
                        style={{
                          position: 'absolute',
                          bottom: 6,
                          right: 6,
                          backgroundColor: 'rgba(20, 20, 19, 0.78)',
                          backdropFilter: 'blur(4px)',
                          color: '#FFFFFF',
                          fontSize: 10,
                          fontWeight: 600,
                          padding: '3px 8px',
                          borderRadius: 999,
                          lineHeight: 1.2,
                        }}
                      >
                        Perbesar
                      </span>
                    </button>
                  ) : (
                    <div
                      style={{
                        width: '100%',
                        aspectRatio: '4 / 3',
                        borderRadius: 10,
                        border: '1px dashed #DDD6CE',
                        backgroundColor: '#FAF7F5',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 6,
                        padding: 10,
                        textAlign: 'center',
                        color: '#71717A',
                      }}
                    >
                      <span style={{ fontSize: 11, lineHeight: 1.35 }}>
                        Foto tidak dilampirkan
                      </span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div
              style={{
                padding: '12px 14px',
                borderRadius: 10,
                border: '1px solid #EAE6E1',
                backgroundColor: '#FFFFFF',
                fontSize: 12.5,
                color: '#696969',
                lineHeight: 1.5,
              }}
            >
              Pelanggan menginput ukuran milimeter secara manual tanpa melampirkan foto koin.
            </div>
          )}
        </div>

        {/* ── BAGIAN UBAH STATUS & FEEDBACK ADMIN ── */}
        <div style={{ paddingTop: 18, borderTop: '1px solid #ECE6E0' }}>
          <h4 style={{ fontSize: 13, fontWeight: 700, color: '#141413', marginBottom: 12 }}>
            Pilih Status Orderan
          </h4>

          {/* Status Buttons Segment (Selaras 3 Tahap dengan Profil Customer) */}
          <div className="admin-status-picker-grid grid grid-cols-1 sm:grid-cols-3 gap-2" style={{ marginBottom: 16 }}>
            {(['menunggu', 'disetujui', 'ditolak'] as const).map((st) => {
              const isSelected = selectedStatus === st;
              const theme = getStatusBadgeTheme(st);
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => {
                    setSelectedStatus(st);
                    if (st !== 'ditolak') setFeedbackError('');
                  }}
                  style={{
                    padding: '9px 10px',
                    borderRadius: 10,
                    border: isSelected ? `2px solid ${theme.color}` : '1px solid #ECE6E0',
                    background: isSelected ? theme.bg : '#FFFFFF',
                    color: isSelected ? theme.color : '#6B6B6B',
                    fontWeight: isSelected ? 700 : 500,
                    fontSize: 12,
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                    transition: 'all 0.15s ease',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {ADMIN_STATUS_LABEL[st]}
                </button>
              );
            })}
          </div>

          {/* Area Feedback Admin */}
          <AnimatePresence initial={false}>
            {selectedStatus !== 'menunggu' && (
              <motion.div
                key="admin-feedback-section"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.22, ease: 'easeOut' }}
                className="overflow-hidden"
                style={{ overflow: 'hidden' }}
              >
                <div
                  style={{
                    padding: '16px 18px',
                    backgroundColor: selectedStatus === 'ditolak' ? '#FFF1F2' : '#FAF7F5',
                    border: selectedStatus === 'ditolak' ? '1.5px solid #FECDD3' : '1px solid #ECE6E0',
                    borderRadius: 12,
                    marginBottom: 16,
                  }}
                >
                  <label
                    style={{
                      fontSize: 12,
                      fontWeight: 700,
                      color: selectedStatus === 'ditolak' ? '#E11D48' : '#141413',
                      display: 'block',
                      marginBottom: 8,
                    }}
                  >
                    {selectedStatus === 'ditolak'
                      ? 'Feedback / Alasan Penolakan ke Customer * (Wajib Diisi)'
                      : 'Feedback Verifikasi ke Customer (Opsional)'}
                  </label>

                  {/* Tombol Quick-Fill di atas textarea */}
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
                    {ADMIN_QUICK_FEEDBACKS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => handleApplyFeedbackTemplate(preset)}
                        style={{
                          backgroundColor: feedback === preset ? '#141413' : '#FFFFFF',
                          border: feedback === preset ? '1px solid #141413' : '1px solid #E5DDD5',
                          borderRadius: 9999,
                          padding: '5px 11px',
                          fontSize: 11.5,
                          fontWeight: 500,
                          color: feedback === preset ? '#FFFFFF' : '#141413',
                          cursor: 'pointer',
                          textAlign: 'left',
                          fontFamily: 'inherit',
                          lineHeight: 1.35,
                          transition: 'all 0.15s ease',
                        }}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>

                  <textarea
                    rows={3}
                    value={feedback}
                    onChange={(e) => {
                      setFeedback(e.target.value);
                      if (e.target.value.trim()) setFeedbackError('');
                    }}
                    placeholder={
                      selectedStatus === 'ditolak'
                        ? 'Tuliskan alasan penolakan atau instruksi perbaikan (contoh: Foto kurang jelas / koin tidak terbaca...)'
                        : 'Tuliskan catatan verifikasi ukuran kuku atau instruksi tambahan untuk customer...'
                    }
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      fontSize: 13,
                      borderRadius: 8,
                      border: feedbackError
                        ? '1px solid #DC2626'
                        : selectedStatus === 'ditolak'
                        ? '1px solid #FECDD3'
                        : '1px solid #E5DDD5',
                      backgroundColor: '#FFFFFF',
                      color: '#141413',
                      outline: 'none',
                      fontFamily: 'inherit',
                      resize: 'vertical',
                    }}
                  />
                  {feedbackError && (
                    <p style={{ fontSize: 11, color: '#DC2626', fontWeight: 600, marginTop: 4 }}>
                      {feedbackError}
                    </p>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Area Khusus Jika Disetujui: Link Shopee */}
          {selectedStatus === 'disetujui' && (
            <div style={{ marginBottom: 16 }}>
              <label style={{ fontSize: 11, fontWeight: 600, color: '#71717A', display: 'block', marginBottom: 4 }}>
                Tautan Checkout Shopee (Opsional):
              </label>
              <input
                type="url"
                value={shopeeUrl}
                onChange={(e) => setShopeeUrl(e.target.value)}
                placeholder="https://shopee.co.id/dinail_co_custom_presson"
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  fontSize: 13,
                  border: '1px solid #ECE6E0',
                  borderRadius: 8,
                  background: '#F8F5F2',
                  color: '#141413',
                  outline: 'none',
                  fontFamily: 'inherit',
                }}
              />
            </div>
          )}

          {/* Modal Footer Actions */}
          <div className="admin-modal-footer flex flex-col-reverse sm:flex-row gap-2.5" style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 18 }}>
            <button
              type="button"
              className="btn-secondary"
              onClick={onClose}
              style={{
                padding: '10px 22px',
                fontSize: 13,
                fontWeight: 500,
                fontFamily: 'inherit',
              }}
            >
              <span>Batal</span>
            </button>
            <button
              type="button"
              className="btn-primary rounded-full"
              onClick={handleRequestSave}
              style={{
                padding: '10px 26px',
                fontSize: 13,
                fontWeight: 600,
                fontFamily: 'inherit',
              }}
            >
              <span>
                {selectedStatus === 'ditolak'
                  ? 'Kirim Penolakan & Feedback'
                  : 'Simpan Perubahan Status'}
              </span>
            </button>
          </div>
        </div>
      </motion.div>

      {/* Lightbox / Zoom Foto Ukuran Kuku */}
      <AnimatePresence>
        {zoomPhoto && (
          <motion.div
            key="nail-photo-lightbox"
            onClick={(e) => {
              e.stopPropagation();
              setZoomPhoto(null);
            }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 10020,
              backgroundColor: 'rgba(20, 20, 19, 0.84)',
              backdropFilter: 'blur(6px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 16,
            }}
          >
            <motion.div
              onClick={(e) => e.stopPropagation()}
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              transition={{ duration: 0.18 }}
              style={{
                backgroundColor: '#FFFFFF',
                borderRadius: 18,
                padding: 14,
                maxWidth: 'min(680px, 94vw)',
                maxHeight: '90vh',
                width: '100%',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
                boxShadow: '0 24px 64px rgba(0, 0, 0, 0.35)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                <div>
                  <p style={{ fontSize: 13.5, fontWeight: 700, color: '#141413', margin: 0 }}>
                    {zoomPhoto.label}
                  </p>
                  <p style={{ fontSize: 11.5, color: '#696969', margin: '2px 0 0' }}>
                    Periksa posisi koin Rp 500 dan kelengkungan kuku pelanggan
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setZoomPhoto(null)}
                  aria-label="Tutup pratinjau besar"
                  style={{
                    background: '#F8F5F2',
                    border: '1px solid #ECE6E0',
                    borderRadius: '50%',
                    width: 32,
                    height: 32,
                    cursor: 'pointer',
                    fontSize: 15,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#141413',
                    flexShrink: 0,
                  }}
                >
                  ✕
                </button>
              </div>

              <div
                style={{
                  width: '100%',
                  maxHeight: '72vh',
                  borderRadius: 12,
                  overflow: 'hidden',
                  backgroundColor: '#F3F0EE',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={zoomPhoto.url}
                  alt={zoomPhoto.label}
                  style={{
                    width: '100%',
                    maxHeight: '72vh',
                    objectFit: 'contain',
                    display: 'block',
                  }}
                />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      {/* Modal Konfirmasi Perubahan Status Orderan */}
      <ConfirmModal
        isOpen={isConfirmOpen}
        title={statusConfirmMeta.title}
        description={statusConfirmMeta.description}
        confirmText={statusConfirmMeta.confirmText}
        variant={statusConfirmMeta.variant}
        isLoading={isSaving}
        onConfirm={handleConfirmedSave}
        onCancel={() => setIsConfirmOpen(false)}
      />
    </motion.div>
  );
}
