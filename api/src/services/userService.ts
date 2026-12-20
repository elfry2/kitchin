// api/src/services/userService.ts

import bcrypt from "bcryptjs";

import User from "../models/User.js";
import Role from "../models/Role.js";

import RefreshToken from "../models/RefreshToken.js";

import { Types } from "mongoose";

const SALT_ROUNDS = 12;

export class UserServiceError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = "UserServiceError";
    this.statusCode = statusCode;
  }
}

interface GetUsersOptions {
  page: number;
  limit: number;
  search?: string;
  roleId?: string;
  isActive?: boolean;
}

export async function getUsers(options: GetUsersOptions) {
  const { page, limit, search, roleId, isActive } = options;

  const filter: Record<string, unknown> = {};

  if (search) {
    const escapedSearch = search.replace(
      /[.*+?^${}()|[\]\\]/g,
      "\\$&"
    );

    filter.$or = [
      { username: { $regex: escapedSearch, $options: "i" } },
      { email: { $regex: escapedSearch, $options: "i" } },
      { fullName: { $regex: escapedSearch, $options: "i" } },
    ];
  }

  if (roleId) {
    filter.role = roleId;
  }

  if (isActive !== undefined) {
    filter.isActive = isActive;
  }

  const skip = (page - 1) * limit;

  const [users, total] = await Promise.all([
    User.find(filter)
      .select("-password")
      .populate("role", "name permissions")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),

    User.countDocuments(filter),
  ]);

  return {
    users,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function getUserById(userId: string) {
  const user = await User.findById(userId)
    .select("-password")
    .populate("role", "name permissions");

  if (!user) {
    throw new UserServiceError("User not found.", 404);
  }

  return user;
}

interface CreateUserInput {
  username: string;
  email: string;
  fullName: string;
  password: string;
  roleId: string;
}

export async function createUser(input: CreateUserInput) {
  const username = input.username.trim().toLowerCase();
  const email = input.email.trim().toLowerCase();

  const existingUser = await User.findOne({
    $or: [{ username }, { email }],
  });

  if (existingUser) {
    throw new UserServiceError(
      "Username or email is already registered.",
      409
    );
  }

  const role = await Role.findById(input.roleId);

  if (!role) {
    throw new UserServiceError("Selected role was not found.", 404);
  }

  const hashedPassword = await bcrypt.hash(input.password, SALT_ROUNDS);

  const user = await User.create({
    username,
    email,
    fullName: input.fullName.trim(),
    password: hashedPassword,
    role: role._id,
  });

  return getUserById(user._id.toString());
}

interface UpdateUserInput {
  username?: string;
  email?: string;
  fullName?: string;
  password?: string;
  roleId?: string;
  isActive?: boolean;
}

async function protectLastActiveAdmin(
  user: {
    role: { toString(): string };
    isActive: boolean;
  },
  nextRoleId: string,
  nextIsActive: boolean
): Promise<void> {
  const adminRole = await Role.findOne({ name: "Admin" });

  if (!adminRole) return;

  const isCurrentlyActiveAdmin =
    user.role.toString() === adminRole._id.toString() &&
    user.isActive;

  const willRemainActiveAdmin =
    nextRoleId === adminRole._id.toString() &&
    nextIsActive;

  if (isCurrentlyActiveAdmin && !willRemainActiveAdmin) {
    const activeAdminCount = await User.countDocuments({
      role: adminRole._id,
      isActive: true,
    });

    if (activeAdminCount <= 1) {
      throw new UserServiceError(
        "Cannot remove or deactivate the last active Admin.",
        400
      );
    }
  }
}

export async function updateUser(
  userId: string,
  input: UpdateUserInput
) {
  const user = await User.findById(userId);

  if (!user) {
    throw new UserServiceError("User not found.", 404);
  }

  const nextRoleId =
    input.roleId ?? user.role.toString();

  const nextIsActive =
    input.isActive ?? user.isActive;

  if (input.roleId !== undefined) {
    const role = await Role.findById(input.roleId);

    if (!role) {
      throw new UserServiceError(
        "Selected role was not found.",
        404
      );
    }
  }

  await protectLastActiveAdmin(
    user,
    nextRoleId,
    nextIsActive
  );

  const sessionMustBeRevoked =
    input.password !== undefined ||
    (input.isActive === false && user.isActive) ||
    (input.roleId !== undefined &&
      input.roleId !== user.role.toString());

  if (input.username !== undefined) {
    user.username = input.username.trim().toLowerCase();
  }

  if (input.email !== undefined) {
    user.email = input.email.trim().toLowerCase();
  }

  if (input.fullName !== undefined) {
    user.fullName = input.fullName.trim();
  }

  if (input.password !== undefined) {
    user.password = await bcrypt.hash(
      input.password,
      SALT_ROUNDS
    );
  }

  if (input.roleId !== undefined) {
    user.role = new Types.ObjectId(input.roleId);
  }

  if (input.isActive !== undefined) {
    user.isActive = input.isActive;
  }

  await user.save();

  if (sessionMustBeRevoked) {
    await revokeUserRefreshTokens(userId);
  }

  return getUserById(user._id.toString());
}

export async function deleteUser(userId: string) {
  const user = await User.findById(userId);

  if (!user) {
    throw new UserServiceError("User not found.", 404);
  }

  await protectLastActiveAdmin(
    user,
    user.role.toString(),
    false
  );

  await user.deleteOne();

  await revokeUserRefreshTokens(userId);

  return {
    message: "User deleted successfully.",
  };
}

async function revokeUserRefreshTokens(userId: string) {
  await RefreshToken.updateMany(
    {
      user: userId,
      revokedAt: null,
    },
    {
      $set: { revokedAt: new Date() },
    }
  );
}
