const Joi = require('joi');

const VALID_COIN_VALUES = ['100', '200', '500', '1000', 100, 200, 500, 1000];

const VALID_CONSULTATION_STATUSES = [
  'PENDING',
  'CONFIRMED',
  'NEED_REPHOTO',
  'IN_PROGRESS',
  'COMPLETED',
  'CANCELLED',
  'menunggu',
  'menunggu_review',
  'menunggu review',
  'dalam_antrian',
  'dalam antrian',
  'antrian',
  'pending',
  'proses',
  'proses_desain',
  'proses desain',
  'in_progress',
  'siap_checkout',
  'siap checkout',
  'disetujui',
  'acc',
  'approved',
  'confirmed',
  'selesai',
  'completed',
  'dibatalkan',
  'ditolak',
  'rejected',
  'cancelled',
];

const syncUserSchema = Joi.object({
  name: Joi.string().max(120).allow('', null).optional(),
  photoUrl: Joi.string().max(2048).allow('', null).optional(),
  phone: Joi.string().max(30).allow('', null).optional(),
  city: Joi.string().max(100).allow('', null).optional(),
  email: Joi.string().email({ tlds: { allow: false } }).allow('', null).optional(),
});

const saveNailSizeSchema = Joi.object({
  preset: Joi.string().max(30).allow('', null).optional(),
  measurementMethod: Joi.string().valid('manual', 'ai_photo').allow('', null).optional(),
  measurements: Joi.object().min(1).required().messages({
    'any.required': 'Data ukuran kuku (measurements) wajib disertakan.',
    'object.base': 'Data ukuran kuku (measurements) harus berupa objek JSON yang valid.',
    'object.min': 'Data ukuran kuku (measurements) tidak boleh kosong.',
  }),
});

const verifyOtpSchema = Joi.object({
  otp: Joi.string()
    .trim()
    .pattern(/^\d{6}$/)
    .required()
    .messages({
      'any.required': 'Kode OTP 6 digit wajib diisi.',
      'string.empty': 'Kode OTP 6 digit wajib diisi.',
      'string.pattern.base': 'Kode OTP harus berupa 6 digit angka.',
    }),
});

const forgotPasswordSchema = Joi.object({
  email: Joi.string()
    .trim()
    .email({ tlds: { allow: false } })
    .required()
    .messages({
      'any.required': 'Alamat email wajib diisi.',
      'string.empty': 'Alamat email wajib diisi.',
      'string.email': 'Format alamat email tidak valid.',
    }),
});

const createConsultationSchema = Joi.object({
  consultationCode: Joi.string().max(64).allow('', null).optional(),
  designName: Joi.string().max(150).allow('', null).optional(),
  serviceType: Joi.string().max(100).allow('', null).optional(),
  variant: Joi.string().max(100).allow('', null).optional(),
  referenceLink: Joi.string().max(2048).allow('', null).optional(),
  photoUrl: Joi.string().allow('', null).optional(),
  customerNotes: Joi.string().max(2000).allow('', null).optional(),
  estimatedPrice: Joi.alternatives().try(Joi.string().max(100), Joi.number()).allow('', null).optional(),
  productId: Joi.string().max(100).allow('', null).optional(),
  isValidPhoto: Joi.boolean().optional(),
  coinDetected: Joi.boolean().optional(),
  measurementMethod: Joi.string().valid('manual', 'ai_photo').allow('', null).optional(),
  nailPhotos: Joi.object({
    fourFingersUrl: Joi.string().allow('', null).optional(),
    thumbUrl: Joi.string().allow('', null).optional(),
  }).allow(null).optional(),
  nailPhoto4Fingers: Joi.string().allow('', null).optional(),
  nailPhotoThumb: Joi.string().allow('', null).optional(),
  aiConfidenceScore: Joi.number().min(0).max(100).allow(null).optional(),
  customerName: Joi.string().max(150).allow('', null).optional(),
  userId: Joi.string().max(100).allow('', null).optional(),
  aiSuggestedSize: Joi.string().max(50).allow('', null).optional(),
  aiMeasurements: Joi.object().allow(null).optional(),
  confirmedSize: Joi.string().max(50).allow('', null).optional(),
  confirmedMeasurements: Joi.object().allow(null).optional(),
});

const updateConsultationSchema = Joi.object({
  status: Joi.string()
    .insensitive()
    .valid(...VALID_CONSULTATION_STATUSES)
    .optional()
    .messages({
      'any.only': 'Nilai status konsultasi tidak valid.',
    }),
  shopeeUrl: Joi.string()
    .uri({ scheme: ['http', 'https'] })
    .allow('', null)
    .optional()
    .messages({
      'string.uri': 'Tautan Shopee harus berupa URL web yang valid (diawali https://).',
    }),
  adminFeedback: Joi.string().max(2000).allow('', null).optional(),
  estimatedPrice: Joi.alternatives().try(Joi.string().max(100), Joi.number()).allow('', null).optional(),
  confirmedSize: Joi.string().max(50).allow('', null).optional(),
  confirmedMeasurements: Joi.object().allow(null).optional(),
});

const analyzePhotoSchema = Joi.object({
  image: Joi.string().trim().min(1).required().messages({
    'any.required': 'Foto (image) wajib disertakan dalam format base64 / data URL.',
    'string.empty': 'Foto (image) wajib disertakan dalam format base64 / data URL.',
  }),
  coin: Joi.alternatives().try(Joi.string(), Joi.number()).valid(...VALID_COIN_VALUES).optional().messages({
    'any.only': 'Jenis koin harus salah satu dari: 100, 200, 500, atau 1000.',
  }),
  nailWidthPx: Joi.number().positive().allow(null).optional(),
});

const analyzeNailsSchema = Joi.object({
  fourFingers: Joi.string().trim().min(1).required().messages({
    'any.required': 'Foto 4 jari (fourFingers) wajib disertakan.',
    'string.empty': 'Foto 4 jari (fourFingers) wajib disertakan.',
  }),
  thumb: Joi.string().trim().min(1).required().messages({
    'any.required': 'Foto ibu jari (thumb) wajib disertakan.',
    'string.empty': 'Foto ibu jari (thumb) wajib disertakan.',
  }),
  coin: Joi.alternatives().try(Joi.string(), Joi.number()).valid(...VALID_COIN_VALUES).optional().messages({
    'any.only': 'Jenis koin harus salah satu dari: 100, 200, 500, atau 1000.',
  }),
});

module.exports = {
  syncUserSchema,
  saveNailSizeSchema,
  verifyOtpSchema,
  forgotPasswordSchema,
  createConsultationSchema,
  updateConsultationSchema,
  analyzePhotoSchema,
  analyzeNailsSchema,
};
