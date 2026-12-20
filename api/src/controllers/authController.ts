
import type { Request, Response } from "express";
import { z } from "zod";

import {
  loginUser,
  AuthServiceError,
} from "../services/authService.js";

import {
  refreshSession,
  RefreshTokenError,
} from "../services/refreshTokenService.js";

import { logoutSession } from "../services/logoutService.js";
import type { CookieOptions } from "express";


// Login validation schema
const loginSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, "Username must be at least 3 characters.")
    .max(64, "Username is too long."),

  password: z
    .string()
    .min(1, "Password is required.")
    .max(128, "Password is too long."),
});

// Cookie configuration
const isProduction = process.env.NODE_ENV === "production";

const cookieBaseOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: "lax" as const,
};

// Cookie names
export const ACCESS_COOKIE = "access_token";
export const REFRESH_COOKIE = "refresh_token";

// Cookie expiration
const ACCESS_COOKIE_MAX_AGE = 15 * 60 * 1000;

const getRefreshCookieMaxAge = (): number => {
  const days = Number(
    process.env.REFRESH_TOKEN_EXPIRES_IN_DAYS ?? 7
  );

  if (!Number.isInteger(days) || days <= 0) {
    throw new Error("Invalid refresh token expiration configuration.");
  }

  return days * 24 * 60 * 60 * 1000;
};

// POST /api/auth/login
export const login = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    // Validate request body
    const validation = loginSchema.safeParse(req.body);

    if (!validation.success) {
      res.status(400).json({
        success: false,
        message: "Invalid login information.",
        errors: validation.error.flatten().fieldErrors,
      });
      return;
    }

    // Authenticate user
    const result = await loginUser(validation.data);

    // Set access token cookie
    res.cookie(ACCESS_COOKIE, result.accessToken, {
      ...cookieBaseOptions,
      path: "/",
      maxAge: ACCESS_COOKIE_MAX_AGE,
    });

    // Set refresh token cookie
    res.cookie(REFRESH_COOKIE, result.refreshToken, {
      ...cookieBaseOptions,
      path: "/api/auth",
      maxAge: getRefreshCookieMaxAge(),
    });

    // Return safe user information
    res.status(200).json({
      success: true,
      message: "Login successful.",
      user: result.user,
    });
  } catch (error) {
    if (error instanceof AuthServiceError) {
      res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
      return;
    }

    console.error("Login error:", error);

    res.status(500).json({
      success: false,
      message: "An unexpected error occurred.",
    });
  }
};

export const refresh = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    // Validate request origin
    const origin = req.get("origin");
    const clientUrl = process.env.CLIENT_URL;

    if (!clientUrl || origin !== new URL(clientUrl).origin) {
      res.status(403).json({
        success: false,
        message: "Invalid request origin.",
      });
      return;
    }

    // Read refresh token from HTTP-only cookie
    const refreshToken = req.cookies?.[REFRESH_COOKIE];

    if (
      typeof refreshToken !== "string" ||
      !refreshToken
    ) {
      res.status(401).json({
        success: false,
        message: "Refresh token is missing.",
      });
      return;
    }

    // Rotate session tokens
    const result = await refreshSession(refreshToken);

    // Replace access token cookie
    res.cookie(ACCESS_COOKIE, result.accessToken, {
      ...cookieBaseOptions,
      path: "/",
      maxAge: ACCESS_COOKIE_MAX_AGE,
    });

    // Replace refresh token cookie
    res.cookie(REFRESH_COOKIE, result.refreshToken, {
      ...cookieBaseOptions,
      path: "/api/auth",
      maxAge: getRefreshCookieMaxAge(),
    });

    res.status(200).json({
      success: true,
      message: "Session refreshed successfully.",
      user: result.user,
    });

  } catch (error) {
    if (error instanceof RefreshTokenError) {
      res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
      return;
    }

    console.error("Refresh token error:", error);

    res.status(500).json({
      success: false,
      message: "An unexpected error occurred.",
    });
  }
};


export const logout = async (
  req: Request,
  res: Response
): Promise<void> => {
  // Validate request origin
  const origin = req.get("origin");
  const clientUrl = process.env.CLIENT_URL;

  if (!clientUrl || origin !== new URL(clientUrl).origin) {
    res.status(403).json({
      success: false,
      message: "Invalid request origin.",
    });
    return;
  }

  const refreshToken = req.cookies?.[REFRESH_COOKIE];

  try {
    await logoutSession(
      typeof refreshToken === "string"
        ? refreshToken
        : undefined
    );

    // Clear access cookie
    res.clearCookie(ACCESS_COOKIE, {
      ...cookieBaseOptions,
      path: "/",
    });

    // Clear refresh cookie
    res.clearCookie(REFRESH_COOKIE, {
      ...cookieBaseOptions,
      path: "/api/auth",
    });

    res.status(200).json({
      success: true,
      message: "Logout successful.",
    });
  } catch (error) {
    console.error("Logout error:", error);

    // Clear browser cookies even if database revocation fails.
    res.clearCookie(ACCESS_COOKIE, {
      ...cookieBaseOptions,
      path: "/",
    });

    res.clearCookie(REFRESH_COOKIE, {
      ...cookieBaseOptions,
      path: "/api/auth",
    });

    res.status(500).json({
      success: false,
      message: "Could not revoke the server session. Please try again.",
    });
  }
};

export function getMe(req: Request, res: Response): void {
  if (!req.user) {
    res.status(401).json({
      message: "Authentication required.",
    });
    return;
  }

  res.status(200).json({
    message: "User profile retrieved successfully.",
    user: {
      id: req.user.userId,
      username: req.user.username,
      email: req.user.email,
      fullName: req.user.fullName,
      role: {
        id: req.user.role.id,
        name: req.user.role.name,
        permissions: req.user.role.permissions,
      },
    },
  });
}