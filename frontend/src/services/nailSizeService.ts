import { apiClient } from '@/lib/apiClient';
import type {
  NailAIAnalysisResult,
  NailMeasurementMethod,
  NailMeasurements,
  NailSizeData,
} from '@/types';

const LEGACY_GLOBAL_NAIL_SIZE_KEY = 'dinail_nail_sizes';
const LEGACY_GLOBAL_NAIL_PHOTOS_KEY = 'dinail_nail_photos';

export function getNailSizeStorageKey(userId?: string | null): string | null {
  const clean = (userId || '').trim();
  return clean ? `dinail_nail_sizes_${clean}` : null;
}

export function getNailPhotosStorageKey(userId?: string | null): string | null {
  const clean = (userId || '').trim();
  return clean ? `dinail_nail_photos_${clean}` : null;
}

/**
 * Menghapus key penyimpanan global lama (tanpa ID user) agar sisa cache lama
 * tidak pernah bocor antar akun.
 */
export function clearLegacyGlobalNailStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(LEGACY_GLOBAL_NAIL_SIZE_KEY);
    localStorage.removeItem(LEGACY_GLOBAL_NAIL_PHOTOS_KEY);
  } catch {
    // Ignore storage access errors
  }
}

/**
 * Mengompres gambar menggunakan HTML5 <canvas> (maks lebar 600px, JPEG kualitas 0.7)
 * agar ringan dan aman disimpan di localStorage tanpa QuotaExceededError.
 */
export function compressImageToDataUrl(
  file: File,
  maxWidth = 600,
  quality = 0.7
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined') {
      reject(new Error('Image compression requires a browser environment.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = (event) => {
      const rawDataUrl = event.target?.result as string;
      if (!rawDataUrl) {
        reject(new Error('Data gambar kosong.'));
        return;
      }

      const img = new window.Image();
      img.onerror = () => resolve(rawDataUrl);
      img.onload = () => {
        try {
          const scale = img.width > maxWidth ? maxWidth / img.width : 1;
          const targetWidth = Math.max(1, Math.round(img.width * scale));
          const targetHeight = Math.max(1, Math.round(img.height * scale));

          const canvas = document.createElement('canvas');
          canvas.width = targetWidth;
          canvas.height = targetHeight;

          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(rawDataUrl);
            return;
          }

          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, targetWidth, targetHeight);
          ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

          const compressed = canvas.toDataURL('image/jpeg', quality);
          resolve(compressed || rawDataUrl);
        } catch {
          resolve(rawDataUrl);
        }
      };
      img.src = rawDataUrl;
    };

    reader.readAsDataURL(file);
  });
}

export function getNailSizeData(userId?: string | null): NailSizeData | null {
  if (typeof window === 'undefined') return null;
  clearLegacyGlobalNailStorage();
  const key = getNailSizeStorageKey(userId);
  if (!key) return null;
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw) as NailSizeData;
      if (parsed && parsed.leftHand) {
        return parsed;
      }
    }
  } catch {
    // Ignore corrupt localStorage entry
  }
  return null;
}

export function saveNailSizeData(data: NailSizeData, userId?: string | null): void {
  if (typeof window === 'undefined') return;
  clearLegacyGlobalNailStorage();
  const key = getNailSizeStorageKey(userId);
  if (!key) return;
  const payload = JSON.stringify(data);
  try {
    localStorage.setItem(key, payload);
  } catch (err) {
    console.warn('[nailSizeService] Gagal menyimpan ke storage:', err);
  }
}

function isValidFingerSet(hand?: Partial<NailMeasurements> | null): hand is NailMeasurements {
  if (!hand) return false;
  return (
    typeof hand.thumb === 'number' &&
    Number.isFinite(hand.thumb) &&
    hand.thumb > 0 &&
    typeof hand.index === 'number' &&
    Number.isFinite(hand.index) &&
    hand.index > 0 &&
    typeof hand.middle === 'number' &&
    Number.isFinite(hand.middle) &&
    hand.middle > 0 &&
    typeof hand.ring === 'number' &&
    Number.isFinite(hand.ring) &&
    hand.ring > 0 &&
    typeof hand.pinky === 'number' &&
    Number.isFinite(hand.pinky) &&
    hand.pinky > 0
  );
}

/**
 * Mengembalikan true selama kelima jari memiliki angka milimeter valid (> 0),
 * baik dari input manual/preset maupun dari foto AI (foto koin bersifat opsional).
 */
export function hasValidNailMeasurements(data?: NailSizeData | null): boolean {
  if (!data || !isValidFingerSet(data.leftHand)) return false;
  if (!data.syncHands && data.rightHand && !isValidFingerSet(data.rightHand)) {
    return false;
  }
  return true;
}

export function inferMeasurementMethod(data?: NailSizeData | null): NailMeasurementMethod {
  if (
    data?.fourFingersPhotoUrl ||
    data?.thumbPhotoUrl ||
    data?.photoUrl ||
    data?.lastAiResult?.success
  ) {
    return 'ai_photo';
  }
  return 'manual';
}

export function formatNailFingerDetail(
  leftHand: NailMeasurements,
  rightHand?: NailMeasurements,
  syncHands = true
): string {
  const formatHand = (h: NailMeasurements) =>
    `Jempol: ${h.thumb}mm • Telunjuk: ${h.index}mm • Tengah: ${h.middle}mm • Manis: ${h.ring}mm • Kelingking: ${h.pinky}mm`;

  const leftText = formatHand(leftHand);
  if (syncHands || !rightHand) return leftText;
  const rightText = formatHand(rightHand);
  if (leftText === rightText) return leftText;
  return `Kiri (${leftText}) | Kanan (${rightText})`;
}

