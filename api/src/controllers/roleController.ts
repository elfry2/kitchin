// api/src/controllers/roleController.ts

import type { Request, Response } from "express";
import { z } from "zod";

import {
  getRoles,
  getRoleById,
  createRole,
  updateRole,
  deleteRole,
  RoleServiceError,
} from "../services/roleService.js";

import { PERMISSIONS } from "../utils/permissions.js";

const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid ID format.");

const allowedPermissions = Object.values(PERMISSIONS);

const permissionSchema = z.string().refine(
  (permission) => allowedPermissions.includes(
    permission as (typeof allowedPermissions)[number]
  ),
  {
    message: "Unknown permission.",
  }
);

const permissionsArraySchema = z
  .array(permissionSchema)
  .refine(
    (permissions) => new Set(permissions).size === permissions.length,
    { message: "Duplicate permissions are not allowed." }
  );

const createRoleSchema = z.object({
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(300).optional(),
  permissions: permissionsArraySchema,
});

const updateRoleSchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    description: z.string().trim().max(300).optional(),
    permissions: permissionsArraySchema.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided.",
  });

function handleRoleError(res: Response, error: unknown): void {
  if (error instanceof RoleServiceError) {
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
      message: "A role with this name already exists.",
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
      message: "Invalid role ID.",
    });
    return;
  }

  console.error("Role controller error:", error);

  res.status(500).json({
    message: "An unexpected server error occurred.",
  });
}

export async function listRoles(
  _req: Request,
  res: Response
): Promise<void> {
  try {
    const roles = await getRoles();

    res.status(200).json({
      message: "Roles retrieved successfully.",
      roles,
    });
  } catch (error) {
    handleRoleError(res, error);
  }
}

export async function getRole(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const idResult = objectIdSchema.safeParse(req.params.id);

    if (!idResult.success) {
      res.status(400).json({
        message: "Invalid role ID.",
      });
      return;
    }

    const role = await getRoleById(idResult.data);

    res.status(200).json({
      message: "Role retrieved successfully.",
      role,
    });
  } catch (error) {
    handleRoleError(res, error);
  }
}

export async function createRoleHandler(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const result = createRoleSchema.safeParse(req.body);

    if (!result.success) {
      res.status(400).json({
        message: "Invalid role data.",
        errors: result.error.flatten(),
      });
      return;
    }

    const role = await createRole(result.data);

    res.status(201).json({
      message: "Role created successfully.",
      role,
    });
  } catch (error) {
    handleRoleError(res, error);
  }
}

export async function updateRoleHandler(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const idResult = objectIdSchema.safeParse(req.params.id);

    if (!idResult.success) {
      res.status(400).json({
        message: "Invalid role ID.",
      });
      return;
    }

    const result = updateRoleSchema.safeParse(req.body);

    if (!result.success) {
      res.status(400).json({
        message: "Invalid role data.",
        errors: result.error.flatten(),
      });
      return;
    }

    const role = await updateRole(idResult.data, result.data);

    res.status(200).json({
      message: "Role updated successfully.",
      role,
    });
  } catch (error) {
    handleRoleError(res, error);
  }
}

export async function deleteRoleHandler(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const idResult = objectIdSchema.safeParse(req.params.id);

    if (!idResult.success) {
      res.status(400).json({
        message: "Invalid role ID.",
      });
      return;
    }

    const result = await deleteRole(idResult.data);

    res.status(200).json(result);
  } catch (error) {
    handleRoleError(res, error);
  }
}