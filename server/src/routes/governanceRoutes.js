import { Router } from 'express';
import {
  archiveStaleApps,
  createApp,
  createDataSource,
  createVaultSecret,
  deleteDataSource,
  exportCiWorkflow,
  exportEnvTemplate,
  exportRlsSql,
  getAiGateway,
  getGovernanceOverview,
  getPolicies,
  getShadowSample,
  listApps,
  listDataSources,
  listShadowDiagnostics,
  listVaultSecrets,
  onboardShadowApp,
  reviewApp,
  revokeVaultSecret,
  rotateVaultSecret,
  runShadowDiagnostic,
  shadowBodyParser,
  updateApp,
  updatePolicies,
} from '../controllers/governanceController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

// Overview & Policies (non-sensitive summary readable by dashboard)
router.get('/governance/overview', getGovernanceOverview);
router.get('/policies', getPolicies);
router.patch('/policies', requireAuth, requireRole('admin'), updatePolicies);

// App Registry & Pre-Release Review Queue
router.get('/apps', requireAuth, listApps);
router.post('/apps', requireAuth, createApp);
router.patch('/apps/:id', requireAuth, requireRole('admin', 'reviewer'), updateApp);
router.post('/apps/:id/review', requireAuth, requireRole('admin', 'reviewer'), reviewApp);
router.post('/apps/archive-stale', requireAuth, requireRole('admin'), archiveStaleApps);
router.get('/apps/:id/export-ci', requireAuth, exportCiWorkflow);

// Secrets Vault (metadata only — encrypted values never returned)
router.get('/vault', requireAuth, listVaultSecrets);
router.get('/vault/env-template', requireAuth, exportEnvTemplate);
router.post('/vault', requireAuth, requireRole('admin'), createVaultSecret);
router.post('/vault/:id/rotate', requireAuth, requireRole('admin'), rotateVaultSecret);
router.delete('/vault/:id', requireAuth, requireRole('admin'), revokeVaultSecret);

// Shadow AI Diagnostics
router.get('/shadow/sample', getShadowSample);
router.get('/shadow', requireAuth, listShadowDiagnostics);
router.post('/shadow/analyze', requireAuth, shadowBodyParser, runShadowDiagnostic);
router.post('/shadow/:diagId/onboard', requireAuth, requireRole('admin', 'reviewer'), onboardShadowApp);

// Central AI Gateway & Budgets
router.get('/ai-gateway', requireAuth, getAiGateway);

// Approved Data Sources & Postgres RLS SQL
router.get('/datasources', requireAuth, listDataSources);
router.post('/datasources', requireAuth, requireRole('admin'), createDataSource);
router.delete('/datasources/:id', requireAuth, requireRole('admin'), deleteDataSource);
router.get('/datasources/:id/rls-sql', requireAuth, exportRlsSql);

export default router;
