const crypto = require('crypto');
const prisma = require('../config/prisma');
const { auth: firebaseAdminAuth } = require('../config/firebase');
const { sendOtpEmail, sendPasswordResetEmail } = require('../utils/mailer');

// In-memory OTP store keyed by Firebase UID: { code, email, expiresAt, attempts, lastSentAt }
const otpStore = new Map();
const OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes
const OTP_RESEND_COOLDOWN_MS = 30 * 1000; // 30 seconds
const OTP_MAX_ATTEMPTS = 5;

const syncUser = async (req, res, next) => {
  try {
    const { uid, email, name: tokenName, picture } = req.user;
    const { name: bodyName, photoUrl: bodyPhotoUrl, phone, city } = req.body || {};

    const userEmail = email || req.body?.email;
    if (!userEmail) {
      return res.status(400).json({
        success: false,
        message: 'Email pengguna tidak ditemukan dalam data token autentikasi.',
      });
    }

    const explicitName = (typeof bodyName === 'string' && bodyName.trim()) || (typeof tokenName === 'string' && tokenName.trim()) || null;
    const displayName = explicitName || 'Customer Dinail';
    const userPhoto = bodyPhotoUrl || picture || null;
    const cleanPhone = typeof phone === 'string' && phone.trim() ? phone.trim() : null;
    const cleanCity = typeof city === 'string' && city.trim() ? city.trim() : null;

    console.log(`[Sync] Syncing user ${userEmail} (${uid})...`);

    let user = await prisma.user.findUnique({
      where: { firebaseUid: uid },
    });

    if (user) {
      const updateData = {};
      if (user.email !== userEmail) {
        updateData.email = userEmail;
      }
      if ((!user.name || user.name === 'Customer Dinail') && explicitName) {
        updateData.name = explicitName;
      }
      if (!user.photoUrl && userPhoto) {
        updateData.photoUrl = userPhoto;
      }
      if (!user.phone && cleanPhone) {
        updateData.phone = cleanPhone;
      }
      if (!user.city && cleanCity) {
        updateData.city = cleanCity;
      }

      if (Object.keys(updateData).length > 0) {
        user = await prisma.user.update({
          where: { firebaseUid: uid },
          data: updateData,
        });
      }
    } else {
      try {
        user = await prisma.user.create({
          data: {
            firebaseUid: uid,
            email: userEmail,
            name: displayName,
            photoUrl: userPhoto,
            phone: cleanPhone,
            city: cleanCity,
            role: 'customer',
          },
        });
      } catch (createError) {
        if (createError && createError.code === 'P2002') {
          user = await prisma.user.findUnique({
            where: { firebaseUid: uid },
          });
        } else {
          throw createError;
        }
      }
    }

    console.log(`[Sync] User synced successfully: ${user.id}`);

    return res.status(200).json({
      success: true,
      message: 'User berhasil disinkronkan.',
      data: user,
    });
  } catch (error) {
    console.error('[Sync] Error upserting user:', error.message);
    next(error);
  }
};

const getMe = async (req, res, next) => {
  try {
    const { uid } = req.user;

    const user = await prisma.user.findUnique({
      where: { firebaseUid: uid },
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Pengguna tidak ditemukan di database.',
      });
    }

    return res.status(200).json({
      success: true,
      data: user,
    });
  } catch (error) {
    next(error);
  }
};

const saveNailSize = async (req, res, next) => {
  try {
    const { uid, email, name: tokenName, picture } = req.user;
    const { preset, measurements, measurementMethod } = req.body || {};

    if (!measurements || typeof measurements !== 'object' || Array.isArray(measurements)) {
      return res.status(400).json({
        success: false,
        message: 'Data ukuran kuku (measurements) wajib disertakan dalam format objek.',
      });
    }

    // Pastikan objek JSON bersih dari nilai undefined/NaN sebelum dikirim ke Prisma
    const sanitizedMeasurements = JSON.parse(JSON.stringify(measurements));
    if (measurementMethod && !sanitizedMeasurements.measurementMethod) {
      sanitizedMeasurements.measurementMethod = measurementMethod;
    }
    const cleanPreset = typeof preset === 'string' && preset.trim() ? preset.trim() : 'Custom';

    console.log(`[Auth] Saving nail size measurements for user (${uid})...`);

    const existingUser = await prisma.user.findUnique({
      where: { firebaseUid: uid },
      select: { id: true },
    });

    let updatedUser;
    if (existingUser) {
      updatedUser = await prisma.user.update({
        where: { firebaseUid: uid },
        data: {
          savedSizePreset: cleanPreset,
          savedMeasurements: sanitizedMeasurements,
        },
        select: {
          savedSizePreset: true,
          savedMeasurements: true,
        },
      });
    } else {
      const fallbackEmail = email || `${uid}@dinail.local`;
      try {
        updatedUser = await prisma.user.create({
          data: {
            firebaseUid: uid,
            email: fallbackEmail,
            name: tokenName || 'Customer Dinail',
            photoUrl: picture || null,
            role: 'customer',
            savedSizePreset: cleanPreset,
            savedMeasurements: sanitizedMeasurements,
          },
          select: {
            savedSizePreset: true,
            savedMeasurements: true,
          },
        });
      } catch (createErr) {
        if (createErr && createErr.code === 'P2002') {
          updatedUser = await prisma.user.update({
            where: { firebaseUid: uid },
            data: {
              savedSizePreset: cleanPreset,
              savedMeasurements: sanitizedMeasurements,
            },
            select: {
              savedSizePreset: true,
              savedMeasurements: true,
            },
          });
        } else {
          throw createErr;
        }
      }
    }

    return res.status(200).json({
      success: true,
      message: 'Ukuran kuku berhasil disimpan ke database Supabase.',
      data: {
        savedSizePreset: updatedUser.savedSizePreset,
        savedMeasurements: updatedUser.savedMeasurements,
      },
    });
  } catch (error) {
    console.error('[Auth] Error saving nail size to DB:', {
      code: error?.code,
      meta: error?.meta,
      message: error?.message,
    });
    next(error);
  }
};

