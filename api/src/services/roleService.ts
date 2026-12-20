// api/src/services/roleService.ts

import Role from "../models/Role.js";
import User from "../models/User.js";

export class RoleServiceError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = "RoleServiceError";
    this.statusCode = statusCode;
  }
}

export async function getRoles() {
  return Role.find().sort({ name: 1 });
}

export async function getRoleById(roleId: string) {
  const role = await Role.findById(roleId);

  if (!role) {
    throw new RoleServiceError("Role not found.", 404);
  }

  return role;
}

interface CreateRoleInput {
  name: string;
  description?: string;
  permissions: string[];
}

export async function createRole(input: CreateRoleInput) {
  const name = input.name.trim();

  const existingRole = await Role.findOne({
    name: { $regex: `^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" },
  });

  if (existingRole) {
    throw new RoleServiceError("A role with this name already exists.", 409);
  }

  if (input.permissions.includes("*")) {
    throw new RoleServiceError(
      "The wildcard permission is reserved for the Admin system role.",
      400
    );
  }

  return Role.create({
    name,
    description: input.description?.trim() ?? "",
    permissions: input.permissions,
    isSystem: false,
  });
}

interface UpdateRoleInput {
  name?: string;
  description?: string;
  permissions?: string[];
}

export async function updateRole(
  roleId: string,
  input: UpdateRoleInput
) {
  const role = await Role.findById(roleId);

  if (!role) {
    throw new RoleServiceError("Role not found.", 404);
  }

  if (role.isSystem) {
    throw new RoleServiceError(
      "System roles cannot be modified.",
      403
    );
  }

  if (input.permissions?.includes("*")) {
    throw new RoleServiceError(
      "The wildcard permission is reserved for the Admin system role.",
      400
    );
  }

  if (input.name !== undefined) {
    const name = input.name.trim();

    const existingRole = await Role.findOne({
      _id: { $ne: role._id },
      name: {
        $regex: `^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
        $options: "i",
      },
    });

    if (existingRole) {
      throw new RoleServiceError(
        "A role with this name already exists.",
        409
      );
    }

    role.name = name;
  }

  if (input.description !== undefined) {
    role.description = input.description.trim();
  }

  if (input.permissions !== undefined) {
    role.permissions = input.permissions;
  }

  await role.save();

  return role;
}

export async function deleteRole(roleId: string) {
  const role = await Role.findById(roleId);

  if (!role) {
    throw new RoleServiceError("Role not found.", 404);
  }

  if (role.isSystem) {
    throw new RoleServiceError(
      "System roles cannot be deleted.",
      403
    );
  }

  const assignedUserCount = await User.countDocuments({
    role: role._id,
  });

  if (assignedUserCount > 0) {
    throw new RoleServiceError(
      "This role is assigned to users and cannot be deleted.",
      409
    );
  }

  await role.deleteOne();

  return {
    message: "Role deleted successfully.",
  };
}