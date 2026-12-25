import type { Permission, Role } from "./types";

export class AuthorizationError extends Error {
  readonly statusCode = 403;

  constructor(message: string) {
    super(message);
    this.name = "AuthorizationError";
  }
}

export const ROLES: readonly Role[] = ["owner", "admin", "member", "viewer"] as const;

export const ROLE_LABELS: Record<Role, string> = {
  owner: "Propietario",
  admin: "Administrador",
  member: "Miembro",
  viewer: "Lector",
};

export const ALL_PERMISSIONS: readonly Permission[] = [
  "dashboard:view",
  "customers:view",
  "customers:create",
  "customers:export",
  "billing:view",
  "billing:manage",
  "team:view",
  "team:invite",
  "team:manage_roles",
  "keys:view",
  "keys:manage",
  "settings:view",
  "settings:manage",
] as const;

export const PERMISSION_LABELS: Record<Permission, string> = {
  "dashboard:view": "Ver resumen y métricas",
  "customers:view": "Ver listado de clientes",
  "customers:create": "Crear clientes",
  "customers:export": "Exportar clientes a CSV",
  "billing:view": "Ver facturación y uso",
  "billing:manage": "Cambiar plan y facturación",
  "team:view": "Ver integrantes del equipo",
  "team:invite": "Invitar integrantes",
  "team:manage_roles": "Cambiar roles del equipo",
  "keys:view": "Ver llaves de API",
  "keys:manage": "Crear y revocar llaves de API",
  "settings:view": "Ver configuración",
  "settings:manage": "Editar configuración y webhooks",
};

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  owner: ALL_PERMISSIONS,
  admin: [
    "dashboard:view",
    "customers:view",
    "customers:create",
    "customers:export",
    "billing:view",
    "billing:manage",
    "team:view",
    "team:invite",
    "team:manage_roles",
    "keys:view",
    "keys:manage",
    "settings:view",
    "settings:manage",
  ],
  member: [
    "dashboard:view",
    "customers:view",
    "customers:create",
    "customers:export",
    "billing:view",
    "team:view",
    "keys:view",
    "settings:view",
  ],
  viewer: [
    "dashboard:view",
    "customers:view",
    "billing:view",
    "team:view",
    "settings:view",
  ],
};

const ROLE_WEIGHT: Record<Role, number> = {
  viewer: 1,
  member: 2,
  admin: 3,
  owner: 4,
};

export function hasPermission(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

export function assertPermission(role: Role, permission: Permission): void {
  if (!hasPermission(role, permission)) {
    throw new AuthorizationError(
      `El rol "${ROLE_LABELS[role]}" no tiene permiso para "${PERMISSION_LABELS[permission]}".`
    );
  }
}

export function canInviteRole(actorRole: Role, invitedRole: Role): boolean {
  if (!hasPermission(actorRole, "team:invite")) {
    return false;
  }
  if (actorRole === "owner") {
    return true;
  }
  // Un administrador solo puede invitar miembros o lectores, no propietarios ni otros administradores.
  return ROLE_WEIGHT[invitedRole] < ROLE_WEIGHT[actorRole];
}

export function canAssignRole(
  actorRole: Role,
  targetCurrentRole: Role,
  nextRole: Role
): boolean {
  if (!hasPermission(actorRole, "team:manage_roles")) {
    return false;
  }
  if (actorRole === "owner") {
    return true;
  }
  // Un administrador no puede modificar propietarios ni administradores, ni promover a esos roles.
  if (ROLE_WEIGHT[targetCurrentRole] >= ROLE_WEIGHT[actorRole]) {
    return false;
  }
  return ROLE_WEIGHT[nextRole] < ROLE_WEIGHT[actorRole];
}

export interface RoleMatrixRow {
  permission: Permission;
  label: string;
  roles: Record<Role, boolean>;
}

export function getRoleMatrix(): RoleMatrixRow[] {
  return ALL_PERMISSIONS.map((permission) => ({
    permission,
    label: PERMISSION_LABELS[permission],
    roles: {
      owner: hasPermission("owner", permission),
      admin: hasPermission("admin", permission),
      member: hasPermission("member", permission),
      viewer: hasPermission("viewer", permission),
    },
  }));
}
