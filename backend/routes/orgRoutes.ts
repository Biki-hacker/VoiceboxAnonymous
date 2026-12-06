import express from 'express';
import { z } from 'zod';
import { authMiddleware } from '../middleware/auth';
import * as orgController from '../controllers/orgController';
import {
  validateEmployeeEmails,
  validateCoAdminEmails,
  validateOrgId,
  validateQuery,
  validateParams,
  emailSchema,
} from '../middleware/validation';

const router = express.Router();

const verifyEmailQuerySchema = z.object({
  email: emailSchema,
});

const searchQuerySchema = z.object({
  query: z.string().trim().min(1, 'Search query is required').max(120),
});

const adminEmailParamSchema = z.object({
  adminEmail: emailSchema,
});

router.use(authMiddleware);

router.get('/search', validateQuery(searchQuerySchema), orgController.searchOrganization);

router.get(
  '/:orgId/verify-email',
  validateOrgId,
  validateQuery(verifyEmailQuerySchema),
  orgController.checkEmailVerification
);

router.get('/coadmin', orgController.getOrgsByCoAdmin);
router.get('/by-admin', orgController.getOrgByAdminId);
router.post('/', orgController.createOrganization);

router
  .route('/:orgId')
  .all(validateOrgId)
  .get(orgController.getOrganizationById)
  .patch(orgController.updateOrganization)
  .delete(orgController.deleteOrganization);

router
  .route('/:orgId/emails')
  .all(validateOrgId)
  .get(orgController.getEmployeeEmails)
  .put(validateEmployeeEmails, orgController.updateEmployeeEmails);

router.get(
  '/admin/:adminEmail',
  validateParams(adminEmailParamSchema),
  orgController.getOrgByAdminId
);

router
  .route('/:orgId/coadmin-emails')
  .all(validateOrgId)
  .get(orgController.getCoAdminEmails)
  .put(validateCoAdminEmails, orgController.updateCoAdminEmails);

router.put(
  '/:orgId/verification-params',
  validateOrgId,
  orgController.updateVerificationParams
);

export default router;
