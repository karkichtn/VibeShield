import { Router } from 'express';
import {
  analyzeScan,
  createScan,
  deleteScanByToken,
  getScanByToken,
  getScanHistory,
} from '../controllers/scanController.js';
import { aiLimiter, scanLimiter } from '../middleware/rateLimiter.js';
import {
  parseHistoryTokens,
  validateAccessTokenParam,
  validateScanBody,
} from '../middleware/validateRequest.js';

const router = Router();

// IMPORTANT: /history must be registered before /:accessToken
router.get('/history', parseHistoryTokens, getScanHistory);
router.post('/', scanLimiter, validateScanBody, createScan);
router.get('/:accessToken', validateAccessTokenParam, getScanByToken);
router.delete('/:accessToken', validateAccessTokenParam, deleteScanByToken);
router.post('/:accessToken/analyze', aiLimiter, validateAccessTokenParam, analyzeScan);

export default router;
