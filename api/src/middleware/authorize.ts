// api/src/middleware/authorize.ts

import type { Request, Response, NextFunction } from "express";

export function requirePermission(...requiredPermissions: string[]) {
  return (
    req: Request,
    res: Response,
    next: NextFunction
  ): void => {
    if (!req.user) {
      res.status(401).json({
        message: "Authentication required.",
      });
      return;
    }

    if (requiredPermissions.length === 0) {
      res.status(500).json({
        message: "No permissions configured for this endpoint.",
      });
      return;
    }

    const userPermissions = req.user.role.permissions;

    // Admin has access to all permissions.
    if (userPermissions.includes("*")) {
      next();
      return;
    }

    // User must have every permission required by the endpoint.
    const hasAllPermissions = requiredPermissions.every((permission) =>
      userPermissions.includes(permission)
    );

    if (!hasAllPermissions) {
      res.status(403).json({
        message: "You do not have permission to perform this action.",
        requiredPermissions,
      });
      return;
    }

    next();
  };
}