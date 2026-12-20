import type { Request, Response, NextFunction } from "express";

import User from "../models/User.js";
import Role from "../models/Role.js";
import { verifyAccessToken } from "../utils/tokens.js";

const ACCESS_COOKIE = "access_token";

export async function authenticate(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const accessToken = req.cookies?.[ACCESS_COOKIE];

  if (!accessToken) {
    res.status(401).json({
      message: "Authentication required.",
    });
    return;
  }

  let decodedToken: ReturnType<typeof verifyAccessToken>;

  // Verify the JWT separately so database errors aren't mistaken
  // for invalid or expired tokens.
  try {
    decodedToken = verifyAccessToken(accessToken);
  } catch {
    res.status(401).json({
      message: "Invalid or expired access token.",
    });
    return;
  }

  try {
    const user = await User.findById(decodedToken.sub).select(
      "username email fullName role isActive"
    );

    if (!user || !user.isActive) {
      res.status(401).json({
        message: "User account is unavailable.",
      });
      return;
    }

    const role = await Role.findById(user.role);

    if (!role) {
      res.status(401).json({
        message: "User role is unavailable.",
      });
      return;
    }

    req.user = {
      userId: user._id.toString(),
      username: user.username,
      email: user.email,
      fullName: user.fullName,
      role: {
        id: role._id.toString(),
        name: role.name,
        permissions: role.permissions,
      },
    };

    next();
  } catch (error) {
    console.error("Authentication middleware error:", error);

    res.status(500).json({
      message: "An error occurred while authenticating the user.",
    });
  }
}