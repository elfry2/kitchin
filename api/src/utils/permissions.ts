export const PERMISSIONS = {
  DASHBOARD_READ: "dashboard.read",

  PROFILE_READ: "profile.read",
  PROFILE_UPDATE: "profile.update",

  USERS_READ: "users.read",
  USERS_CREATE: "users.create",
  USERS_UPDATE: "users.update",
  USERS_DELETE: "users.delete",

  ROLES_READ: "roles.read",
  ROLES_CREATE: "roles.create",
  ROLES_UPDATE: "roles.update",
  ROLES_DELETE: "roles.delete",
} as const;

export type Permission =
  (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const ADMIN_PERMISSION = "*";