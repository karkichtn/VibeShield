import { Router } from 'express';
import {
  getAuthBootstrap,
  getMe,
  listAuditEvents,
  listMembers,
  login,
  logout,
  register,
  restoreMember,
  revokeMember,
  updateMemberRole,
} from '../controllers/authController.js';
import { attachOptionalAuth, requireAuth, requireRole } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimiter.js';

const router = Router();

router.get('/bootstrap', getAuthBootstrap);
router.post('/register', authLimiter, register);
router.post('/login', authLimiter, login);
router.post('/logout', attachOptionalAuth, logout);
router.get('/me', requireAuth, getMe);

router.get('/members', requireAuth, requireRole('admin', 'reviewer'), listMembers);
router.patch('/members/:id/role', requireAuth, requireRole('admin'), updateMemberRole);
router.post('/members/:id/revoke', requireAuth, requireRole('admin'), revokeMember);
router.post('/members/:id/restore', requireAuth, requireRole('admin'), restoreMember);

router.get('/audit', requireAuth, requireRole('admin', 'reviewer'), listAuditEvents);

export default router;
