const axios = require('axios');
const crypto = require('crypto');

const DEFAULT_BUCKET = process.env.SUPABASE_STORAGE_BUCKET || 'nail-photos';
const MAX_UPLOAD_BYTES = 12 * 1024 * 1024; // 12 MB

const EXT_BY_MIME = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/**
 * Upload a Base64 / Data URL image to Supabase Storage public bucket and return its public URL.
 * Gracefully falls back to returning the original input if Supabase credentials are missing or upload fails.
 */
async function uploadBase64ImageToSupabase(dataInput, folder = 'consultations') {
  if (!dataInput || typeof dataInput !== 'string') {
    return null;
  }

  const trimmed = dataInput.trim();
  if (!trimmed) return null;

  // Already an HTTP/HTTPS URL or local asset path — no upload needed
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('/')) {
    return trimmed;
  }

  const supabaseUrl = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

  if (!supabaseUrl || !serviceRoleKey) {
    console.warn('[Storage] SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY not configured; keeping Base64 fallback.');
    return trimmed;
  }

  const match = trimmed.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,(.+)$/i);
  if (!match) {
    return trimmed;
  }

  const mimeType = match[1].toLowerCase();
  const base64Payload = match[2];
  const ext = EXT_BY_MIME[mimeType] || 'jpg';

  const buffer = Buffer.from(base64Payload, 'base64');
  if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
    console.warn('[Storage] Image buffer empty or exceeds 12MB limit; skipping upload.');
    return trimmed;
  }

  const objectPath = `${folder}/${Date.now()}-${crypto.randomUUID()}.${ext}`;
  const uploadUrl = `${supabaseUrl}/storage/v1/object/${DEFAULT_BUCKET}/${objectPath}`;

  try {
    await axios.post(uploadUrl, buffer, {
      headers: {
        Authorization: `Bearer ${serviceRoleKey}`,
        apikey: serviceRoleKey,
        'Content-Type': mimeType,
        'x-upsert': 'true',
      },
      timeout: 15000,
    });

    const publicUrl = `${supabaseUrl}/storage/v1/object/public/${DEFAULT_BUCKET}/${objectPath}`;
    return publicUrl;
  } catch (error) {
    const status = error.response?.status;
    const detail = error.response?.data?.message || error.message;
    console.warn(`[Storage] Failed uploading to Supabase bucket '${DEFAULT_BUCKET}' (${status || 'network'}):`, detail);
    return trimmed;
  }
}

module.exports = {
  uploadBase64ImageToSupabase,
};
