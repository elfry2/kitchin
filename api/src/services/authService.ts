
import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";

import User from "../models/User.js";
import Role from "../models/Role.js";
import RefreshToken from "../models/RefreshToken.js";

import {
  generateAccessToken,
  generateRefreshToken,
  hashRefreshToken,
  getRefreshTokenExpiry,
} from "../utils/tokens.js";

// Custom authentication error
export class AuthServiceError extends Error {
  constructor(
    message: string,
    public statusCode: number
  ) {
    super(message);
    this.name = "AuthServiceError";
  }
}

// Login input
interface LoginInput {
  username: string;
  password: string;
}

// Safe user information returned to the frontend
export interface AuthUser {
  id: string;
  username: string;
  email: string;
  fullName: string;
  isActive: boolean;
  role: {
    id: string;
    name: string;
    permissions: string[];
  };
}

// Login response
export interface LoginResult {
  user: AuthUser;
  accessToken: string;
  refreshToken: string;
}

// Authenticate user
export const loginUser = async (
  input: LoginInput
): Promise<LoginResult> => {
  const username = input.username.trim().toLowerCase();

  // Find user and explicitly retrieve password hash
  const user = await User.findOne({ username }).select(
    "+password"
  );

  // Generic error to avoid revealing whether username exists
  if (!user) {
    throw new AuthServiceError(
      "Invalid username or password.",
      401
    );
  }

  // Verify password
  const isPasswordValid = await bcrypt.compare(
    input.password,
    user.password
  );

  if (!isPasswordValid) {
    throw new AuthServiceError(
      "Invalid username or password.",
      401
    );
  }

  // Check account status
  if (!user.isActive) {
    throw new AuthServiceError(
      "Your account is inactive. Please contact an administrator.",
      403
    );
  }

  // Retrieve assigned role
  const role = await Role.findById(user.role);

  if (!role) {
    throw new AuthServiceError(
      "User role is not configured.",
      403
    );
  }

  // Generate tokens
  const accessToken = generateAccessToken(
    user._id.toString()
  );

  const refreshToken = generateRefreshToken();

  const tokenHash = hashRefreshToken(refreshToken);

  const expiresAt = getRefreshTokenExpiry();

  // Create refresh token session
  await RefreshToken.create({
    user: user._id,
    tokenHash,
    familyId: randomUUID(),
    expiresAt,
    revokedAt: null,
    replacedByTokenHash: null,
  });

  // Return safe user data and tokens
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
    refreshToken,
  };
};
