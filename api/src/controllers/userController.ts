// api/src/controllers/userController.ts

import type { Request, Response } from "express";
import { z } from "zod";

import {
  getUsers,
  getUserById,
  createUser,
  updateUser,
  deleteUser,
  UserServiceError,
} from "../services/userService.js";

const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid ID format.");

const createUserSchema = z.object({
  username: z.string().trim().min(1, "Username is required."),
  email: z.string().trim().email("Invalid email address."),
  fullName: z.string().trim().min(1, "Full name is required."),
  password: z.string().min(1, "Password is required."),
  roleId: objectIdSchema,
});

const updateUserSchema = z
  .object({
    username: z.string().trim().min(1).optional(),
    email: z.string().trim().email().optional(),
    fullName: z.string().trim().min(1).optional(),
    password: z.string().min(1).optional(),
    roleId: objectIdSchema.optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided.",
  });

function handleControllerError(res: Response, error: unknown): void {
  if (error instanceof UserServiceError) {
    res.status(error.statusCode).json({
      message: error.message,
    });
    return;
  }

  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  ) {
    res.status(409).json({
      message: "Username or email is already registered.",
    });
    return;
  }

  if (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    error.name === "CastError"
  ) {
    res.status(400).json({
      message: "Invalid ID format.",
    });
    return;
  }

  console.error("User controller error:", error);

  res.status(500).json({
    message: "An unexpected server error occurred.",
  });
}

export async function listUsers(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const result = listUsersQuerySchema.safeParse(req.query);

    if (!result.success) {
      res.status(400).json({
        message: "Invalid query parameters.",
        errors: result.error.flatten(),
      });
      return;
    }

    const data = await getUsers(result.data);

    res.status(200).json({
      message: "Users retrieved successfully.",
      ...data,
    });
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function getUser(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const idResult = objectIdSchema.safeParse(req.params.id);

    if (!idResult.success) {
      res.status(400).json({
        message: "Invalid user ID.",
      });
      return;
    }

    const user = await getUserById(idResult.data);

    res.status(200).json({
      message: "User retrieved successfully.",
      user,
    });
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function createUserHandler(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const result = createUserSchema.safeParse(req.body);

    if (!result.success) {
      res.status(400).json({
        message: "Invalid user data.",
        errors: result.error.flatten(),
      });
      return;
    }

    const user = await createUser(result.data);

    res.status(201).json({
      message: "User created successfully.",
      user,
    });
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function updateUserHandler(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const idResult = objectIdSchema.safeParse(req.params.id);

    if (!idResult.success) {
      res.status(400).json({
        message: "Invalid user ID.",
      });
      return;
    }

    const result = updateUserSchema.safeParse(req.body);

    if (!result.success) {
      res.status(400).json({
        message: "Invalid user data.",
        errors: result.error.flatten(),
      });
      return;
    }

    const isUpdatingSelf = req.user?.userId === idResult.data;

    if (isUpdatingSelf && result.data.isActive === false) {
      res.status(400).json({
        message: "You cannot deactivate your own account.",
      });
      return;
    }

    if (isUpdatingSelf && result.data.roleId !== undefined) {
      res.status(400).json({
        message: "You cannot change your own role.",
      });
      return;
    }

    const user = await updateUser(idResult.data, result.data);

    res.status(200).json({
      message: "User updated successfully.",
      user,
    });
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function deleteUserHandler(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const idResult = objectIdSchema.safeParse(req.params.id);

    if (!idResult.success) {
      res.status(400).json({
        message: "Invalid user ID.",
      });
      return;
    }

    if (req.user?.userId === idResult.data) {
      res.status(400).json({
        message: "You cannot delete your own account.",
      });
      return;
    }

    const result = await deleteUser(idResult.data);

    res.status(200).json(result);
  } catch (error) {
    handleControllerError(res, error);
  }
}

const listUsersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),

  limit: z.coerce.number().int().min(1).max(100).default(10),

  search: z.string().trim().max(100).optional(),

  roleId: objectIdSchema.optional(),

  isActive: z
    .enum(["true", "false"])
    .transform((value) => value === "true")
    .optional(),
});