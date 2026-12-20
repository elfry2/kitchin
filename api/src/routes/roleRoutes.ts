// api/src/routes/roleRoutes.ts

import { Router } from "express";

import {
  listRoles,
  getRole,
  createRoleHandler,
  updateRoleHandler,
  deleteRoleHandler,
} from "../controllers/roleController.js";

import { authenticate } from "../middleware/authenticate.js";
import { requirePermission } from "../middleware/authorize.js";

import { PERMISSIONS } from "../utils/permissions.js";

const router = Router();

router.use(authenticate);

// GET /api/roles
router.get(
  "/",
  requirePermission(PERMISSIONS.ROLES_READ),
  listRoles
);

// GET /api/roles/:id
router.get(
  "/:id",
  requirePermission(PERMISSIONS.ROLES_READ),
  getRole
);

// POST /api/roles
router.post(
  "/",
  requirePermission(PERMISSIONS.ROLES_CREATE),
  createRoleHandler
);

// PATCH /api/roles/:id
router.patch(
  "/:id",
  requirePermission(PERMISSIONS.ROLES_UPDATE),
  updateRoleHandler
);

// DELETE /api/roles/:id
router.delete(
  "/:id",
  requirePermission(PERMISSIONS.ROLES_DELETE),
  deleteRoleHandler
);

export default router;