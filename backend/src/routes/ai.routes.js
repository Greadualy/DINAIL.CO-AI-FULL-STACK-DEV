const express = require('express');
const { analyzePhoto, analyzeNails } = require('../controllers/ai.controller');
const { aiRateLimiter } = require('../middlewares/rateLimiter');
const { validateBody } = require('../middlewares/validate.middleware');
const { analyzePhotoSchema, analyzeNailsSchema } = require('../validators/schemas');

const router = express.Router();

router.post('/analyze-photo', aiRateLimiter, validateBody(analyzePhotoSchema), analyzePhoto);
router.post('/analyze-nails', aiRateLimiter, validateBody(analyzeNailsSchema), analyzeNails);

module.exports = router;
