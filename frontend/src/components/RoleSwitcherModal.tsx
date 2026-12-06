'use client';

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useRole } from '@/context/RoleContext';
import CityCombobox from './CityCombobox';

type AuthModalMode = 'providers' | 'signin' | 'signup' | 'otp' | 'forgot-password';

const OTP_LENGTH = 6;
const OTP_RESEND_SECONDS = 60;

export default function RoleSwitcherModal() {
  const {
    isModalOpen,
    closeModal,
    loginWithGoogle,
    loginWithEmail,
    registerWithEmail,
    verifyEmailOtp,
    resendEmailOtp,
    sendPasswordReset,
  } = useRole();
  const [mode, setMode] = useState<AuthModalMode>('providers');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [otpDigits, setOtpDigits] = useState<string[]>(Array(OTP_LENGTH).fill(''));
  const [otpEmail, setOtpEmail] = useState('');
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const otpInputRefs = useRef<Array<HTMLInputElement | null>>([]);

  const resetModalState = () => {
    setMode('providers');
    setName('');
    setEmail('');
    setPhone('');
    setCity('');
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setShowConfirmPassword(false);
    setResetSent(false);
    setOtpDigits(Array(OTP_LENGTH).fill(''));
    setOtpEmail('');
    setDevOtpHint(null);
    setResendCooldown(0);
    setInfoMessage(null);
    setErrorMessage(null);
    setIsSubmitting(false);
  };

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  useEffect(() => {
    if (mode === 'otp') {
      const timer = setTimeout(() => {
        otpInputRefs.current[0]?.focus();
      }, 120);
      return () => clearTimeout(timer);
    }
  }, [mode]);

  useEffect(() => {
    if (!isModalOpen) {
      const timer = setTimeout(() => {
        resetModalState();
      }, 180);
      return () => clearTimeout(timer);
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        e.preventDefault();
        closeModal();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isModalOpen, closeModal, isSubmitting]);

  const handleGoogleLogin = async () => {
    if (isSubmitting) return;
    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      await loginWithGoogle();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Login Google dibatalkan atau gagal.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenEmailMode = (targetMode: 'signin' | 'signup' | 'forgot-password') => {
    setErrorMessage(null);
    setInfoMessage(null);
    setShowPassword(false);
    setShowConfirmPassword(false);
    setConfirmPassword('');
    setResetSent(false);
    setMode(targetMode);
  };

  const passwordRules = [
    { key: 'length', label: 'Minimal 8 karakter', met: password.length >= 8 },
    { key: 'upper', label: 'Minimal 1 huruf kapital (A-Z)', met: /[A-Z]/.test(password) },
    { key: 'lower', label: 'Minimal 1 huruf kecil (a-z)', met: /[a-z]/.test(password) },
    { key: 'number', label: 'Minimal 1 angka (0-9)', met: /[0-9]/.test(password) },
    { key: 'symbol', label: 'Minimal 1 simbol (!@#$%^&*._-)', met: /[^A-Za-z0-9\s]/.test(password) },
  ];
  const metPasswordRuleCount = passwordRules.filter((r) => r.met).length;
  const isStrongPassword = metPasswordRuleCount === passwordRules.length;
  const isConfirmPasswordMatch = password.length > 0 && confirmPassword === password;

  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setErrorMessage('Mohon masukkan alamat email terlebih dahulu.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMessage('Format alamat email tidak valid.');
      return;
    }

    setErrorMessage(null);
    setInfoMessage(null);
    setIsSubmitting(true);
    try {
      await sendPasswordReset(cleanEmail);
      setResetSent(true);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Gagal mengirim tautan atur ulang kata sandi.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setErrorMessage('Mohon isi email dan kata sandi terlebih dahulu.');
      return;
    }
    if (mode === 'signup') {
      if (!name.trim()) {
        setErrorMessage('Mohon masukkan nama lengkapmu.');
        return;
      }
      const normalizedPhone = phone.replace(/[\s-]/g, '').trim();
      if (!normalizedPhone || !/^(\+?\d{9,15})$/.test(normalizedPhone)) {
        setErrorMessage('Mohon masukkan nomor WhatsApp yang valid (9–15 digit angka).');
        return;
      }
      if (!city.trim()) {
        setErrorMessage('Mohon pilih atau ketik alamat / kotamu.');
        return;
      }
      if (!isStrongPassword) {
        setErrorMessage('Kata sandi belum memenuhi semua kriteria keamanan yang diminta.');
        return;
      }
      if (confirmPassword !== password) {
        setErrorMessage('Konfirmasi kata sandi tidak sama dengan kata sandi.');
        return;
      }
    }

    setErrorMessage(null);
    setInfoMessage(null);
    setIsSubmitting(true);
    try {
      const flowResult =
        mode === 'signup'
          ? await registerWithEmail(name, cleanEmail, password, phone.replace(/[\s-]/g, '').trim(), city.trim())
          : await loginWithEmail(cleanEmail, password);

      if (flowResult.needsOtp) {
        setOtpEmail(flowResult.email);
        setOtpDigits(Array(OTP_LENGTH).fill(''));
        setDevOtpHint(flowResult.devOtp || null);
        setResendCooldown(flowResult.otpError ? 0 : OTP_RESEND_SECONDS);
        if (flowResult.otpError) {
          setErrorMessage(flowResult.otpError);
        }
        setMode('otp');
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Gagal masuk dengan email. Silakan coba lagi.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOtpDigitChange = (index: number, rawValue: string) => {
    const digitsOnly = rawValue.replace(/\D/g, '');
    setErrorMessage(null);

    if (!digitsOnly) {
      setOtpDigits((prev) => {
        const next = [...prev];
        next[index] = '';
        return next;
      });
      return;
    }

    // Handle multi-digit input (e.g. mobile SMS/email autofill or paste)
    if (digitsOnly.length > 1) {
      const pasted = digitsOnly.slice(0, OTP_LENGTH).split('');
      setOtpDigits((prev) => {
        const next = [...prev];
        for (let i = 0; i < OTP_LENGTH; i++) {
          if (i < pasted.length) {
            next[i] = pasted[i];
          }
        }
        return next;
      });
      const targetIdx = Math.min(pasted.length, OTP_LENGTH - 1);
      otpInputRefs.current[targetIdx]?.focus();
      return;
    }

    setOtpDigits((prev) => {
      const next = [...prev];
      next[index] = digitsOnly;
      return next;
    });

    if (index < OTP_LENGTH - 1) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (otpDigits[index]) {
        setOtpDigits((prev) => {
          const next = [...prev];
          next[index] = '';
          return next;
        });
      } else if (index > 0) {
        otpInputRefs.current[index - 1]?.focus();
        setOtpDigits((prev) => {
          const next = [...prev];
          next[index - 1] = '';
          return next;
        });
      }
      e.preventDefault();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < OTP_LENGTH - 1) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pastedText = e.clipboardData.getData('text');
    const digitsOnly = pastedText.replace(/\D/g, '').slice(0, OTP_LENGTH);
    if (!digitsOnly) return;

    setErrorMessage(null);
    const next = Array(OTP_LENGTH).fill('');
    for (let i = 0; i < digitsOnly.length; i++) {
      next[i] = digitsOnly[i];
    }
    setOtpDigits(next);

    const focusIdx = Math.min(digitsOnly.length, OTP_LENGTH - 1);
    otpInputRefs.current[focusIdx]?.focus();
  };

  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const code = otpDigits.join('');
    if (code.length !== OTP_LENGTH) {
      setErrorMessage('Mohon masukkan lengkap 6 digit kode OTP.');
      return;
    }

    setErrorMessage(null);
    setInfoMessage(null);
    setIsSubmitting(true);
    try {
      await verifyEmailOtp(code);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Kode OTP tidak valid. Silakan coba lagi.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    if (isSubmitting || resendCooldown > 0) return;
    setErrorMessage(null);
    setInfoMessage(null);
    setIsSubmitting(true);
    try {
      const res = await resendEmailOtp();
      setDevOtpHint(res.devOtp || null);
      setInfoMessage(res.message);
      setResendCooldown(OTP_RESEND_SECONDS);
      setOtpDigits(Array(OTP_LENGTH).fill(''));
      otpInputRefs.current[0]?.focus();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Gagal mengirim ulang kode OTP.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputStyle: React.CSSProperties = {
    width: '100%',
    height: 48,
    padding: '0 14px',
    borderRadius: 14,
    border: '1px solid #E2DFDA',
    backgroundColor: '#FAF8F6',
    fontSize: 14,
    color: '#141413',
    outline: 'none',
    fontFamily: 'inherit',
    transition: 'border-color 0.18s ease, background-color 0.18s ease',
    boxSizing: 'border-box',
  };

  return (
    <AnimatePresence>
      {isModalOpen && (
        /* 1. Overlay Popup */
        <motion.div
          key="dinail-auth-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Masuk atau Daftar ke dinail.co"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          onClick={() => {
            if (!isSubmitting) closeModal();
          }}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 10000,
            backgroundColor: 'rgba(20, 20, 19, 0.45)',
            backdropFilter: 'blur(6px)',
            WebkitBackdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
            fontFamily: 'var(--font-sans), Montserrat, sans-serif',
          }}
        >
          <style>{`
            .dinail-auth-input:focus {
              border-color: #141413 !important;
              background-color: #FFFFFF !important;
            }
            .dinail-auth-input::placeholder {
              color: #9A948E;
              font-weight: 400;
              letter-spacing: normal !important;
              font-family: var(--font-sans), Montserrat, sans-serif;
            }
            .dinail-auth-circle-btn {
              background-color: #F3F0EE;
              transition: background-color 0.2s ease;
            }
            .dinail-auth-circle-btn:hover:not(:disabled) {
              background-color: #EAE6E1;
            }
            .dinail-auth-eye-btn {
              color: #696969;
              transition: color 0.18s ease;
            }
            .dinail-auth-eye-btn:hover:not(:disabled) {
              color: #141413;
            }
            .dinail-auth-forgot-btn {
              color: #696969;
              transition: color 0.18s ease;
            }
            .dinail-auth-forgot-btn:hover:not(:disabled) {
              color: #F37338;
            }
          `}</style>
          {/* 2. Container Card Popup */}
          <motion.div
            key="dinail-auth-modal-card"
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '32px',
              padding: '32px 28px',
              maxWidth: '420px',
              maxHeight: '90vh',
              overflowY: 'auto',
              width: '100%',
              boxShadow: '0px 24px 48px rgba(0, 0, 0, 0.14)',
              position: 'relative',
              display: 'flex',
              flexDirection: 'column',
              boxSizing: 'border-box',
              fontFamily: 'var(--font-sans), Montserrat, sans-serif',
            }}
          >
            {/* Tombol Tutup (Close Button) */}
            <button
              type="button"
              className="dinail-auth-circle-btn"
              onClick={() => {
                if (!isSubmitting) closeModal();
              }}
              aria-label="Tutup"
              disabled={isSubmitting}
              style={{
                position: 'absolute',
                top: 22,
                right: 22,
                width: 34,
                height: 34,
                borderRadius: '50%',
                border: 'none',
                color: '#141413',
                cursor: isSubmitting ? 'not-allowed' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 0,
              }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>

            {/* Tombol Kembali */}
            {mode !== 'providers' && (
              <button
                type="button"
                className="dinail-auth-circle-btn"
                onClick={() => {
                  setErrorMessage(null);
                  setInfoMessage(null);
                  setShowPassword(false);
                  setShowConfirmPassword(false);
                  setResetSent(false);
                  setMode(mode === 'forgot-password' ? 'signin' : 'providers');
                }}
                disabled={isSubmitting}
                aria-label={mode === 'forgot-password' ? 'Kembali ke halaman masuk' : 'Kembali ke pilihan masuk'}
                style={{
                  position: 'absolute',
                  top: 22,
                  left: 22,
                  width: 34,
                  height: 34,
                  borderRadius: '50%',
                  border: 'none',
                  color: '#141413',
                  cursor: isSubmitting ? 'not-allowed' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: 0,
                }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M19 12H5M12 19l-7-7 7-7" />
                </svg>
              </button>
            )}

            {/* Header / Brand Subtitle */}
            <div style={{ textAlign: 'center', marginBottom: 24, marginTop: 4 }}>
              <h2
                style={{
                  fontSize: '24px',
                  fontWeight: 600,
                  color: '#141413',
                  letterSpacing: '-0.02em',
                  margin: '0 0 6px 0',
                  fontFamily: 'inherit',
                }}
              >
                {mode === 'otp'
                  ? 'Verifikasi OTP'
                  : mode === 'signup'
                    ? 'Buat Akun dinail.co'
                    : 'dinail.co'}
              </h2>
              <p
                style={{
                  fontSize: '14px',
                  color: '#767676',
                  margin: 0,
                  lineHeight: 1.5,
                  fontFamily: 'inherit',
                }}
              >
                {mode === 'otp'
                  ? `Masukkan 6 digit kode verifikasi yang dikirim ke ${otpEmail || email}`
                  : mode === 'forgot-password'
                    ? 'Atur ulang kata sandi akunmu'
                    : mode === 'signin'
                      ? 'Masuk ke akunmu dengan email & kata sandi'
                      : mode === 'signup'
                        ? 'Lengkapi data berikut untuk mulai berkonsultasi.'
                        : 'Masuk untuk menyimpan ukuran kuku & memantau konsultasimu'}
              </p>
            </div>

            {infoMessage && (
              <div
                role="status"
                style={{
                  marginBottom: 14,
                  padding: '10px 14px',
                  borderRadius: 12,
                  backgroundColor: '#ECFDF5',
                  border: '1px solid #A7F3D0',
                  color: '#047857',
                  fontSize: 12.5,
                  fontWeight: 500,
                  lineHeight: 1.45,
                }}
              >
                {infoMessage}
              </div>
            )}

            {errorMessage && (
              <div
                role="alert"
                style={{
                  marginBottom: 16,
                  padding: '10px 14px',
                  borderRadius: 12,
                  backgroundColor: '#FFF1F2',
                  border: '1px solid #FECDD3',
                  color: '#BE123C',
                  fontSize: 12.5,
                  fontWeight: 500,
                  lineHeight: 1.45,
                }}
              >
                {errorMessage}
              </div>
            )}

            {mode === 'providers' ? (
              <>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', width: '100%' }}>
                  {/* Tombol 1: Lanjutkan dengan Google */}
                  <button
                    type="button"
                    onClick={handleGoogleLogin}
                    disabled={isSubmitting}
                    className="btn-secondary w-full rounded-full"
                    style={{
                      height: '50px',
                      backgroundColor: '#FFFFFF',
                      fontWeight: 600,
                      fontSize: '14.5px',
                      letterSpacing: '-0.01em',
                      fontFamily: 'inherit',
                      position: 'relative',
                      width: '100%',
                    }}
                  >
                    <span
                      style={{
                        position: 'absolute',
                        left: '16px',
                        width: '28px',
                        height: '28px',
                        borderRadius: '50%',
                        backgroundColor: '#FFFFFF',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                        <path
                          fill="#4285F4"
                          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                        />
                      </svg>
                    </span>
                    <span>{isSubmitting ? 'Menghubungkan...' : 'Masuk dengan Google'}</span>
                  </button>

                  {/* Tombol 2: Masuk dengan Email */}
                  <button
                    type="button"
                    onClick={() => handleOpenEmailMode('signin')}
                    disabled={isSubmitting}
                    className="btn-primary w-full rounded-full"
                    style={{
                      height: '50px',
                      fontWeight: 600,
                      fontSize: '14.5px',
                      letterSpacing: '-0.01em',
                      fontFamily: 'inherit',
                      position: 'relative',
                      width: '100%',
                    }}
                  >
                    <span
                      style={{
                        position: 'absolute',
                        left: '20px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <svg
                        width="19"
                        height="19"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <rect width="20" height="16" x="2" y="4" rx="3" />
                        <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                      </svg>
                    </span>
                    <span>Masuk dengan Email</span>
                  </button>
                </div>

                {/* Teks Tengah: Belum punya akun? Daftar */}
                <div
                  style={{
                    marginTop: '22px',
                    textAlign: 'center',
                    fontSize: '14px',
                    color: '#767676',
                  }}
                >
                  <span>Belum punya akun? </span>
                  <button
                    type="button"
                    onClick={() => handleOpenEmailMode('signup')}
                    disabled={isSubmitting}
                    style={{
                      background: 'none',
                      border: 'none',
                      padding: 0,
                      color: '#F37338',
                      fontWeight: 600,
                      fontSize: '14px',
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                    }}
                  >
                    Daftar
                  </button>
                </div>
              </>
            ) : mode === 'forgot-password' ? (
              resetSent ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <div
                    role="status"
                    style={{
                      padding: '16px',
                      borderRadius: 16,
                      backgroundColor: '#F3F0EE',
                      border: '1px solid rgba(243, 115, 56, 0.4)',
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 12,
                    }}
                  >
                    <span
                      style={{
                        width: 24,
                        height: 24,
                        borderRadius: '50%',
                        backgroundColor: 'rgba(243, 115, 56, 0.14)',
                        color: '#F37338',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                        marginTop: 1,
                      }}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    </span>
                    <p
                      style={{
                        margin: 0,
                        fontSize: 13.5,
                        color: '#141413',
                        lineHeight: 1.55,
                        fontWeight: 500,
                      }}
                    >
                      Tautan atur ulang kata sandi telah dikirim ke emailmu. Silakan periksa kotak masuk atau folder spam.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleOpenEmailMode('signin')}
                    className="btn-primary w-full rounded-full"
                    style={{
                      width: '100%',
                      height: 50,
                      fontSize: 14.5,
                      fontWeight: 600,
                      fontFamily: 'inherit',
                    }}
                  >
                    <span>Kembali ke Halaman Masuk</span>
                  </button>
                </div>
              ) : (
                <form onSubmit={handleForgotPasswordSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <p
                    style={{
                      margin: '0 0 2px 0',
                      fontSize: 13,
                      color: '#696969',
                      lineHeight: 1.55,
                      textAlign: 'center',
                    }}
                  >
                    Masukkan alamat email yang terdaftar. Kami akan mengirimkan tautan untuk membuat kata sandi baru.
                  </p>

                  <div>
                    <label
                      htmlFor="dinail-auth-reset-email"
                      style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#141413', marginBottom: 6 }}
                    >
                      Email
                    </label>
                    <input
                      id="dinail-auth-reset-email"
                      type="email"
                      className="dinail-auth-input"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="nama@email.com"
                      autoComplete="email"
                      required
                      style={inputStyle}
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="btn-primary w-full rounded-full"
                    style={{
                      marginTop: 4,
                      width: '100%',
                      height: 50,
                      fontSize: 14.5,
                      fontWeight: 600,
                      fontFamily: 'inherit',
                    }}
                  >
                    <span>{isSubmitting ? 'Mengirim...' : 'Kirim Tautan Reset'}</span>
                  </button>
                </form>
              )
            ) : mode === 'otp' ? (
              /* Form Verifikasi 6-Digit OTP (Mendukung Copy-Paste) */
              <form onSubmit={handleOtpSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {devOtpHint && (
                  <div
                    style={{
                      padding: '10px 14px',
                      borderRadius: 12,
                      backgroundColor: '#FFF7ED',
                      border: '1px solid #FED7AA',
                      color: '#9A3412',
                      fontSize: 12.5,
                      textAlign: 'center',
                      lineHeight: 1.45,
                    }}
                  >
                    Mode Dev (email belum disetel) — Kode OTP: <strong style={{ letterSpacing: 2 }}>{devOtpHint}</strong>
                  </div>
                )}

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(6, minmax(0, 1fr))',
                    gap: 8,
                    width: '100%',
                  }}
                >
                  {otpDigits.map((digit, idx) => (
                    <input
                      key={idx}
                      ref={(el) => {
                        otpInputRefs.current[idx] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                      maxLength={OTP_LENGTH}
                      value={digit}
                      onChange={(e) => handleOtpDigitChange(idx, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                      onPaste={handleOtpPaste}
                      aria-label={`Digit OTP ke-${idx + 1}`}
                      disabled={isSubmitting}
                      style={{
                        width: '100%',
                        height: 52,
                        textAlign: 'center',
                        fontSize: 20,
                        fontWeight: 700,
                        borderRadius: 12,
                        border: digit ? '1.5px solid #F37338' : '1.5px solid #E5DFD7',
                        backgroundColor: digit ? '#FFF9F5' : '#FAF8F5',
                        color: '#141413',
                        outline: 'none',
                        fontFamily: 'inherit',
                        transition: 'border-color 0.16s ease, background-color 0.16s ease',
                      }}
                    />
                  ))}
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting || otpDigits.join('').length !== OTP_LENGTH}
                  className="btn-primary w-full rounded-full"
                  style={{
                    marginTop: 2,
                    width: '100%',
                    height: 50,
                    fontSize: 14.5,
                    fontWeight: 600,
                    fontFamily: 'inherit',
                    opacity: otpDigits.join('').length !== OTP_LENGTH && !isSubmitting ? 0.65 : 1,
                  }}
                >
                  <span>{isSubmitting ? 'Memverifikasi...' : 'Verifikasi & Masuk'}</span>
                </button>

                <div style={{ textAlign: 'center', fontSize: 13, color: '#767676' }}>
                  <span>Belum menerima kode? </span>
                  {resendCooldown > 0 ? (
                    <span style={{ color: '#9A948E', fontWeight: 600 }}>
                      Kirim ulang ({resendCooldown}s)
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={handleResendOtp}
                      disabled={isSubmitting}
                      style={{
                        background: 'none',
                        border: 'none',
                        padding: 0,
                        color: '#F37338',
                        fontWeight: 700,
                        fontSize: 13,
                        cursor: 'pointer',
                        fontFamily: 'inherit',
                      }}
                    >
                      Kirim Ulang Kode
                    </button>
                  )}
                </div>
              </form>
            ) : (
              /* Form Email & Password (Sign In / Sign Up) */
              <form onSubmit={handleEmailSubmit} style={{ display: 'flex', flexDirection: 'column', gap: mode === 'signup' ? 12 : 14 }}>
                {mode === 'signup' && (
                  <div>
                    <label
                      htmlFor="dinail-auth-name"
                      style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#141413', marginBottom: 6 }}
                    >
                      Nama Lengkap
                    </label>
                    <input
                      id="dinail-auth-name"
                      type="text"
                      className="dinail-auth-input"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Masukkan nama lengkapmu"
                      autoComplete="name"
                      required
                      style={inputStyle}
                    />
                  </div>
                )}

                <div>
                  <label
                    htmlFor="dinail-auth-email"
                    style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#141413', marginBottom: 6 }}
                  >
                    Email
                  </label>
                  <input
                    id="dinail-auth-email"
                    type="email"
                    className="dinail-auth-input"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@email.com"
                    autoComplete="email"
                    required
                    style={inputStyle}
                  />
                </div>

                {mode === 'signup' && (
                  <>
                    <div>
                      <label
                        htmlFor="dinail-auth-phone"
                        style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#141413', marginBottom: 6 }}
                      >
                        Nomor WhatsApp
                      </label>
                      <input
                        id="dinail-auth-phone"
                        type="tel"
                        inputMode="tel"
                        className="dinail-auth-input"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value.replace(/[^\d+\-\s]/g, ''))}
                        placeholder="Contoh: 081234567890"
                        autoComplete="tel"
                        required
                        style={inputStyle}
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="dinail-auth-city"
                        style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#141413', marginBottom: 6 }}
                      >
                        Alamat / Kota
                      </label>
                      <CityCombobox
                        id="dinail-auth-city"
                        value={city}
                        onChange={setCity}
                        placeholder="Cari atau pilih kota / wilayah"
                        disabled={isSubmitting}
                      />
                    </div>
                  </>
                )}

                <div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginBottom: 6,
                    }}
                  >
                    <label
                      htmlFor="dinail-auth-password"
                      style={{ fontSize: 12, fontWeight: 600, color: '#141413' }}
                    >
                      Kata Sandi
                    </label>
                    {mode === 'signin' && (
                      <button
                        type="button"
                        className="dinail-auth-forgot-btn"
                        onClick={() => handleOpenEmailMode('forgot-password')}
                        disabled={isSubmitting}
                        style={{
                          background: 'none',
                          border: 'none',
                          padding: 0,
                          fontSize: '12.5px',
                          fontWeight: 500,
                          cursor: 'pointer',
                          fontFamily: 'inherit',
                        }}
                      >
                        Lupa kata sandi?
                      </button>
                    )}
                  </div>
                  <div style={{ position: 'relative' }}>
                    <input
                      id="dinail-auth-password"
                      type={showPassword ? 'text' : 'password'}
                      className="dinail-auth-input"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={
                        mode === 'signup'
                          ? 'Masukkan kata sandi (min. 8 karakter)'
                          : 'Masukkan kata sandi'
                      }
                      autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                      required
                      style={{ ...inputStyle, paddingRight: 44 }}
                    />
                    <button
                      type="button"
                      className="dinail-auth-eye-btn"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                      style={{
                        position: 'absolute',
                        right: 12,
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'none',
                        border: 'none',
                        padding: 4,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {showPassword ? (
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                          <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                          <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
                          <line x1="1" y1="1" x2="23" y2="23" />
                        </svg>
                      ) : (
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                      )}
                    </button>
                  </div>

                  {mode === 'signup' && (
                    <div
                      style={{
                        marginTop: 8,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 4,
                      }}
                    >
                      {passwordRules.map((rule) => (
                        <div
                          key={rule.key}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 7,
                            fontSize: 11.5,
                            fontWeight: rule.met ? 500 : 400,
                            color: rule.met ? '#141413' : '#71717A',
                            lineHeight: 1.35,
                          }}
                        >
                          {rule.met ? (
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#F37338" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <polyline points="20 6 9 17 4 12" />
                            </svg>
                          ) : (
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#A1A1AA" strokeWidth="1.8" aria-hidden="true">
                              <circle cx="12" cy="12" r="7" />
                            </svg>
                          )}
                          <span>{rule.label}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {mode === 'signup' && (
                  <div>
                    <label
                      htmlFor="dinail-auth-confirm-password"
                      style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#141413', marginBottom: 6 }}
                    >
                      Konfirmasi Kata Sandi
                    </label>
                    <div style={{ position: 'relative' }}>
                      <input
                        id="dinail-auth-confirm-password"
                        type={showConfirmPassword ? 'text' : 'password'}
                        className="dinail-auth-input"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Ulangi kata sandi"
                        autoComplete="new-password"
                        required
                        style={{ ...inputStyle, paddingRight: 44 }}
                      />
                      <button
                        type="button"
                        className="dinail-auth-eye-btn"
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                        aria-label={
                          showConfirmPassword
                            ? 'Sembunyikan konfirmasi kata sandi'
                            : 'Lihat konfirmasi kata sandi'
                        }
                        style={{
                          position: 'absolute',
                          right: 12,
                          top: '50%',
                          transform: 'translateY(-50%)',
                          background: 'none',
                          border: 'none',
                          padding: 4,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        {showConfirmPassword ? (
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                            <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                            <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
                            <line x1="1" y1="1" x2="23" y2="23" />
                          </svg>
                        ) : (
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                            <circle cx="12" cy="12" r="3" />
                          </svg>
                        )}
                      </button>
                    </div>
                    {confirmPassword.length > 0 && (
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 6,
                          marginTop: 5,
                          fontSize: 11.5,
                          fontWeight: 500,
                          color: isConfirmPasswordMatch ? '#141413' : '#BE123C',
                        }}
                      >
                        {isConfirmPasswordMatch ? (
                          <>
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#F37338" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <polyline points="20 6 9 17 4 12" />
                            </svg>
                            <span>Kata sandi cocok</span>
                          </>
                        ) : (
                          <span>Konfirmasi kata sandi belum cocok</span>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={
                    isSubmitting ||
                    (mode === 'signup' && (!isStrongPassword || !isConfirmPasswordMatch))
                  }
                  className="btn-primary w-full rounded-full"
                  style={{
                    marginTop: 6,
                    width: '100%',
                    height: 50,
                    fontSize: 14.5,
                    fontWeight: 600,
                    fontFamily: 'inherit',
                  }}
                >
                  <span>
                    {isSubmitting
                      ? 'Memproses...'
                      : mode === 'signup'
                        ? 'Daftar'
                        : 'Masuk'}
                  </span>
                </button>

                <div style={{ textAlign: 'center', fontSize: 13, color: '#767676', marginTop: 4 }}>
                  {mode === 'signin' ? (
                    <>
                      <span>Belum punya akun? </span>
                      <button
                        type="button"
                        onClick={() => handleOpenEmailMode('signup')}
                        style={{
                          background: 'none',
                          border: 'none',
                          padding: 0,
                          color: '#F37338',
                          fontWeight: 600,
                          fontSize: 13,
                          cursor: 'pointer',
                          fontFamily: 'inherit',
                        }}
                      >
                        Daftar
                      </button>
                    </>
                  ) : (
                    <>
                      <span>Sudah punya akun? </span>
                      <button
                        type="button"
                        onClick={() => handleOpenEmailMode('signin')}
                        style={{
                          background: 'none',
                          border: 'none',
                          padding: 0,
                          color: '#F37338',
                          fontWeight: 600,
                          fontSize: 13,
                          cursor: 'pointer',
                          fontFamily: 'inherit',
                        }}
                      >
                        Masuk
                      </button>
                    </>
                  )}
                </div>
              </form>
            )}

            {/* Teks Paling Bawah: Syarat & Ketentuan serta Kebijakan Privasi */}
            <div
              style={{
                marginTop: '18px',
                textAlign: 'center',
                fontSize: '12px',
                color: '#767676',
                lineHeight: 1.5,
              }}
            >
              Dengan melanjutkan, kamu menyetujui{' '}
              <span style={{ textDecoration: 'underline', textUnderlineOffset: '3px', color: '#141413' }}>
                Syarat &amp; Ketentuan
              </span>{' '}
              serta{' '}
              <span style={{ textDecoration: 'underline', textUnderlineOffset: '3px', color: '#141413' }}>
                Kebijakan Privasi
              </span>{' '}
              kami.
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