const sendOtp = async (req, res, next) => {
  try {
    const { uid, email, name: tokenName } = req.user;
    const recipientEmail = email || req.body?.email;
    const recipientName = req.body?.name || tokenName || 'Customer Dinail';

    if (!recipientEmail) {
      return res.status(400).json({
        success: false,
        message: 'Alamat email tidak ditemukan untuk pengiriman kode OTP.',
      });
    }

    const existing = otpStore.get(uid);
    const now = Date.now();
    if (existing && now - existing.lastSentAt < OTP_RESEND_COOLDOWN_MS) {
      const waitSec = Math.ceil((OTP_RESEND_COOLDOWN_MS - (now - existing.lastSentAt)) / 1000);
      return res.status(429).json({
        success: false,
        message: `Mohon tunggu ${waitSec} detik sebelum meminta kode OTP baru.`,
      });
    }

    const otpCode = String(crypto.randomInt(100000, 1000000));
    otpStore.set(uid, {
      code: otpCode,
      email: recipientEmail,
      expiresAt: now + OTP_TTL_MS,
      attempts: 0,
      lastSentAt: now,
    });

    const mailResult = await sendOtpEmail({
      toEmail: recipientEmail,
      recipientName,
      otpCode,
    });

    const isDevConsole = !mailResult.sent && process.env.NODE_ENV !== 'production';

    return res.status(200).json({
      success: true,
      message: isDevConsole
        ? 'Mode pengembangan: kode OTP dibuat (email provider belum disetel).'
        : `Kode OTP 6 digit telah dikirim ke ${recipientEmail}.`,
      ...(isDevConsole ? { devOtp: otpCode } : {}),
    });
  } catch (error) {
    console.error('[Auth] Error sending OTP:', error.message);
    next(error);
  }
};

const verifyOtp = async (req, res, next) => {
  try {
    const { uid } = req.user;
    const submittedOtp = String(req.body?.otp || '').trim();
    const record = otpStore.get(uid);

    if (!record) {
      return res.status(400).json({
        success: false,
        message: 'Kode OTP tidak ditemukan atau sudah kedaluwarsa. Silakan kirim ulang kode.',
      });
    }

    if (Date.now() > record.expiresAt) {
      otpStore.delete(uid);
      return res.status(400).json({
        success: false,
        message: 'Kode OTP telah kedaluwarsa. Silakan minta kode baru.',
      });
    }

    if (record.attempts >= OTP_MAX_ATTEMPTS) {
      otpStore.delete(uid);
      return res.status(429).json({
        success: false,
        message: 'Terlalu banyak percobaan salah. Silakan kirim ulang kode OTP baru.',
      });
    }

    const expectedBuf = Buffer.from(record.code, 'utf8');
    const submittedBuf = Buffer.from(submittedOtp, 'utf8');
    const isMatch =
      expectedBuf.length === submittedBuf.length &&
      crypto.timingSafeEqual(expectedBuf, submittedBuf);

    if (!isMatch) {
      record.attempts += 1;
      const remaining = Math.max(0, OTP_MAX_ATTEMPTS - record.attempts);
      return res.status(400).json({
        success: false,
        message:
          remaining > 0
            ? `Kode OTP salah. Sisa percobaan: ${remaining} kali.`
            : 'Terlalu banyak percobaan salah. Silakan kirim ulang kode OTP baru.',
      });
    }

    otpStore.delete(uid);

    if (firebaseAdminAuth && typeof firebaseAdminAuth.updateUser === 'function') {
      await firebaseAdminAuth.updateUser(uid, { emailVerified: true });
    }

    return res.status(200).json({
      success: true,
      message: 'Email berhasil diverifikasi.',
    });
  } catch (error) {
    console.error('[Auth] Error verifying OTP:', error.message);
    next(error);
  }
};

const forgotPassword = async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Alamat email wajib diisi.',
      });
    }

    if (!firebaseAdminAuth || typeof firebaseAdminAuth.generatePasswordResetLink !== 'function') {
      return res.status(503).json({
        success: false,
        message: 'Layanan reset kata sandi belum terkonfigurasi di server.',
      });
    }

    let resetLink;
    try {
      resetLink = await firebaseAdminAuth.generatePasswordResetLink(email);
    } catch (fbErr) {
      if (fbErr.code === 'auth/user-not-found') {
        return res.status(200).json({
          success: true,
          message: 'Jika email tersebut terdaftar, tautan atur ulang kata sandi telah dikirim.',
        });
      }
      throw fbErr;
    }

    let recipientName = 'Customer Dinail';
    try {
      const dbUser = await prisma.user.findUnique({
        where: { email },
        select: { name: true },
      });
      if (dbUser?.name) recipientName = dbUser.name;
    } catch {
      // Fallback gracefully to default recipientName
    }

    await sendPasswordResetEmail({
      toEmail: email,
      recipientName,
      resetLink,
    });

    return res.status(200).json({
      success: true,
      message: 'Tautan atur ulang kata sandi telah dikirim ke email Anda.',
    });
  } catch (error) {
    console.error('[Auth] Error sending password reset email:', error.message);
    next(error);
  }
};

module.exports = {
  syncUser,
  getMe,
  saveNailSize,
  sendOtp,
  verifyOtp,
  forgotPassword,
};
