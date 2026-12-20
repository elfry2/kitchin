import { Router } from "express";

import {
  login,
  refresh,
  logout,
} from "../controllers/authController.js";

import { getMe } from "../controllers/authController.js";
import { authenticate } from "../middleware/authenticate.js";
import { loginRateLimit } from "../middleware/rateLimit.js";
import { refreshRateLimit } from "../middleware/rateLimit.js";
import { verifyOrigin } from "../middleware/verifyOrigin.js";

const router = Router();

router.post(
  "/login",
  verifyOrigin,
  loginRateLimit,
  login
);

router.post(
  "/refresh",
  verifyOrigin,
  refreshRateLimit,
  refresh
);

router.post(
  "/logout",
  verifyOrigin,
  logout
);

router.get("/me", authenticate, getMe);

export default router;