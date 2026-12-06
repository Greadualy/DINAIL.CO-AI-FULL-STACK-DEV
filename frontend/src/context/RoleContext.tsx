'use client';

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  useCallback,
  ReactNode,
} from 'react';
import { useRouter } from 'next/navigation';
import {
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  signOut,
  onAuthStateChanged,
  User as FirebaseUser,
} from 'firebase/auth';
import { auth, googleProvider } from '@/config/firebase';
import { apiClient } from '@/lib/apiClient';
import { clearLegacyGlobalNailStorage } from '@/services/nailSizeService';

export type UserRole = 'guest' | 'user' | 'customer' | 'admin' | 'owner';

export interface RoleUser {
  role: UserRole;
  name: string;
  email: string;
  photoUrl?: string | null;
  phone?: string | null;
  city?: string | null;
  id?: string;
  savedSizePreset?: string | null;
  savedMeasurements?: unknown;
}

export interface OpenAuthModalOptions {
  redirectAfterLogin?: string;
  onDismissWithoutLogin?: () => void;
}

const generateUserId = (): string => {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `DNL-USR-${num}`;
};

const normalizeDatabaseRole = (rawRole: unknown): Exclude<UserRole, 'guest' | 'user'> => {
  const value = typeof rawRole === 'string' ? rawRole.trim().toLowerCase() : '';
  if (value === 'owner') return 'owner';
  if (value === 'admin') return 'admin';
  return 'customer';
};

const getProfileCacheKey = (identifier?: string | null) => {
  const clean = (identifier || '').trim().toLowerCase();
  return clean ? `dinail_user_profile_${clean}` : null;
};

function saveCachedUserProfile(
  firebaseUid: string | undefined,
  user: { name: string; email: string; phone?: string | null; city?: string | null }
) {
  if (typeof window === 'undefined') return;
  try {
    const payload = JSON.stringify({
      name: user.name,
      email: user.email,
      phone: user.phone ?? '',
      city: user.city ?? '',
    });
    const uidKey = getProfileCacheKey(firebaseUid);
    const emailKey = getProfileCacheKey(user.email);
    if (uidKey) localStorage.setItem(uidKey, payload);
    if (emailKey) localStorage.setItem(emailKey, payload);
  } catch {
    // Abaikan error akses storage
  }
}

function loadCachedUserProfile(
  firebaseUid: string | undefined,
  email?: string | null
): { name?: string; email?: string; phone?: string; city?: string } | null {
  if (typeof window === 'undefined') return null;
  try {
    const uidKey = getProfileCacheKey(firebaseUid);
    const emailKey = getProfileCacheKey(email);
    const raw =
      (uidKey && localStorage.getItem(uidKey)) ||
      (emailKey && localStorage.getItem(emailKey));
    if (!raw) return null;
    return JSON.parse(raw) as { name?: string; email?: string; phone?: string; city?: string };
  } catch {
    return null;
  }
}

/**
 * Bersihkan cache sesi user di localStorage saat tidak ada sesi Firebase aktif.
 */
function clearAuthCache() {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem('dinail_role');
    localStorage.removeItem('dinail_userId');
    localStorage.removeItem('dinail_user_profile');
    clearLegacyGlobalNailStorage();
  } catch {
    // Abaikan error akses storage
  }
}

function mapFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';

  switch (code) {
    case 'auth/invalid-email':
      return 'Format alamat email tidak valid.';
    case 'auth/missing-email':
      return 'Mohon masukkan alamat email terlebih dahulu.';
    case 'auth/user-disabled':
      return 'Akun ini telah dinonaktifkan.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Email atau kata sandi salah. Silakan periksa kembali.';
    case 'auth/email-already-in-use':
      return 'Email ini sudah terdaftar. Silakan masuk menggunakan tombol Masuk.';
    case 'auth/weak-password':
      return 'Kata sandi minimal 6 karakter.';
    case 'auth/too-many-requests':
      return 'Terlalu banyak percobaan gagal. Coba lagi beberapa saat.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Login Google dibatalkan sebelum selesai.';
    case 'auth/network-request-failed':
      return 'Koneksi internet bermasalah. Silakan coba lagi.';
    default: {
      const msg = err instanceof Error && err.message ? err.message : '';
      const axiosCode =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      if (axiosCode === 'ERR_NETWORK' || msg === 'Network Error') {
        return 'Tidak dapat terhubung ke server backend (port 5000). Pastikan server backend sedang berjalan lalu coba lagi.';
      }
      if (axiosCode === 'ECONNABORTED' || msg.toLowerCase().includes('timeout')) {
        return 'Koneksi ke server melebihi batas waktu (timeout). Silakan coba lagi.';
      }
      return msg || 'Terjadi kesalahan saat autentikasi. Silakan coba lagi.';
    }
  }
}

