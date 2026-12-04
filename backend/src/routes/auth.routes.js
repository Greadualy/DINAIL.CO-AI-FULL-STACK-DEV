const express = require('express');
const router = express.Router();
const { verifyFirebaseToken } = require('../middlewares/auth.middleware');
const { validateBody } = require('../middlewares/validate.middleware');
const { syncUserSchema, saveNailSizeSchema, verifyOtpSchema } = require('../validators/schemas');
const { syncUser, getMe, saveNailSize, sendOtp, verifyOtp } = require('../controllers/auth.controller');

router.post('/sync', verifyFirebaseToken, validateBody(syncUserSchema), syncUser);
router.get('/me', verifyFirebaseToken, getMe);
router.put('/nail-size', verifyFirebaseToken, validateBody(saveNailSizeSchema), saveNailSize);
router.post('/send-otp', verifyFirebaseToken, sendOtp);
router.post('/verify-otp', verifyFirebaseToken, validateBody(verifyOtpSchema), verifyOtp);

module.exports = router;
