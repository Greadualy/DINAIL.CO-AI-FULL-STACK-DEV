'use client';

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useRole } from '@/context/RoleContext';

type AuthModalMode = 'providers' | 'signin' | 'signup' | 'otp';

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
  } = useRole();
  const [mode, setMode] = useState<AuthModalMode>('providers');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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
    setPassword('');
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

  const handleOpenEmailMode = (targetMode: 'signin' | 'signup') => {
    setErrorMessage(null);
    setMode(targetMode);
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
      if (password.length < 6) {
        setErrorMessage('Kata sandi minimal 6 karakter.');
        return;
      }
    }

    setErrorMessage(null);
    setInfoMessage(null);
    setIsSubmitting(true);
    try {
      const flowResult =
        mode === 'signup'
          ? await registerWithEmail(name, cleanEmail, password)
          : await loginWithEmail(cleanEmail, password);

      if (flowResult.needsOtp) {
        setOtpEmail(flowResult.email);
        setOtpDigits(Array(OTP_LENGTH).fill(''));
        setDevOtpHint(flowResult.devOtp || null);
        setResendCooldown(OTP_RESEND_SECONDS);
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
    height: 46,
    padding: '0 14px',
    borderRadius: 12,
    border: '1.5px solid #E5DFD7',
    backgroundColor: '#FAF8F5',
    fontSize: 14,
    color: '#141413',
    outline: 'none',
    fontFamily: 'inherit',
    transition: 'border-color 0.16s ease, background-color 0.16s ease',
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
          }}
        >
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
              width: '100%',
              boxShadow: '0px 24px 48px rgba(0, 0, 0, 0.14)',
              position: 'relative',
              display: 'flex',
              flexDirection: 'column',
              boxSizing: 'border-box',
            }}
          >
            {/* Tombol Tutup Silang (Close Button) */}
            <button
              type="button"
              onClick={() => {
                if (!isSubmitting) closeModal();
              }}
              aria-label="Tutup"
              disabled={isSubmitting}
              style={{
                position: 'absolute',
                top: 22,
                right: 22,
                width: 32,
                height: 32,
                borderRadius: '50%',
                border: 'none',
                backgroundColor: '#F3F0EE',
                color: '#141413',
                cursor: isSubmitting ? 'not-allowed' : 'pointer',
                fontSize: 18,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'opacity 0.2s, transform 0.15s',
              }}
              onMouseEnter={(e) => {
                if (!isSubmitting) {
                  e.currentTarget.style.opacity = '0.75';
                  e.currentTarget.style.transform = 'scale(1.06)';
                }
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.opacity = '1';
                e.currentTarget.style.transform = 'scale(1)';
              }}
            >
              &times;
            </button>

            {/* Tombol Kembali (Saat di form Email) */}
            {mode !== 'providers' && (
              <button
                type="button"
                onClick={() => {
                  setErrorMessage(null);
                  setMode('providers');
                }}
                disabled={isSubmitting}
                aria-label="Kembali ke pilihan masuk"
                style={{
                  position: 'absolute',
                  top: 22,
                  left: 22,
                  width: 32,
                  height: 32,
                  borderRadius: '50%',
                  border: 'none',
                  backgroundColor: '#F3F0EE',
                  color: '#141413',
                  cursor: isSubmitting ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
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
                }}
              >
                {mode === 'otp' ? 'OTP Verification' : 'dinail.co'}
              </h2>
              <p
                style={{
                  fontSize: '14px',
                  color: '#767676',
                  margin: 0,
                  lineHeight: 1.5,
                }}
              >
                {mode === 'otp'
                  ? `Masukkan 6 digit kode verifikasi yang dikirim ke ${otpEmail || email}`
                  : mode === 'signin'
                    ? 'Masuk ke akunmu dengan email & kata sandi'
                    : mode === 'signup'
                      ? 'Buat akun baru menggunakan email'
                      : 'Masuk untuk menyimpan ukuran kuku & konsultasimu'}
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
                  {/* Tombol 1: Continue with Google */}
                  <button
                    type="button"
                    onClick={handleGoogleLogin}
                    disabled={isSubmitting}
                    style={{
                      height: '54px',
                      borderRadius: '16px',
                      backgroundColor: '#FFFFFF',
                      color: '#141413',
                      fontWeight: 600,
                      fontSize: '15px',
                      border: '1.5px solid #E5E5E5',
                      cursor: isSubmitting ? 'wait' : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      position: 'relative',
                      width: '100%',
                      letterSpacing: '-0.01em',
                      opacity: isSubmitting ? 0.7 : 1,
                      transition: 'background-color 0.2s ease, transform 0.15s ease',
                    }}
                    onMouseEnter={(e) => {
                      if (!isSubmitting) {
                        e.currentTarget.style.backgroundColor = '#F9F9F9';
                        e.currentTarget.style.transform = 'translateY(-1px)';
                      }
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor = '#FFFFFF';
                      e.currentTarget.style.transform = 'translateY(0)';
                    }}
                  >
                    <span
                      style={{
                        position: 'absolute',
                        left: '20px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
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
                    <span>{isSubmitting ? 'Menghubungkan...' : 'Continue with Google'}</span>
                  </button>

                  {/* Tombol 2: Continue with Email -> Form Daftar / Masuk Email */}
                  <button
                    type="button"
                    onClick={() => handleOpenEmailMode('signup')}
                    disabled={isSubmitting}
                    style={{
                      height: '54px',
                      borderRadius: '16px',
                      backgroundColor: '#141413',
                      color: '#FFFFFF',
                      fontWeight: 600,
                      fontSize: '15px',
                      border: '1.5px solid #141413',
                      cursor: isSubmitting ? 'wait' : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      position: 'relative',
                      width: '100%',
                      letterSpacing: '-0.01em',
                      transition: 'opacity 0.2s ease, transform 0.15s ease',
                    }}
                    onMouseEnter={(e) => {
                      if (!isSubmitting) {
                        e.currentTarget.style.opacity = '0.9';
                        e.currentTarget.style.transform = 'translateY(-1px)';
                      }
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.opacity = '1';
                      e.currentTarget.style.transform = 'translateY(0)';
                    }}
                  >
                    <span
                      style={{
                        position: 'absolute',
                        left: '20px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <svg
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="#FFFFFF"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <rect width="20" height="16" x="2" y="4" rx="3" />
                        <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                      </svg>
                    </span>
                    <span>Continue with Email</span>
                  </button>
                </div>

                {/* Teks Tengah: Already a member? Log In */}
                <div
                  style={{
                    marginTop: '22px',
                    textAlign: 'center',
                    fontSize: '14px',
                    color: '#767676',
                  }}
                >
                  <span>Already a member? </span>
                  <button
                    type="button"
                    onClick={() => handleOpenEmailMode('signin')}
                    disabled={isSubmitting}
                    style={{
                      background: 'none',
                      border: 'none',
                      padding: 0,
                      color: '#F37338',
                      fontWeight: 700,
                      fontSize: '14px',
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                    }}
                  >
                    Log In
                  </button>
                </div>
              </>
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
                    height: 48,
                    fontSize: 14,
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
              <form onSubmit={handleEmailSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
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
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@email.com"
                    autoComplete="email"
                    required
                    style={inputStyle}
                  />
                </div>

                <div>
                  <label
                    htmlFor="dinail-auth-password"
                    style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#141413', marginBottom: 6 }}
                  >
                    Kata Sandi
                  </label>
                  <input
                    id="dinail-auth-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'signup' ? 'Minimal 6 karakter' : 'Masukkan kata sandi'}
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    required
                    style={inputStyle}
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="btn-primary w-full rounded-full"
                  style={{
                    marginTop: 6,
                    width: '100%',
                    height: 48,
                    fontSize: 14,
                    fontWeight: 600,
                    fontFamily: 'inherit',
                  }}
                >
                  <span>
                    {isSubmitting
                      ? 'Memproses...'
                      : mode === 'signup'
                        ? 'Daftar & Masuk'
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
                          fontWeight: 700,
                          fontSize: 13,
                          cursor: 'pointer',
                          fontFamily: 'inherit',
                        }}
                      >
                        Daftar dengan Email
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
                          fontWeight: 700,
                          fontSize: 13,
                          cursor: 'pointer',
                          fontFamily: 'inherit',
                        }}
                      >
                        Log In
                      </button>
                    </>
                  )}
                </div>
              </form>
            )}

            {/* Teks Paling Bawah: Terms and Privacy */}
            <div
              style={{
                marginTop: '18px',
                textAlign: 'center',
                fontSize: '12.5px',
                color: '#767676',
                lineHeight: 1.45,
              }}
            >
              By continuing you agree to our Terms and Privacy
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