export interface EmailAuthFlowResult {
  needsOtp: boolean;
  email: string;
  devOtp?: string;
  otpError?: string;
}

interface RoleContextType {
  currentUser: RoleUser | null;
  currentRole: UserRole;
  userId: string | null;
  isAuthLoading: boolean;
  loginWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<EmailAuthFlowResult>;
  registerWithEmail: (
    name: string,
    email: string,
    password: string,
    phone?: string,
    city?: string
  ) => Promise<EmailAuthFlowResult>;
  verifyEmailOtp: (otp: string) => Promise<void>;
  resendEmailOtp: () => Promise<{ message: string; devOtp?: string }>;
  updateUserProfile: (updated: { name: string; phone: string; city: string }) => Promise<RoleUser>;
  sendPasswordReset: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  isModalOpen: boolean;
  openModal: (options?: string | OpenAuthModalOptions) => void;
  closeModal: () => void;
}

function requiresOtpVerification(firebaseUser: FirebaseUser): boolean {
  if (firebaseUser.emailVerified) return false;
  const email = (firebaseUser.email || '').toLowerCase();
  if (email.endsWith('@dinail.co')) return false;
  const isPasswordProvider = firebaseUser.providerData.some((p) => p.providerId === 'password');
  const isGoogleProvider = firebaseUser.providerData.some((p) => p.providerId === 'google.com');
  return isPasswordProvider && !isGoogleProvider;
}

const RoleContext = createContext<RoleContextType | undefined>(undefined);

