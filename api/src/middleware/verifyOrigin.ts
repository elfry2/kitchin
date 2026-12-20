// api/src/middleware/verifyOrigin.ts

import type { Request, Response, NextFunction } from "express";

export function verifyOrigin(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const allowedOrigin = process.env.CLIENT_URL;
  const requestOrigin = req.get("origin");

  if (!allowedOrigin) {
    console.error("CLIENT_URL is not configured.");

    res.status(500).json({
      message: "Server security configuration error.",
    });
    return;
  }

  if (!requestOrigin || requestOrigin !== allowedOrigin) {
    res.status(403).json({
      message: "Forbidden: Invalid request origin.",
    });
    return;
  }

  next();
}