export function buildNailSizeFromBackend(
  savedSizePreset?: string | null,
  savedMeasurements?: unknown
): NailSizeData | null {
  if (!savedMeasurements || typeof savedMeasurements !== 'object') return null;
  const raw = savedMeasurements as {
    leftHand?: Partial<NailMeasurements>;
    rightHand?: Partial<NailMeasurements>;
    updatedAt?: string;
    confidenceScore?: number;
  };
  if (!isValidFingerSet(raw.leftHand)) return null;
  const rightHand = isValidFingerSet(raw.rightHand) ? raw.rightHand : raw.leftHand;
  const presetRaw = (savedSizePreset || 'M').trim();
  const preset =
    presetRaw === 'XS' || presetRaw === 'S' || presetRaw === 'M' || presetRaw === 'L' || presetRaw === 'Custom'
      ? presetRaw
      : 'Custom';

  return {
    preset,
    leftHand: raw.leftHand,
    rightHand,
    syncHands: JSON.stringify(raw.leftHand) === JSON.stringify(rightHand),
    photoUrl: null,
    aiConfidenceScore: raw.confidenceScore,
    updatedAt: raw.updatedAt,
  };
}

export function formatNailSizeSummary(data: NailSizeData): string {
  const { preset, leftHand, rightHand } = data;
  const leftStr = `${leftHand.thumb}-${leftHand.index}-${leftHand.middle}-${leftHand.ring}-${leftHand.pinky} mm`;
  const rightStr = `${rightHand.thumb}-${rightHand.index}-${rightHand.middle}-${rightHand.ring}-${rightHand.pinky} mm`;

  if (preset !== 'Custom') {
    return `Size ${preset} (${leftStr})`;
  }
  if (leftStr === rightStr) {
    return `Custom (${leftStr})`;
  }
  return `Custom (Kiri: ${leftStr} · Kanan: ${rightStr})`;
}

async function toImageDataUrl(input: File | string): Promise<string> {
  if (typeof input === 'string') {
    return input;
  }
  return compressImageToDataUrl(input, 1200, 0.85);
}

// API Endpoint: POST /api/v1/ai/analyze-nails
export async function analyzeNailPhotos(
  fourFingers: File | string,
  thumb: File | string,
  coin = '500'
): Promise<NailAIAnalysisResult> {
  if (!fourFingers || !thumb) {
    return {
      success: false,
      recommendedPreset: 'Kustom',
      measurements: { thumb: 0, index: 0, middle: 0, ring: 0, pinky: 0 },
      errorMessage:
        'Kedua foto (4 jari dan ibu jari) wajib diunggah agar AI dapat mengukur kelima kuku dengan akurat.',
    };
  }

  const isValidImageInput = (input: File | string): boolean => {
    if (typeof input === 'string') {
      return input.trim().length > 0;
    }
    return input.type.startsWith('image/');
  };

  if (!isValidImageInput(fourFingers) || !isValidImageInput(thumb)) {
    return {
      success: false,
      recommendedPreset: 'Kustom',
      measurements: { thumb: 0, index: 0, middle: 0, ring: 0, pinky: 0 },
      errorMessage:
        'Format file tidak didukung. Pastikan kedua file yang diunggah berupa gambar (JPG, PNG, atau WEBP).',
    };
  }

  try {
    const [fourFingersData, thumbData] = await Promise.all([
      toImageDataUrl(fourFingers),
      toImageDataUrl(thumb),
    ]);

    const response = await apiClient.post('/api/v1/ai/analyze-nails', {
      fourFingers: fourFingersData,
      thumb: thumbData,
      coin: String(coin || '500'),
    });

    const result = response.data;
    if (result.success === false) {
      return {
        success: false,
        recommendedPreset: 'Kustom',
        measurements: { thumb: 0, index: 0, middle: 0, ring: 0, pinky: 0 },
        errorMessage: result.errorMessage || 'Foto tidak memenuhi standar kualitas AI.',
      };
    }

    return {
      success: true,
      recommendedPreset: (result.recommendedPreset as NailAIAnalysisResult['recommendedPreset']) || 'M',
      measurements: result.measurements || {
        thumb: 16,
        index: 12,
        middle: 13,
        ring: 12,
        pinky: 9,
      },
      confidenceScore: result.confidenceScore ?? 95,
    };
  } catch (error: unknown) {
    console.warn('[nailSizeService] Backend AI endpoint unavailable:', error);
    const apiMessage =
      typeof error === 'object' &&
      error !== null &&
      'response' in error &&
      (error as { response?: { data?: { message?: string; errorMessage?: string } } }).response?.data;
    const resolvedMessage =
      (apiMessage && (apiMessage.errorMessage || apiMessage.message)) ||
      'Layanan AI pengukuran kuku sedang tidak tersedia atau offline. Silakan coba lagi nanti atau isi ukuran secara manual.';

    return {
      success: false,
      recommendedPreset: 'Kustom',
      measurements: { thumb: 0, index: 0, middle: 0, ring: 0, pinky: 0 },
      errorMessage: resolvedMessage,
    };
  }
}
