import { describe, expect, it } from "vitest";
import {
  AuthorizationError,
  assertPermission,
  canAssignRole,
  canInviteRole,
  getRoleMatrix,
  hasPermission,
} from "@/lib/rbac";

describe("rbac", () => {
  it("concede todos los permisos a owner y limita viewer a lectura", () => {
    expect(hasPermission("owner", "billing:manage")).toBe(true);
    expect(hasPermission("owner", "keys:manage")).toBe(true);
    expect(hasPermission("viewer", "dashboard:view")).toBe(true);
    expect(hasPermission("viewer", "customers:create")).toBe(false);
    expect(hasPermission("viewer", "keys:manage")).toBe(false);
  });

  it("permite a member crear/exportar clientes pero no gestionar llaves ni roles", () => {
    expect(hasPermission("member", "customers:create")).toBe(true);
    expect(hasPermission("member", "customers:export")).toBe(true);
    expect(hasPermission("member", "team:manage_roles")).toBe(false);
    expect(hasPermission("member", "keys:manage")).toBe(false);
  });

  it("lanza AuthorizationError cuando falla assertPermission", () => {
    expect(() => assertPermission("viewer", "settings:manage")).toThrow(
      AuthorizationError
    );
    expect(() => assertPermission("admin", "settings:manage")).not.toThrow();
  });

  it("restringe la jerarquía de invitaciones y cambios de rol", () => {
    expect(canInviteRole("owner", "owner")).toBe(true);
    expect(canInviteRole("admin", "member")).toBe(true);
    expect(canInviteRole("admin", "admin")).toBe(false);
    expect(canInviteRole("admin", "owner")).toBe(false);
    expect(canInviteRole("member", "viewer")).toBe(false);

    expect(canAssignRole("owner", "admin", "owner")).toBe(true);
    expect(canAssignRole("admin", "member", "viewer")).toBe(true);
    expect(canAssignRole("admin", "member", "admin")).toBe(false);
    expect(canAssignRole("admin", "owner", "member")).toBe(false);
  });

  it("genera la matriz completa de permisos para todos los roles", () => {
    const matrix = getRoleMatrix();
    expect(matrix.length).toBeGreaterThanOrEqual(10);
    const keysRow = matrix.find((r) => r.permission === "keys:manage");
    expect(keysRow?.roles).toEqual({
      owner: true,
      admin: true,
      member: false,
      viewer: false,
    });
  });
});
