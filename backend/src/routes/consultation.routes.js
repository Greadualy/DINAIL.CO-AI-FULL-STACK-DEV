const express = require('express');
const {
  createConsultation,
  getMyConsultations,
  getAllConsultations,
  updateConsultation,
} = require('../controllers/consultation.controller');
const {
  verifyFirebaseToken,
  optionalFirebaseToken,
  requireAdmin,
} = require('../middlewares/auth.middleware');
const { validateBody } = require('../middlewares/validate.middleware');
const {
  createConsultationSchema,
  updateConsultationSchema,
} = require('../validators/schemas');

const router = express.Router();

router.get('/', verifyFirebaseToken, requireAdmin, getAllConsultations);
router.get('/me', verifyFirebaseToken, getMyConsultations);
router.post('/', optionalFirebaseToken, validateBody(createConsultationSchema), createConsultation);
router.patch('/:id', verifyFirebaseToken, requireAdmin, validateBody(updateConsultationSchema), updateConsultation);

module.exports = router;
