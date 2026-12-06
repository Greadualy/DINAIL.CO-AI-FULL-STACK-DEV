'use client';

import React, { useState } from 'react';
import {
  resolveConsultationUploadedPhoto,
  sanitizeReferenceImageUrl,
} from '@/services/consultationService';

interface ReferenceDesignPreviewProps {
  photoUrl?: string | null;
  referenceLink?: string | null;
  designName?: string;
  variant?: 'thumbnail' | 'detail';
  showAutoPreviewCaption?: boolean;
  onZoom?: (url: string, label: string) => void;
}

function LinkIcon({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </svg>
  );
}

function ImageOffIcon({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="3" width="18" height="18" rx="3" />
      <circle cx="8.5" cy="8.5" r="1.5" />
      <polyline points="21 15 16 10 5 21" />
    </svg>
  );
}

export default function ReferenceDesignPreview({
  photoUrl,
  referenceLink,
  designName,
  variant = 'thumbnail',
  showAutoPreviewCaption = false,
  onZoom,
}: ReferenceDesignPreviewProps) {
  const uploadedPhoto = resolveConsultationUploadedPhoto(photoUrl, designName);
  const cleanLink = (referenceLink || '').trim();
  const sanitizedLink = sanitizeReferenceImageUrl(cleanLink);
  const hasBothSources = Boolean(uploadedPhoto) && Boolean(cleanLink);

  const [sourceMode, setSourceMode] = useState<'upload' | 'link'>('upload');
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const effectiveMode: 'upload' | 'link' = hasBothSources
    ? sourceMode
    : uploadedPhoto
      ? 'upload'
      : 'link';

  const activeImageSrc =
    effectiveMode === 'upload' ? uploadedPhoto || '' : sanitizedLink;
  const imgError = Boolean(activeImageSrc) && failedSrc === activeImageSrc;

  const handleSwitchMode = (nextMode: 'upload' | 'link') => {
    setSourceMode(nextMode);
    setFailedSrc(null);
  };

  if (variant === 'thumbnail') {
    if (activeImageSrc && !imgError) {
      return (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={activeImageSrc}
          src={activeImageSrc}
          alt={designName || 'Referensi Desain'}
          referrerPolicy="no-referrer"
          onError={() => setFailedSrc(activeImageSrc)}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            display: 'block',
          }}
        />
      );
    }

    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          backgroundColor: '#F5F3F0',
          border: '1px solid #EAE6E1',
          borderRadius: 'inherit',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 4,
          padding: 6,
          color: '#767676',
          textAlign: 'center',
          boxSizing: 'border-box',
        }}
      >
        {cleanLink ? <LinkIcon size={18} /> : <ImageOffIcon size={18} />}
        <span style={{ fontSize: 10.5, fontWeight: 600, color: '#696969', lineHeight: 1.15 }}>
          {cleanLink ? 'Via Link' : 'Tanpa Foto'}
        </span>
      </div>
    );
  }

  // Variant 'detail' (Modal Detail Admin/Owner & Pelanggan)
  const zoomLabel =
    effectiveMode === 'link'
      ? `${designName || 'Referensi Desain'} (Gambar Link)`
      : `${designName || 'Referensi Desain'} (Foto Unggahan)`;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, width: '100%' }}>
      {hasBothSources && (
        <div
          role="tablist"
          aria-label="Sumber gambar referensi"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            flexWrap: 'wrap',
          }}
        >
          <button
            type="button"
            role="tab"
            aria-selected={effectiveMode === 'upload'}
            onClick={() => handleSwitchMode('upload')}
            style={{
              padding: '5px 12px',
              borderRadius: 999,
              fontSize: 11.5,
              fontWeight: 600,
              fontFamily: 'inherit',
              cursor: 'pointer',
              border: effectiveMode === 'upload' ? '1px solid #141413' : '1px solid #E2DFDA',
              backgroundColor: effectiveMode === 'upload' ? '#141413' : '#FFFFFF',
              color: effectiveMode === 'upload' ? '#FFFFFF' : '#141413',
              transition: 'all 0.16s ease',
            }}
          >
            Foto Unggahan
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={effectiveMode === 'link'}
            onClick={() => handleSwitchMode('link')}
            style={{
              padding: '5px 12px',
              borderRadius: 999,
              fontSize: 11.5,
              fontWeight: 600,
              fontFamily: 'inherit',
              cursor: 'pointer',
              border: effectiveMode === 'link' ? '1px solid #141413' : '1px solid #E2DFDA',
              backgroundColor: effectiveMode === 'link' ? '#141413' : '#FFFFFF',
              color: effectiveMode === 'link' ? '#FFFFFF' : '#141413',
              transition: 'all 0.16s ease',
            }}
          >
            Gambar Link
          </button>
        </div>
      )}

      <div
        style={{
          width: '100%',
          height: 220,
          borderRadius: 12,
          overflow: 'hidden',
          position: 'relative',
          backgroundColor: '#F8F5F2',
          border: activeImageSrc && !imgError ? '1px solid #ECE6E0' : 'none',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {activeImageSrc && !imgError ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              key={activeImageSrc}
              src={activeImageSrc}
              alt={designName || 'Referensi Desain'}
              referrerPolicy="no-referrer"
              onError={() => setFailedSrc(activeImageSrc)}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'contain',
                display: 'block',
              }}
            />

            {onZoom && (
              <button
                type="button"
                onClick={() => onZoom(activeImageSrc, zoomLabel)}
                aria-label="Perbesar foto referensi desain"
                style={{
                  position: 'absolute',
                  bottom: 8,
                  right: 8,
                  backgroundColor: 'rgba(20, 20, 19, 0.78)',
                  backdropFilter: 'blur(4px)',
                  color: '#FFFFFF',
                  fontSize: 10,
                  fontWeight: 600,
                  padding: '4px 10px',
                  borderRadius: 999,
                  border: 'none',
                  lineHeight: 1.2,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                }}
              >
                Perbesar
              </button>
            )}
          </>
        ) : (
          <div
            style={{
              width: '100%',
              height: '100%',
              backgroundColor: '#FAF7F5',
              border: '1.5px dashed #D5D0C8',
              borderRadius: 12,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              padding: '16px 20px',
              color: '#71717A',
              textAlign: 'center',
              boxSizing: 'border-box',
            }}
          >
            {cleanLink ? <LinkIcon size={22} /> : <ImageOffIcon size={22} />}
            <span
              style={{
                fontSize: 12,
                fontWeight: 500,
                color: '#71717A',
                lineHeight: 1.45,
                maxWidth: 280,
              }}
            >
              {cleanLink
                ? 'Pratinjau gambar tidak tersedia dari tautan ini. Silakan buka atau salin tautan referensi di bawah.'
                : 'Belum ada gambar referensi'}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
