// api/src/routes/userRoutes.ts

import { Router } from "express";

import {
  listUsers,
  getUser,
  createUserHandler,
  updateUserHandler,
  deleteUserHandler,
} from "../controllers/userController.js";

import { authenticate } from "../middleware/authenticate.js";
import { requirePermission } from "../middleware/authorize.js";

import { PERMISSIONS } from "../utils/permissions.js";

const router = Router();

// All user-management endpoints require authentication.
router.use(authenticate);

// GET /api/users
router.get(
  "/",
  requirePermission(PERMISSIONS.USERS_READ),
  listUsers
);

// GET /api/users/:id
router.get(
  "/:id",
  requirePermission(PERMISSIONS.USERS_READ),
  getUser
);

// POST /api/users
router.post(
  "/",
  requirePermission(PERMISSIONS.USERS_CREATE),
  createUserHandler
);

// PATCH /api/users/:id
router.patch(
  "/:id",
  requirePermission(PERMISSIONS.USERS_UPDATE),
  updateUserHandler
);

// DELETE /api/users/:id
router.delete(
  "/:id",
  requirePermission(PERMISSIONS.USERS_DELETE),
  deleteUserHandler
);

export default router;