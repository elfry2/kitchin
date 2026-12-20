
import {
  createHash,
  randomBytes,
} from "node:crypto";

import jwt, {
  type JwtPayload,
} from "jsonwebtoken";

// JWT configuration
const ACCESS_TOKEN_EXPIRES_IN = "15m";
const JWT_ISSUER = "tuition-api";
const JWT_AUDIENCE = "tuition-app";

// Validate secret configuration
const getAccessTokenSecret = (): string => {
  const secret = process.env.JWT_ACCESS_SECRET;

  if (!secret || secret.length < 64) {
    throw new Error(
      "JWT_ACCESS_SECRET must be at least 64 characters."
    );
  }

  return secret;
};

// Generate JWT access token
export const generateAccessToken = (
  userId: string
): string => {
  return jwt.sign(
    {
      tokenType: "access",
    },
    getAccessTokenSecret(),
    {
      subject: userId,
      expiresIn: ACCESS_TOKEN_EXPIRES_IN,
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    }
  );
};

// Generate cryptographically secure refresh token
export const generateRefreshToken = (): string => {
  return randomBytes(32).toString("base64url");
};

// Hash refresh token using SHA-256
export const hashRefreshToken = (
  token: string
): string => {
  return createHash("sha256")
    .update(token)
    .digest("hex");
};

// Calculate refresh token expiration
export const getRefreshTokenExpiry = (): Date => {
  const days = Number(
    process.env.REFRESH_TOKEN_EXPIRES_IN_DAYS ?? 7
  );

  if (!Number.isInteger(days) || days <= 0) {
    throw new Error(
      "REFRESH_TOKEN_EXPIRES_IN_DAYS must be a positive integer."
    );
  }

  return new Date(
    Date.now() + days * 24 * 60 * 60 * 1000
  );
};

// Verify JWT access token
export const verifyAccessToken = (
  token: string
): JwtPayload & {
  sub: string;
  tokenType: "access";
} => {
  const decoded = jwt.verify(
    token,
    getAccessTokenSecret(),
    {
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    }
  );

  if (
    typeof decoded === "string" ||
    !decoded.sub ||
    decoded.tokenType !== "access"
  ) {
    throw new Error("Invalid access token.");
  }

  return decoded as JwtPayload & {
    sub: string;
    tokenType: "access";
  };
};
