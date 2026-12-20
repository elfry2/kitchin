
import User from "../models/User.js";
import Role from "../models/Role.js";
import RefreshToken from "../models/RefreshToken.js";

import {
  generateAccessToken,
  generateRefreshToken,
  hashRefreshToken,
  getRefreshTokenExpiry,
} from "../utils/tokens.js";

import type { AuthUser } from "./authService.js";

export class RefreshTokenError extends Error {
  constructor(
    message: string,
    public statusCode: number
  ) {
    super(message);
    this.name = "RefreshTokenError";
  }
}

export interface RefreshResult {
  user: AuthUser;
  accessToken: string;
  refreshToken: string;
}

const revokeFamily = async (familyId: string): Promise<void> => {
  await RefreshToken.updateMany(
    {
      familyId,
      revokedAt: null,
    },
    {
      $set: {
        revokedAt: new Date(),
      },
    }
  );
};

export const refreshSession = async (
  presentedToken: string
): Promise<RefreshResult> => {
  const tokenHash = hashRefreshToken(presentedToken);

  const storedToken = await RefreshToken.findOne({
    tokenHash,
  }).select("+tokenHash +replacedByTokenHash");

  if (!storedToken) {
    throw new RefreshTokenError(
      "Invalid or expired session.",
      401
    );
  }

  // A previously rotated token was reused.
  if (storedToken.revokedAt) {
    await revokeFamily(storedToken.familyId);

    throw new RefreshTokenError(
      "Session reuse detected. Please log in again.",
      401
    );
  }

  if (storedToken.expiresAt.getTime() <= Date.now()) {
    await RefreshToken.updateOne(
      { _id: storedToken._id, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );

    throw new RefreshTokenError(
      "Session has expired. Please log in again.",
      401
    );
  }

  const user = await User.findById(storedToken.user);

  if (!user || !user.isActive) {
    await revokeFamily(storedToken.familyId);

    throw new RefreshTokenError(
      "Account is unavailable. Please log in again.",
      401
    );
  }

  const role = await Role.findById(user.role);

  if (!role) {
    await revokeFamily(storedToken.familyId);

    throw new RefreshTokenError(
      "User role is not configured.",
      403
    );
  }

  // Generate replacement token
  const newRefreshToken = generateRefreshToken();
  const newTokenHash = hashRefreshToken(newRefreshToken);
  const now = new Date();

  // Create replacement record first.
  // If the old token cannot be rotated, this record is deleted.
  const replacement = await RefreshToken.create({
    user: user._id,
    tokenHash: newTokenHash,
    familyId: storedToken.familyId,
    expiresAt: getRefreshTokenExpiry(),
    revokedAt: null,
    replacedByTokenHash: null,
  });

  // Atomically claim the old token.
  const rotation = await RefreshToken.updateOne(
    {
      _id: storedToken._id,
      revokedAt: null,
      expiresAt: { $gt: now },
    },
    {
      $set: {
        revokedAt: now,
        replacedByTokenHash: newTokenHash,
      },
    }
  );

  if (rotation.modifiedCount !== 1) {
    await RefreshToken.deleteOne({
      _id: replacement._id,
    });

    // Another request may have already rotated this token.
    const latestToken = await RefreshToken.findById(
      storedToken._id
    );

    if (latestToken?.revokedAt) {
      await revokeFamily(storedToken.familyId);
    }

    throw new RefreshTokenError(
      "Session is no longer valid. Please log in again.",
      401
    );
  }

  const accessToken = generateAccessToken(
    user._id.toString()
  );

  return {
    user: {
      id: user._id.toString(),
      username: user.username,
      email: user.email,
      fullName: user.fullName,
      isActive: user.isActive,
      role: {
        id: role._id.toString(),
        name: role.name,
        permissions: role.permissions,
      },
    },
    accessToken,
    refreshToken: newRefreshToken,
  };
};
