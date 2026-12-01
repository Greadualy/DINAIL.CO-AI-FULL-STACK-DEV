'use client';

import { useEffect, useId } from 'react';
import { motion, AnimatePresence } from 'motion/react';

export interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  description: string;
  confirmText?: string;
  cancelText?: string;
  variant?: 'default' | 'info' | 'primary' | 'warning' | 'danger';
  isLoading?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}

export default function ConfirmModal({
  isOpen,
  title,
  description,
  confirmText = 'Konfirmasi',
  cancelText = 'Batal',
  variant = 'primary',
  isLoading = false,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isLoading) {
        e.preventDefault();
        onCancel();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isLoading, onCancel]);

  const isAlert = variant === 'danger' || variant === 'warning';
  const iconBg = 'rgba(243, 115, 56, 0.12)';
  const iconBorder = 'rgba(243, 115, 56, 0.24)';
  const iconColor = '#F37338';

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="dinail-confirm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          aria-describedby={descriptionId}
          onClick={(e) => {
            e.stopPropagation();
            if (!isLoading) onCancel();
          }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 10050,
            backgroundColor: 'rgba(20, 20, 19, 0.42)',
            backdropFilter: 'blur(4px)',
            WebkitBackdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
            fontFamily: 'var(--font-sans), sans-serif',
          }}
        >
          <motion.div
            key="dinail-confirm-modal-card"
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="w-full max-w-[420px] rounded-2xl bg-white p-6 shadow-2xl"
            style={{
              width: '100%',
              maxWidth: 'min(420px, 92vw)',
              borderRadius: 20,
              backgroundColor: '#FFFFFF',
              border: '1px solid #EAE6E1',
              padding: '28px 24px 24px',
              boxShadow: '0 24px 56px rgba(20, 20, 19, 0.18)',
              boxSizing: 'border-box',
              textAlign: 'center',
            }}
          >
            {/* Icon Badge */}
            <div
              className="bg-[#F37338]/12"
              style={{
                width: 52,
                height: 52,
                borderRadius: '50%',
                backgroundColor: iconBg,
                border: `1px solid ${iconBorder}`,
                color: iconColor,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 16px',
              }}
              aria-hidden="true"
            >
              {isAlert ? (
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
                  <line x1="12" y1="9" x2="12" y2="13" />
                  <line x1="12" y1="17" x2="12.01" y2="17" />
                </svg>
              ) : (
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
              )}
            </div>

            {/* Title & Description */}
            <h3
              id={titleId}
              style={{
                fontSize: 17,
                fontWeight: 600,
                fontStyle: 'normal',
                color: '#141413',
                margin: '0 0 8px',
                letterSpacing: '-0.025em',
                lineHeight: 1.3,
              }}
            >
              {title}
            </h3>
            <p
              id={descriptionId}
              style={{
                fontSize: 13,
                color: '#696969',
                margin: '0 0 24px',
                lineHeight: 1.55,
              }}
            >
              {description}
            </p>

            {/* Action Pills */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 10,
                flexWrap: 'wrap',
              }}
            >
              <button
                type="button"
                onClick={onCancel}
                disabled={isLoading}
                className="btn-secondary rounded-full"
                style={{
                  flex: '1 1 120px',
                  minHeight: 42,
                  padding: '10px 18px',
                  fontSize: 13.5,
                  fontWeight: 600,
                  fontFamily: 'inherit',
                }}
              >
                <span>{cancelText}</span>
              </button>

              <button
                type="button"
                onClick={() => void onConfirm()}
                disabled={isLoading}
                className="btn-primary rounded-full"
                style={{
                  flex: '1 1 130px',
                  minHeight: 42,
                  padding: '10px 20px',
                  fontSize: 13.5,
                  fontWeight: 600,
                  cursor: isLoading ? 'wait' : 'pointer',
                  fontFamily: 'inherit',
                  boxShadow: '0 4px 12px rgba(20, 20, 19, 0.12)',
                }}
              >
                {isLoading && (
                  <span
                    style={{
                      width: 14,
                      height: 14,
                      borderRadius: '50%',
                      border: '2px solid rgba(255, 255, 255, 0.35)',
                      borderTopColor: '#FFFFFF',
                      display: 'inline-block',
                      animation: 'spin 0.7s linear infinite',
                      flexShrink: 0,
                    }}
                    aria-hidden="true"
                  />
                )}
                <span>{isLoading ? 'Memproses...' : confirmText}</span>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