export function RoleProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<RoleUser | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const pendingRedirectRef = useRef<string | null>(null);
  const onDismissRef = useRef<(() => void) | null>(null);
  const pendingRegistrationProfileRef = useRef<{
    email: string;
    name: string;
    phone?: string;
    city?: string;
  } | null>(null);

  // Sync Firebase ID token to Backend Database to obtain authoritative role
  const syncWithBackend = useCallback(
    async (firebaseUser: FirebaseUser, throwOnFailure = false): Promise<RoleUser> => {
      try {
        const idToken = await firebaseUser.getIdToken();
        const pendingReg = pendingRegistrationProfileRef.current;
        const isMatchingPendingReg =
          Boolean(pendingReg) &&
          Boolean(firebaseUser.email) &&
          pendingReg!.email.trim().toLowerCase() === firebaseUser.email!.trim().toLowerCase();
        const cachedProfile = loadCachedUserProfile(firebaseUser.uid, firebaseUser.email);

        const syncPhone =
          (isMatchingPendingReg ? pendingReg?.phone : undefined) ||
          cachedProfile?.phone ||
          undefined;
        const syncCity =
          (isMatchingPendingReg ? pendingReg?.city : undefined) ||
          cachedProfile?.city ||
          undefined;

        const { data, status } = await apiClient.post(
          '/api/v1/auth/sync',
          {
            name: (isMatchingPendingReg ? pendingReg?.name : undefined) || firebaseUser.displayName,
            photoUrl: firebaseUser.photoURL,
            email: firebaseUser.email,
            ...(syncPhone ? { phone: syncPhone } : {}),
            ...(syncCity ? { city: syncCity } : {}),
          },
          {
            headers: {
              Authorization: `Bearer ${idToken}`,
            },
          }
        );

        if (isMatchingPendingReg) {
          pendingRegistrationProfileRef.current = null;
        }

        if (status >= 200 && status < 300 && data.success && data.data) {
          const dbUser = data.data;
          const role = normalizeDatabaseRole(dbUser.role);
          const mappedUser: RoleUser = {
            role,
            name: dbUser.name || firebaseUser.displayName || 'Customer',
            email: dbUser.email || firebaseUser.email || '',
            photoUrl: dbUser.photoUrl || firebaseUser.photoURL,
            phone: dbUser.phone ?? null,
            city: dbUser.city ?? null,
            id: dbUser.id,
            savedSizePreset: dbUser.savedSizePreset,
            savedMeasurements: dbUser.savedMeasurements,
          };
          setCurrentUser(mappedUser);
          saveCachedUserProfile(firebaseUser.uid, mappedUser);
          const uid = dbUser.id
            ? `DNL-USR-${String(dbUser.id).substring(0, 4).toUpperCase()}`
            : generateUserId();
          setUserId(uid);
          localStorage.setItem('dinail_userId', uid);
          return mappedUser;
        } else {
          throw new Error(data.message || 'Gagal sinkronisasi data dengan backend.');
        }
      } catch (error) {
        if (throwOnFailure) {
          throw error;
        }
        console.warn('[RoleContext] Backend sync unavailable, defaulting to customer role:', error);
        // Never elevate role when backend database verification is unavailable
        const cached = loadCachedUserProfile(firebaseUser.uid, firebaseUser.email);
        const fallbackUser: RoleUser = {
          role: 'customer',
          name: cached?.name || firebaseUser.displayName || 'Customer',
          email: firebaseUser.email || cached?.email || '',
          photoUrl: firebaseUser.photoURL,
          phone: cached?.phone || null,
          city: cached?.city || null,
        };
        setCurrentUser(fallbackUser);
        const existing = localStorage.getItem('dinail_userId');
        const uid = existing || generateUserId();
        if (!existing) localStorage.setItem('dinail_userId', uid);
        setUserId(uid);
        return fallbackUser;
      }
    }, []);

  useEffect(() => {
    let isMounted = true;

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      try {
        if (firebaseUser) {
          if (requiresOtpVerification(firebaseUser)) {
            if (isMounted) {
              setCurrentUser(null);
              setUserId(null);
            }
          } else {
            await syncWithBackend(firebaseUser);
          }
        } else {
          clearAuthCache();
          if (isMounted) {
            setCurrentUser(null);
            setUserId(null);
          }
        }
      } finally {
        if (isMounted) {
          setIsAuthLoading(false);
        }
      }
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [syncWithBackend]);

  const completeLoginSuccess = useCallback(
    (syncedUser?: RoleUser) => {
      const target = pendingRedirectRef.current;
      pendingRedirectRef.current = null;
      onDismissRef.current = null;
      setIsModalOpen(false);

      const resolvedRole = syncedUser?.role?.toLowerCase();
      if (resolvedRole === 'owner') {
        router.replace('/owner');
        return;
      }
      if (resolvedRole === 'admin') {
        router.replace('/admin');
        return;
      }

      if (target) {
        router.push(target);
      }
    },
    [router]
  );

  const loginWithGoogle = useCallback(async () => {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      if (result.user) {
        const syncedUser = await syncWithBackend(result.user, true);
        completeLoginSuccess(syncedUser);
      }
    } catch (error: unknown) {
      throw new Error(mapFirebaseAuthError(error));
    }
  }, [syncWithBackend, completeLoginSuccess]);

  const loginWithEmail = useCallback(
    async (email: string, password: string): Promise<EmailAuthFlowResult> => {
      try {
        const result = await signInWithEmailAndPassword(auth, email.trim(), password);
        if (result.user) {
          if (requiresOtpVerification(result.user)) {
            const idToken = await result.user.getIdToken();
            const { data } = await apiClient.post(
              '/api/v1/auth/send-otp',
              {
                email: result.user.email || email.trim(),
                name: result.user.displayName || undefined,
              },
              {
                headers: { Authorization: `Bearer ${idToken}` },
              }
            );
            return {
              needsOtp: true,
              email: result.user.email || email.trim(),
              devOtp: data?.devOtp,
            };
          }
          const syncedUser = await syncWithBackend(result.user, true);
          completeLoginSuccess(syncedUser);
        }
        return { needsOtp: false, email: email.trim() };
      } catch (error: unknown) {
        const apiMessage =
          typeof error === 'object' &&
          error !== null &&
          'response' in error &&
          (error as { response?: { data?: { message?: string } } }).response?.data?.message;
        if (apiMessage) throw new Error(apiMessage);
        throw new Error(mapFirebaseAuthError(error));
      }
    },
    [syncWithBackend, completeLoginSuccess]
  );

  const registerWithEmail = useCallback(
    async (
      name: string,
      email: string,
      password: string,
      phone?: string,
      city?: string
    ): Promise<EmailAuthFlowResult> => {
      try {
        const cleanEmail = email.trim();
        const cleanName = name.trim();
        const cleanPhone = (phone || '').trim();
        const cleanCity = (city || '').trim();
        const result = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        if (result.user) {
          if (cleanName) {
            await updateProfile(result.user, { displayName: cleanName });
          }
          pendingRegistrationProfileRef.current = {
            email: cleanEmail,
            name: cleanName,
            phone: cleanPhone || undefined,
            city: cleanCity || undefined,
          };
          saveCachedUserProfile(result.user.uid, {
            name: cleanName || 'Customer',
            email: cleanEmail,
            phone: cleanPhone,
            city: cleanCity,
          });
          const idToken = await result.user.getIdToken(true);
          try {
            const { data } = await apiClient.post(
              '/api/v1/auth/send-otp',
              {
                name: cleanName || undefined,
                email: cleanEmail,
              },
              {
                headers: { Authorization: `Bearer ${idToken}` },
              }
            );
            return {
              needsOtp: true,
              email: cleanEmail,
              devOtp: data?.devOtp,
            };
          } catch (otpErr: unknown) {
            const otpApiMessage =
              typeof otpErr === 'object' &&
              otpErr !== null &&
              'response' in otpErr &&
              (otpErr as { response?: { data?: { message?: string } } }).response?.data?.message;
            return {
              needsOtp: true,
              email: cleanEmail,
              otpError:
                otpApiMessage ||
                `Akun sudah dibuat, tetapi gagal mengirim OTP: ${mapFirebaseAuthError(otpErr)}`,
            };
          }
        }
        return { needsOtp: false, email: cleanEmail };
      } catch (error: unknown) {
        const apiMessage =
          typeof error === 'object' &&
          error !== null &&
          'response' in error &&
          (error as { response?: { data?: { message?: string } } }).response?.data?.message;
        if (apiMessage) throw new Error(apiMessage);
        throw new Error(mapFirebaseAuthError(error));
      }
    },
    []
  );

  const verifyEmailOtp = useCallback(
    async (otp: string) => {
      const user = auth.currentUser;
      if (!user) {
        throw new Error('Sesi pendaftaran tidak ditemukan. Silakan daftar atau masuk ulang.');
      }
      try {
        const idToken = await user.getIdToken();
        await apiClient.post(
          '/api/v1/auth/verify-otp',
          { otp },
          {
            headers: { Authorization: `Bearer ${idToken}` },
          }
        );
        await user.reload();
        await user.getIdToken(true);
        const syncedUser = await syncWithBackend(user, true);
        completeLoginSuccess(syncedUser);
      } catch (error: unknown) {
        const apiMessage =
          typeof error === 'object' &&
          error !== null &&
          'response' in error &&
          (error as { response?: { data?: { message?: string } } }).response?.data?.message;
        if (apiMessage) throw new Error(apiMessage);
        throw new Error(mapFirebaseAuthError(error));
      }
    },
    [syncWithBackend, completeLoginSuccess]
  );

  const resendEmailOtp = useCallback(async (): Promise<{ message: string; devOtp?: string }> => {
    const user = auth.currentUser;
    if (!user) {
      throw new Error('Sesi pendaftaran tidak ditemukan. Silakan masuk ulang.');
    }
    try {
      const idToken = await user.getIdToken();
      const { data } = await apiClient.post(
        '/api/v1/auth/send-otp',
        {
          email: user.email || undefined,
          name: user.displayName || undefined,
        },
        {
          headers: { Authorization: `Bearer ${idToken}` },
        }
      );
      return {
        message: data?.message || 'Kode OTP baru telah dikirim.',
        devOtp: data?.devOtp,
      };
    } catch (error: unknown) {
      const apiMessage =
        typeof error === 'object' &&
        error !== null &&
        'response' in error &&
        (error as { response?: { data?: { message?: string } } }).response?.data?.message;
      if (apiMessage) throw new Error(apiMessage);
      throw new Error('Gagal mengirim ulang kode OTP. Silakan coba lagi.');
    }
  }, []);

  const updateUserProfile = useCallback(
    async (updated: { name: string; phone: string; city: string }): Promise<RoleUser> => {
      const user = auth.currentUser;
      if (!user) {
        throw new Error('Sesi login tidak ditemukan. Silakan masuk kembali.');
      }

      const cleanName = updated.name.trim();
      const cleanPhone = updated.phone.trim();
      const cleanCity = updated.city.trim();

      if (!cleanName) {
        throw new Error('Nama lengkap wajib diisi.');
      }

      try {
        const idToken = await user.getIdToken();
        const { data, status } = await apiClient.put(
          '/api/v1/auth/profile',
          {
            name: cleanName,
            phone: cleanPhone || null,
            city: cleanCity || null,
          },
          {
            headers: {
              Authorization: `Bearer ${idToken}`,
            },
          }
        );

        if (!(status >= 200 && status < 300 && data?.success && data?.data)) {
          throw new Error(data?.message || 'Gagal memperbarui profil.');
        }

        try {
          if (user.displayName !== cleanName) {
            await updateProfile(user, { displayName: cleanName });
          }
        } catch (fbErr) {
          console.warn('[RoleContext] Failed to update Firebase displayName:', fbErr);
        }

        const dbUser = data.data;
        const nextUser: RoleUser = {
          role: normalizeDatabaseRole(dbUser.role ?? currentUser?.role),
          name: dbUser.name || cleanName,
          email: dbUser.email || user.email || currentUser?.email || '',
          photoUrl: dbUser.photoUrl ?? currentUser?.photoUrl ?? user.photoURL,
          phone: dbUser.phone ?? null,
          city: dbUser.city ?? null,
          id: dbUser.id ?? currentUser?.id,
          savedSizePreset: dbUser.savedSizePreset ?? currentUser?.savedSizePreset,
          savedMeasurements: dbUser.savedMeasurements ?? currentUser?.savedMeasurements,
        };

        setCurrentUser(nextUser);
        saveCachedUserProfile(user.uid, nextUser);
        return nextUser;
      } catch (error: unknown) {
        const apiMessage =
          typeof error === 'object' &&
          error !== null &&
          'response' in error &&
          (error as { response?: { data?: { message?: string } } }).response?.data?.message;
        if (apiMessage) throw new Error(apiMessage);
        throw new Error(
          error instanceof Error && error.message
            ? error.message
            : 'Gagal memperbarui profil. Silakan coba lagi.'
        );
      }
    },
    [currentUser]
  );

  const sendPasswordReset = useCallback(async (email: string) => {
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      throw new Error('Mohon masukkan alamat email terlebih dahulu.');
    }
    try {
      await apiClient.post('/api/v1/auth/forgot-password', { email: cleanEmail });
    } catch (error: unknown) {
      const apiMessage =
        typeof error === 'object' &&
        error !== null &&
        'response' in error &&
        (error as { response?: { data?: { message?: string } } }).response?.data?.message;
      if (apiMessage) throw new Error(apiMessage);
      throw new Error(mapFirebaseAuthError(error));
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await signOut(auth);
    } catch (err) {
      console.error('SignOut error:', err);
    }
    setCurrentUser(null);
    setUserId(null);
    clearAuthCache();
  }, []);

  const openModal = useCallback((options?: string | OpenAuthModalOptions) => {
    if (typeof options === 'string') {
      pendingRedirectRef.current = options;
      onDismissRef.current = null;
    } else if (options && typeof options === 'object') {
      pendingRedirectRef.current = options.redirectAfterLogin ?? null;
      onDismissRef.current = options.onDismissWithoutLogin ?? null;
    } else {
      pendingRedirectRef.current = null;
      onDismissRef.current = null;
    }
    setIsModalOpen(true);
  }, []);

  const closeModal = useCallback(() => {
    setIsModalOpen(false);
    const dismissCallback = onDismissRef.current;
    pendingRedirectRef.current = null;
    onDismissRef.current = null;
    if (dismissCallback) {
      dismissCallback();
    }
  }, []);

  return (
    <RoleContext.Provider
      value={{
        currentUser,
        currentRole: currentUser?.role ?? 'guest',
        userId,
        isAuthLoading,
        loginWithGoogle,
        loginWithEmail,
        registerWithEmail,
        verifyEmailOtp,
        resendEmailOtp,
        updateUserProfile,
        sendPasswordReset,
        logout,
        isModalOpen,
        openModal,
        closeModal,
      }}
    >
      {children}
    </RoleContext.Provider>
  );
}

export function useRole() {
  const ctx = useContext(RoleContext);
  if (!ctx) throw new Error('useRole must be used inside RoleProvider');
  return ctx;
}

export function useAuthModal() {
  const { isModalOpen, openModal, closeModal, currentUser, isAuthLoading } = useRole();
  return { isModalOpen, openModal, closeModal, currentUser, isAuthLoading };
}