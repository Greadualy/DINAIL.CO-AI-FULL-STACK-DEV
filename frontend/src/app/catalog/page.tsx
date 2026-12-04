'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { motion, AnimatePresence } from 'motion/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import RevealTitle from '@/components/RevealTitle';
import Skeleton from '@/components/Skeleton';
import { smoothScrollToElement } from '@/components/SmoothScrollProvider';
import { useRole } from '@/context/RoleContext';
import {
  MAIN_CATEGORIES,
  CATALOG_DESIGNS,
  type MainCategory,
  type CatalogDesignItem,
} from '@/data/catalogData';

gsap.registerPlugin(ScrollTrigger);

type DisplayFilterMode = 'hand' | 'case' | 'all';

// PAGE COMPONENT

const ITEMS_PER_PAGE = 12;

const PAGINATION_PREV_ICON = (
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    style={{ position: 'relative', zIndex: 2, display: 'block' }}
  >
    <path d="M19 12H5M12 19l-7-7 7-7" />
  </svg>
);

const PAGINATION_NEXT_ICON = (
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    style={{ position: 'relative', zIndex: 2, display: 'block' }}
  >
    <path d="M5 12h14M12 5l7 7-7 7" />
  </svg>
);

function getPaginationItems(currentPage: number, totalPages: number): Array<number | 'ellipsis'> {
  if (totalPages <= 6) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  if (currentPage <= 3) {
    return [1, 2, 3, 4, 'ellipsis', totalPages];
  }
  if (currentPage >= totalPages - 2) {
    return [1, 'ellipsis', totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
  }
  return [1, 'ellipsis', currentPage - 1, currentPage, currentPage + 1, 'ellipsis', totalPages];
}

export default function CatalogPage() {
  const { currentUser, openModal } = useRole();
  const [activeCategory, setActiveCategory] = useState<MainCategory>('Semua');
  const [displayMode, setDisplayMode] = useState<DisplayFilterMode>('case');
  const [currentPage, setCurrentPage] = useState(1);
  const [previewItem, setPreviewItem] = useState<CatalogDesignItem | null>(null);
  const [isTierDropdownOpen, setIsTierDropdownOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const loadingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tierDropdownRef = useRef<HTMLDivElement | null>(null);
  const catalogTopRef = useRef<HTMLDivElement | null>(null);
  /** Pengunci: scroll ke grid HANYA jika diminta oleh klik tombol Pagination */
  const shouldScrollToGrid = useRef(false);

  /** Jarak aman dari sticky navbar atas */
  const NAVBAR_OFFSET = 100;

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsLoading(false);
    }, 400);
    return () => {
      clearTimeout(timer);
      if (loadingTimerRef.current) clearTimeout(loadingTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (tierDropdownRef.current && !tierDropdownRef.current.contains(e.target as Node)) {
        setIsTierDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside, { passive: true });
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, []);

  const triggerLoading = () => {
    if (loadingTimerRef.current) clearTimeout(loadingTimerRef.current);
    setIsLoading(true);
    loadingTimerRef.current = setTimeout(() => {
      setIsLoading(false);
      loadingTimerRef.current = null;
    }, 360);
  };

  // Scroll ke atas grid HANYA setelah klik tombol Pagination (flag shouldScrollToGrid).
  // Saat mount / refresh / navigasi dari Navbar, flag bernilai false sehingga halaman
  // tetap di paling atas (Hero utuh) - aman juga dari efek ganda React StrictMode.
  // Memakai Lenis karena Lenis mengendalikan posisi scroll window.
  useEffect(() => {
    if (!shouldScrollToGrid.current) return;
    shouldScrollToGrid.current = false;

    let timer: ReturnType<typeof setTimeout> | null = null;
    const rafId = window.requestAnimationFrame(() => {
      timer = setTimeout(() => {
        if (catalogTopRef.current) {
          smoothScrollToElement(catalogTopRef.current, NAVBAR_OFFSET);
        }
      }, 30);
    });
    return () => {
      window.cancelAnimationFrame(rafId);
      if (timer) clearTimeout(timer);
    };
  }, [currentPage]);

  const handleCategoryChange = (cat: MainCategory) => {
    if (cat === activeCategory) return;
    setActiveCategory(cat);
    setCurrentPage(1);
    triggerLoading();
  };

  const handleDisplayModeChange = (mode: DisplayFilterMode) => {
    if (mode === displayMode) return;
    setDisplayMode(mode);
    setCurrentPage(1);
    triggerLoading();
  };

  const tierDesigns = useMemo(
    () =>
      CATALOG_DESIGNS.filter(
        (item) => activeCategory === 'Semua' || item.category === activeCategory
      ),
    [activeCategory]
  );

  const displayCounts = useMemo(() => {
    let hand = 0;
    let inCase = 0;
    for (const item of tierDesigns) {
      if (item.displayType === 'case') {
        inCase += 1;
      } else {
        hand += 1;
      }
    }
    return {
      hand,
      case: inCase,
      all: tierDesigns.length,
    };
  }, [tierDesigns]);

  const filteredDesigns = useMemo(() => {
    const byMode =
      displayMode === 'all'
        ? [...tierDesigns]
        : tierDesigns.filter((item) => item.displayType === displayMode);

    // Urutan konsisten: 86 foto studio terbaru selalu di depan -> foto lama di paling belakang.
    // Di dalam foto lama: 'hand' Prioritas 1 -> 'hand' Prioritas 2 -> 'case'.
    byMode.sort((a, b) => {
      const groupA = a.isNewCollection ? 0 : 1;
      const groupB = b.isNewCollection ? 0 : 1;
      if (groupA !== groupB) return groupA - groupB;
      return a.sortPriority - b.sortPriority;
    });
    return byMode;
  }, [tierDesigns, displayMode]);

  const totalItems = filteredDesigns.length;
  const totalPages = Math.ceil(totalItems / ITEMS_PER_PAGE);
  const safeCurrentPage = Math.min(Math.max(1, currentPage), Math.max(1, totalPages));
  const startIndex = (safeCurrentPage - 1) * ITEMS_PER_PAGE;
  const paginatedDesigns = filteredDesigns.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  const paginationItems = getPaginationItems(safeCurrentPage, totalPages);

  useEffect(() => {
    if (isLoading) return;
    const rafId = window.requestAnimationFrame(() => {
      ScrollTrigger.refresh();
    });
    const timer = setTimeout(() => {
      ScrollTrigger.refresh();
    }, 260);
    return () => {
      window.cancelAnimationFrame(rafId);
      clearTimeout(timer);
    };
  }, [isLoading, activeCategory, displayMode, safeCurrentPage]);

  const handlePaginationClick = (newPage: number, e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.currentTarget.blur(); // lepas fokus tombol bawah agar browser tidak mengunci scroll
    if (newPage < 1 || newPage > totalPages || newPage === safeCurrentPage) return;
    shouldScrollToGrid.current = true;
    setCurrentPage(newPage);
  };

  const buildConsultHref = (item: CatalogDesignItem) =>
    `/profil?tab=konsultasi&design=${encodeURIComponent(item.name)}&category=${encodeURIComponent(item.category)}`;

  const handleProtectedConsultClick = (e: React.MouseEvent, href: string) => {
    if (!currentUser) {
      e.preventDefault();
      setPreviewItem(null);
      openModal({ redirectAfterLogin: href });
    }
  };

  return (
    <main style={{ backgroundColor: '#F3F0EE', minHeight: '100vh', overflowX: 'clip' }}>
      <Navbar />

      {/* 1. HEADER SECTION */}
      <section
        className="catalog-header-section"
        style={{
          paddingTop: 148,
          paddingBottom: 40,
          paddingLeft: 24,
          paddingRight: 24,
        }}
      >
        <div style={{ maxWidth: 1200, margin: '0 auto', textAlign: 'center' }}>
          <div className="catalog-header-intro">
            {/* Eyebrow Label */}
            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1], delay: 0.04 }}
              style={{
                fontSize: '13px',
                fontWeight: 700,
                letterSpacing: '0.06em',
                textTransform: 'uppercase',
                lineHeight: 1,
                color: '#141413',
                marginBottom: 16,
              }}
            >
              KOLEKSI DESAIN
            </motion.p>

            {/* Headline (H1) */}
            <RevealTitle
              as="h1"
              text="Temukan Desain Kuku"
              italicText="yang Mewakili Karaktermu."
              style={{
                fontSize: 'clamp(32px, 5vw, 56px)',
                fontWeight: 600,
                letterSpacing: '-0.03em',
                lineHeight: 1.05,
                color: '#141413',
                maxWidth: 780,
                margin: '0 auto 18px',
                textWrap: 'balance',
              }}
            />

            {/* Subtitle */}
            <motion.p
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1], delay: 0.16 }}
              style={{
                fontSize: 17,
                fontWeight: 400,
                lineHeight: 1.55,
                color: '#141413',
                maxWidth: 620,
                margin: '0 auto 40px',
              }}
            >
              Pilih inspirasi dari koleksi kami, atau bawa referensi desainmu sendiri saat sesi konsultasi.
            </motion.p>
          </div>

          {/* 2A. MOBILE TIER DROPDOWN (< 640px) */}
          <motion.div
            ref={tierDropdownRef}
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1], delay: 0.24 }}
            className="block sm:hidden mobile-tier-dropdown-wrap"
          >
            <button
              type="button"
              onClick={() => setIsTierDropdownOpen((prev) => !prev)}
              aria-expanded={isTierDropdownOpen}
              aria-haspopup="listbox"
              style={{
                width: '100%',
                backgroundColor: '#FFFFFF',
                border: '1px solid #E5E0DA',
                borderRadius: 999,
                padding: '12px 18px',
                fontSize: 14,
                fontWeight: 500,
                color: '#141413',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                cursor: 'pointer',
                fontFamily: 'inherit',
                boxShadow: '0px 2px 10px rgba(20, 20, 19, 0.04)',
              }}
            >
              <span>
                <span style={{ color: '#6B6B6B', fontWeight: 400 }}>Kategori Tier: </span>
                <strong style={{ color: '#141413', fontWeight: 600 }}>{activeCategory}</strong>
              </span>
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#141413"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{
                  flexShrink: 0,
                  transform: isTierDropdownOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                  transition: 'transform 0.2s ease',
                }}
                aria-hidden="true"
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>

            <AnimatePresence>
              {isTierDropdownOpen && (
                <motion.div
                  role="listbox"
                  aria-label="Pilih Kategori Tier"
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.18, ease: 'easeOut' }}
                  style={{
                    position: 'absolute',
                    top: 'calc(100% + 8px)',
                    left: 0,
                    right: 0,
                    zIndex: 50,
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #E5E0DA',
                    borderRadius: 18,
                    padding: 6,
                    boxShadow: '0px 14px 32px rgba(20, 20, 19, 0.12)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 2,
                  }}
                >
                  {MAIN_CATEGORIES.map((cat) => {
                    const isActive = activeCategory === cat;
                    return (
                      <button
                        key={`mobile-cat-${cat}`}
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        onClick={() => {
                          handleCategoryChange(cat);
                          setIsTierDropdownOpen(false);
                        }}
                        style={{
                          width: '100%',
                          textAlign: 'left',
                          padding: '10px 14px',
                          borderRadius: 12,
                          border: 'none',
                          backgroundColor: isActive ? '#FAF7F5' : 'transparent',
                          color: isActive ? '#F37338' : '#141413',
                          fontSize: 14,
                          fontWeight: isActive ? 600 : 500,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          cursor: 'pointer',
                          fontFamily: 'inherit',
                        }}
                      >
                        <span>{cat}</span>
                      </button>
                    );
                  })}
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>

          {/* 2B. MAIN CATEGORY FILTER TABS (FULL-PILL — >= 640px) */}
          <motion.div
            role="tablist"
            aria-label="Filter Kategori Desain"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1], delay: 0.24 }}
            className="hidden sm:flex catalog-filter-tabs scrollbar-hidden"
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: '12px',
            }}
          >
            {MAIN_CATEGORIES.map((cat) => {
              const isActive = activeCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => handleCategoryChange(cat)}
                  style={{
                    borderRadius: '999px',
                    padding: '10px 28px',
                    fontSize: '15px',
                    fontWeight: isActive ? 600 : 500,
                    backgroundColor: isActive ? '#141413' : '#FFFFFF',
                    color: isActive ? '#FFFFFF' : '#141413',
                    border: isActive ? '1.5px solid #141413' : '1.5px solid #E2DFDA',
                    cursor: 'pointer',
                    letterSpacing: '-0.01em',
                    transition: 'all 0.2s cubic-bezier(0.22, 1, 0.36, 1)',
                    boxShadow: isActive
                      ? '0px 8px 20px rgba(20, 20, 19, 0.14)'
                      : '0px 2px 8px rgba(20, 20, 19, 0.03)',
                  }}
                >
                  {cat}
                </button>
              );
            })}
          </motion.div>
        </div>
      </section>

      {/* 4. CATALOG GRID SECTION */}
      <section className="catalog-grid-section" style={{ paddingTop: 12, paddingBottom: 112, paddingLeft: 24, paddingRight: 24 }}>
        <div
          ref={catalogTopRef}
          className="max-w-[1280px] mx-auto scroll-mt-24"
          style={{ maxWidth: 1280, margin: '0 auto', scrollMarginTop: 104 }}
        >
          {/* Top Toolbar: Display Mode Segmented Pill (Far Left) + Price List Link (Far Right) */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1], delay: 0.3 }}
            className="catalog-top-toolbar w-full flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6"
            style={{
              width: '100%',
              marginBottom: 24,
            }}
          >
            {/* Segmented Pill Toggle: In Case | On Hand | All View */}
            <div
              role="tablist"
              aria-label="Filter tampilan foto katalog"
              className="catalog-display-toggle grid grid-cols-3 sm:inline-flex items-center rounded-full bg-[#ECE6E0]/60 p-1 w-full sm:w-auto max-w-full overflow-x-auto scrollbar-hidden shrink-0"
              style={{
                alignItems: 'center',
                gap: 4,
                padding: 4,
                borderRadius: 9999,
                backgroundColor: 'rgba(236, 230, 224, 0.65)',
                border: '1px solid #E5DFD7',
                flexShrink: 0,
              }}
            >
              {(
                [
                  { key: 'case', label: `In Case` },
                  { key: 'hand', label: `On Hand` },
                  { key: 'all', label: `All View` },
                ] as Array<{ key: DisplayFilterMode; label: string }>
              ).map((opt) => {
                const isSelected = displayMode === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => handleDisplayModeChange(opt.key)}
                    className="text-xs rounded-full whitespace-nowrap"
                    style={{
                      padding: '6px 14px',
                      borderRadius: 9999,
                      border: 'none',
                      backgroundColor: isSelected ? '#141413' : 'transparent',
                      color: isSelected ? '#FFFFFF' : '#57534E',
                      fontSize: 12,
                      fontWeight: isSelected ? 600 : 500,
                      fontStyle: 'normal',
                      letterSpacing: '-0.01em',
                      lineHeight: 1.35,
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                      whiteSpace: 'nowrap',
                      transition: 'background-color 0.2s ease, color 0.2s ease',
                    }}
                    onMouseEnter={(e) => {
                      if (!isSelected) e.currentTarget.style.color = '#141413';
                    }}
                    onMouseLeave={(e) => {
                      if (!isSelected) e.currentTarget.style.color = '#57534E';
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <Link
              href="/pricelist"
              className="catalog-pricelist-link group sm:ml-auto inline-flex items-center gap-1.5 underline underline-offset-4 decoration-[#F37338]/70 hover:text-[#F37338]"
            >
              <span>Lihat Detail Price List &amp; 9 Shape Kuku</span>
            </Link>
          </motion.div>

          {/* Responsive Cards Grid with Warm Skeleton Loading */}
          <AnimatePresence mode="wait">
            {isLoading ? (
              <motion.div
                key="catalog-skeleton-grid"
                className="catalog-cards-grid grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                  gap: '20px',
                  alignItems: 'stretch',
                }}
              >
                {Array.from({ length: Math.min(ITEMS_PER_PAGE, Math.max(1, totalItems)) }).map((_, idx) => (
                  <div
                    key={`cat-skel-${idx}`}
                    className="catalog-skel-card h-full flex flex-col w-full"
                    style={{
                      backgroundColor: '#FFFFFF',
                      borderRadius: '24px',
                      padding: '16px',
                      boxShadow: '0px 12px 32px rgba(20, 20, 19, 0.05)',
                      border: '1px solid #EBE6DF',
                      display: 'flex',
                      flexDirection: 'column',
                      width: '100%',
                      height: '100%',
                    }}
                  >
                    <Skeleton
                      className="rounded-3xl catalog-skel-img aspect-[4/5] w-full overflow-hidden shrink-0"
                      style={{
                        width: '100%',
                        aspectRatio: '4 / 5',
                        borderRadius: '24px',
                        flexShrink: 0,
                      }}
                    />
                    <div
                      className="catalog-skel-body lg:p-3.5 flex flex-col flex-1"
                      style={{
                        padding: '16px 8px 6px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 14,
                        flex: 1,
                      }}
                    >
                      <Skeleton style={{ width: '74%', height: 18, borderRadius: 8 }} />
                      <Skeleton className="mt-auto" style={{ width: '100%', height: 38, borderRadius: 999, marginTop: 'auto' }} />
                    </div>
                  </div>
                ))}
              </motion.div>
            ) : (
              <motion.div
                key={`catalog-grid-${activeCategory}-${displayMode}-p${safeCurrentPage}`}
                className="catalog-cards-grid grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                  gap: '20px',
                  alignItems: 'stretch',
                }}
              >
                {paginatedDesigns.map((item, index) => {
                  const focalPos = item.imagePosition || 'center';
                  const baseScale = item.imageScale && item.imageScale !== 1 ? item.imageScale : 1;

                  return (
                    <motion.div
                      key={`${activeCategory}-${displayMode}-p${safeCurrentPage}-${item.id}`}
                      className="catalog-card-motion-wrap h-full flex"
                      initial={{ opacity: 0, y: 24 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, amount: 0.12 }}
                      transition={{
                        duration: 0.65,
                        ease: [0.22, 1, 0.36, 1],
                        delay: (index % 4) * 0.075,
                      }}
                      style={{ display: 'flex', height: '100%', minWidth: 0 }}
                    >
                      <motion.article
                        className="catalog-card group h-full flex flex-col w-full"
                        whileHover={{
                          y: -4,
                          boxShadow: '0px 20px 44px rgba(20, 20, 19, 0.09)',
                          transition: { duration: 0.25, ease: 'easeOut' },
                        }}
                        style={{
                          backgroundColor: '#FFFFFF',
                          borderRadius: '32px',
                          padding: '16px',
                          boxShadow: '0px 12px 32px rgba(20, 20, 19, 0.05)',
                          border: '1px solid #EBE6DF',
                          display: 'flex',
                          flexDirection: 'column',
                          width: '100%',
                          height: '100%',
                        }}
                      >
                        {/* Image Area (4:5 Portrait Ratio, radius 24px) */}
                        <div
                          className="catalog-card-img aspect-[4/5] w-full overflow-hidden shrink-0"
                          onClick={() => setPreviewItem(item)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setPreviewItem(item);
                            }
                          }}
                          aria-label={`Lihat pratinjau ${item.name}`}
                          style={{
                            position: 'relative',
                            width: '100%',
                            aspectRatio: '4 / 5',
                            borderRadius: '24px',
                            overflow: 'hidden',
                            backgroundColor: '#F3F0EE',
                            cursor: 'pointer',
                            flexShrink: 0,
                          }}
                        >
                          {/* Parent Hover Zoom Layer (terpisah dari base focal crop scale) */}
                          <div
                            className="catalog-card-hover-zoom group-hover:scale-105 transition-transform duration-500"
                            style={{
                              position: 'absolute',
                              inset: 0,
                              width: '100%',
                              height: '100%',
                            }}
                          >
                            <Image
                              src={item.img}
                              alt={`${item.name} — ${item.category} Tier dinail.co`}
                              fill
                              className="object-cover"
                              style={{
                                objectFit: 'cover',
                                objectPosition: focalPos,
                                transformOrigin: focalPos,
                                transform: baseScale !== 1 ? `scale(${baseScale})` : undefined,
                                filter: item.imageFilter,
                              }}
                              sizes="(max-width: 640px) 48vw, (max-width: 1024px) 32vw, 25vw"
                              loading="lazy"
                            />
                          </div>

                          {/* Top-Left Badge: Nama Kategori */}
                          <span
                            className="catalog-card-badge-left lg:text-[11px] lg:px-2.5 lg:py-1"
                            style={{
                              position: 'absolute',
                              top: 12,
                              left: 12,
                              zIndex: 2,
                              backgroundColor: 'rgba(255, 255, 255, 0.94)',
                              backdropFilter: 'blur(8px)',
                              color: '#141413',
                              fontSize: '12px',
                              fontWeight: 700,
                              padding: '5px 12px',
                              borderRadius: '999px',
                              letterSpacing: '0.02em',
                              boxShadow: '0px 4px 12px rgba(20, 20, 19, 0.08)',
                            }}
                          >
                            {item.category}
                          </span>
                        </div>

                        {/* Info di Bawah Gambar */}
                        <div
                          className="catalog-card-body lg:p-3.5 flex flex-col flex-1"
                          style={{
                            padding: '16px 8px 6px',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 14,
                            flex: 1,
                          }}
                        >
                          {/* Nama Desain */}
                          <h2
                            className="catalog-card-title lg:text-[16px] font-semibold line-clamp-2 lg:line-clamp-1 text-[13px] leading-snug min-h-[2.25rem] lg:min-h-0"
                            style={{
                              fontSize: '18px',
                              fontWeight: 600,
                              letterSpacing: '-0.02em',
                              lineHeight: 1.25,
                              color: '#141413',
                              marginBottom: 0,
                            }}
                          >
                            {item.name}
                          </h2>

                          {/* Full-width Action Button */}
                          <Link
                            href={buildConsultHref(item)}
                            onClick={(e) => handleProtectedConsultClick(e, buildConsultHref(item))}
                            className="btn-secondary catalog-card-cta mt-auto w-full lg:text-[13px] lg:py-2.5 whitespace-nowrap"
                            style={{
                              marginTop: 'auto',
                              width: '100%',
                              padding: '12px 16px',
                              fontSize: '13px',
                              fontWeight: 600,
                              letterSpacing: '-0.01em',
                            }}
                          >
                            <span className="cta-label-desktop">Konsultasi Desain</span>
                            <span className="cta-label-mobile">Konsultasi</span>
                          </Link>
                        </div>
                      </motion.article>
                    </motion.div>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Pagination Controls (Ditampilkan jika totalPages > 1) */}
          {!isLoading && totalPages > 1 && (
            <motion.nav
              key={`catalog-pagination-${activeCategory}-${displayMode}`}
              aria-label="Navigasi halaman katalog"
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
              style={{
                marginTop: 48,
                width: '100%',
                maxWidth: '100%',
              }}
            >
              {/* MOBILE (< 640px): Back | "6 / 9" | Next — 1 baris bersih */}
              <div className="catalog-pagination-mobile flex sm:hidden items-center justify-center gap-4 whitespace-nowrap">
                <button
                  type="button"
                  className="catalog-page-btn"
                  onClick={(e) => handlePaginationClick(safeCurrentPage - 1, e)}
                  disabled={safeCurrentPage <= 1}
                  aria-label="Halaman sebelumnya"
                >
                  {PAGINATION_PREV_ICON}
                </button>

                <span
                  className="text-sm font-medium text-[#141413]/80 tabular-nums px-2"
                  aria-live="polite"
                  style={{
                    fontSize: 14,
                    fontWeight: 500,
                    color: 'rgba(20, 20, 19, 0.8)',
                    fontVariantNumeric: 'tabular-nums',
                    padding: '0 8px',
                    minWidth: 64,
                    textAlign: 'center',
                  }}
                >
                  <span style={{ color: '#141413', fontWeight: 600 }}>{safeCurrentPage}</span>
                  <span style={{ margin: '0 6px', color: 'rgba(20, 20, 19, 0.45)' }}>/</span>
                  {totalPages}
                </span>

                <button
                  type="button"
                  className="catalog-page-btn"
                  onClick={(e) => handlePaginationClick(safeCurrentPage + 1, e)}
                  disabled={safeCurrentPage >= totalPages}
                  aria-label="Halaman berikutnya"
                >
                  {PAGINATION_NEXT_ICON}
                </button>
              </div>

              {/* TABLET/DESKTOP (>= 640px): deretan nomor lengkap, 1 baris tanpa patah */}
              <div className="catalog-pagination-desktop hidden sm:flex flex-nowrap items-center justify-center gap-2">
              {/* Tombol Sebelumnya */}
              <button
                type="button"
                className="catalog-page-btn"
                onClick={(e) => handlePaginationClick(safeCurrentPage - 1, e)}
                disabled={safeCurrentPage <= 1}
                aria-label="Halaman sebelumnya"
              >
                {PAGINATION_PREV_ICON}
              </button>

              {/* Nomor Halaman & Ellipsis */}
              {paginationItems.map((entry, idx) => {
                if (entry === 'ellipsis') {
                  return (
                    <span
                      key={`ellipsis-${idx}`}
                      aria-hidden="true"
                      style={{
                        minWidth: 24,
                        height: 44,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 14,
                        fontWeight: 500,
                        color: '#696969',
                        userSelect: 'none',
                      }}
                    >
                      ...
                    </span>
                  );
                }

                const isActive = entry === safeCurrentPage;
                return (
                  <button
                    key={`page-${entry}`}
                    type="button"
                    className={isActive ? 'catalog-page-btn is-active' : 'catalog-page-btn'}
                    onClick={(e) => handlePaginationClick(entry, e)}
                    aria-label={`Halaman ${entry}`}
                    aria-current={isActive ? 'page' : undefined}
                  >
                    <span style={{ position: 'relative', zIndex: 2 }}>{entry}</span>
                  </button>
                );
              })}

              {/* Tombol Berikutnya */}
              <button
                type="button"
                className="catalog-page-btn"
                onClick={(e) => handlePaginationClick(safeCurrentPage + 1, e)}
                disabled={safeCurrentPage >= totalPages}
                aria-label="Halaman berikutnya"
              >
                {PAGINATION_NEXT_ICON}
              </button>
              </div>
            </motion.nav>
          )}

          {/* Custom Reference Banner — Outline Pill */}
          <motion.div
            initial={{ opacity: 0, y: 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            className="custom-outline-banner"
            style={{
              marginTop: 64,
              backgroundColor: 'transparent',
              border: '1.5px solid rgba(243, 115, 56, 0.4)',
              borderRadius: '100px',
              padding: 'clamp(32px, 4.5vw, 48px) clamp(28px, 5.5vw, 64px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 28,
              color: '#141413',
            }}
          >
            <div style={{ maxWidth: 620, paddingLeft: 0, marginLeft: 0 }}>
              <p
                className="optical-eyebrow-left"
                style={{
                  fontSize: '13px',
                  fontWeight: 700,
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                  lineHeight: 1,
                  color: '#141413',
                  marginTop: 0,
                  marginRight: 0,
                  marginBottom: 14,
                }}
              >
                PUNYA REFERENSI DESAIN SENDIRI?
              </p>
              <RevealTitle
                as="h2"
                className="optical-h2-left"
                text="Bawa Foto Inspirasimu, Kami Wujudkan Presisi di Jarimu."
                style={{
                  fontSize: 'clamp(22px, 3vw, 32px)',
                  fontWeight: 600,
                  letterSpacing: '-0.03em',
                  lineHeight: 1.1,
                  color: '#141413',
                  marginTop: 0,
                  marginRight: 0,
                  marginBottom: 12,
                }}
              />
              <p
                className="md:pl-[1px]"
                style={{
                  fontSize: 15,
                  fontWeight: 400,
                  color: '#141413',
                  lineHeight: 1.55,
                  margin: 0,
                }}
              >
                Unggah gambar dari Pinterest atau sketsa kustommu di halaman konsultasi. Tim nail artist dinail.co akan merekomendasikan tier &amp; shape terbaik untukmu.
              </p>
            </div>

            <Link
              href="/profil?tab=konsultasi"
              onClick={(e) => handleProtectedConsultClick(e, '/profil?tab=konsultasi')}
              className="btn-secondary"
              style={{
                padding: '14px 30px',
                fontSize: '14px',
                fontWeight: 600,
                flexShrink: 0,
              }}
            >
              <span>Ajukan Desain Kustom</span>
            </Link>
          </motion.div>
        </div>
      </section>

      {/* QUICK PREVIEW MODAL */}
      {previewItem && (
        <div
          onClick={() => setPreviewItem(null)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(20, 20, 19, 0.55)',
            backdropFilter: 'blur(6px)',
            zIndex: 4000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '36px',
              maxWidth: 'min(520px, 92vw)',
              maxHeight: '90vh',
              overflowY: 'auto',
              width: '100%',
              boxShadow: '0px 28px 64px rgba(0, 0, 0, 0.24)',
              position: 'relative',
            }}
          >
            <button
              type="button"
              onClick={() => setPreviewItem(null)}
              aria-label="Tutup pratinjau"
              style={{
                position: 'absolute',
                top: 16,
                right: 16,
                zIndex: 10,
                width: 38,
                height: 38,
                borderRadius: '50%',
                border: 'none',
                backgroundColor: 'rgba(255, 255, 255, 0.92)',
                color: '#141413',
                fontSize: 20,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0px 4px 12px rgba(0, 0, 0, 0.12)',
              }}
            >
              ×
            </button>

            <div
              className="aspect-[4/5] overflow-hidden"
              style={{
                position: 'relative',
                width: '100%',
                aspectRatio: '4 / 5',
                maxHeight: '56vh',
                overflow: 'hidden',
                backgroundColor: '#F3F0EE',
              }}
            >
              <Image
                src={previewItem.img}
                alt={previewItem.name}
                fill
                className="object-cover"
                style={{
                  objectFit: 'cover',
                  objectPosition: previewItem.imagePosition || 'center',
                  transformOrigin: previewItem.imagePosition || 'center',
                  transform: previewItem.imageScale ? `scale(${previewItem.imageScale})` : undefined,
                  filter: previewItem.imageFilter,
                }}
                sizes="520px"
              />
            </div>

            <div style={{ padding: '24px 28px 28px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10, flexWrap: 'wrap' }}>
                <span
                  style={{
                    fontSize: '12px',
                    fontWeight: 700,
                    letterSpacing: '0.06em',
                    textTransform: 'uppercase',
                    color: '#CF4500',
                    backgroundColor: '#FFF5F0',
                    border: '1px solid #F9D5C2',
                    padding: '4px 12px',
                    borderRadius: '999px',
                    display: 'inline-flex',
                    alignItems: 'center',
                  }}
                >
                  {previewItem.category} Tier
                </span>
              </div>

              <h3 style={{ fontSize: 22, fontWeight: 600, color: '#141413', marginBottom: 8 }}>
                {previewItem.name}
              </h3>
              <p style={{ fontSize: 14, color: '#696969', lineHeight: 1.6, marginBottom: 16 }}>
                {previewItem.description}
              </p>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 10,
                  backgroundColor: '#F3F0EE',
                  borderRadius: '20px',
                  padding: '12px 16px',
                  marginBottom: 20,
                }}
              >
                <div>
                  <span style={{ display: 'block', fontSize: 11, color: '#696969', fontWeight: 600 }}>
                    ESTIMASI HARGA
                  </span>
                  <span style={{ fontSize: 16, fontWeight: 700, color: '#141413' }}>
                    {previewItem.priceRange}
                  </span>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <span style={{ display: 'block', fontSize: 11, color: '#696969', fontWeight: 600 }}>
                    SHAPE REKOMENDASI
                  </span>
                  <span style={{ fontSize: 14, fontWeight: 600, color: '#CF4500' }}>
                    {previewItem.recommendedShape}
                  </span>
                </div>
              </div>

              <Link
                href={buildConsultHref(previewItem)}
                onClick={(e) => handleProtectedConsultClick(e, buildConsultHref(previewItem))}
                className="btn-secondary"
                style={{
                  width: '100%',
                  padding: '14px 20px',
                  fontSize: '14px',
                  fontWeight: 600,
                }}
              >
                <span>Gunakan Desain Ini untuk Konsultasi</span>
              </Link>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </main>
  );
}
