import { describe, expect, it } from "vitest";
import {
  createApiKeySchema,
  createCustomerSchema,
  customerQuerySchema,
  inviteMemberSchema,
  updateWorkspaceSchema,
} from "@/lib/schemas";

describe("schemas", () => {
  it("valida y aplica valores por defecto en customerQuerySchema", () => {
    const parsed = customerQuerySchema.parse({});
    expect(parsed).toEqual({
      workspaceId: "ws_norte",
      plan: "all",
      status: "all",
      sortBy: "createdAt",
      sortDir: "desc",
      page: 1,
      pageSize: 8,
    });
  });

  it("rechaza correos inválidos, MRR negativo y coerción indebida (null, '', boolean)", () => {
    expect(
      createCustomerSchema.safeParse({
        workspaceId: "ws_norte",
        company: "Empresa Prueba",
        contactName: "Juan Pérez",
        email: "correo-invalido",
        plan: "pro",
        mrr: -100,
        seats: 0,
      }).success
    ).toBe(false);

    expect(
      createCustomerSchema.safeParse({
        workspaceId: "ws_norte",
        company: "Empresa Prueba",
        contactName: "Juan Pérez",
        email: "juan@empresa.mx",
        plan: "pro",
        mrr: null,
        seats: true,
      }).success
    ).toBe(false);

    expect(
      createCustomerSchema.safeParse({
        workspaceId: "ws_norte",
        company: "Empresa Prueba",
        contactName: "Juan Pérez",
        email: "juan@empresa.mx",
        plan: "pro",
        mrr: "",
        seats: 5,
      }).success
    ).toBe(false);
  });

  it("exige HTTPS público en webhookUrl y bloquea destinos internos/SSRF", () => {
    expect(
      updateWorkspaceSchema.safeParse({
        workspaceId: "ws_norte",
        webhookUrl: "https://hooks.miempresa.mx/saas",
      }).success
    ).toBe(true);

    expect(
      updateWorkspaceSchema.safeParse({
        workspaceId: "ws_norte",
        webhookUrl: "",
      }).success
    ).toBe(true);

    for (const badUrl of [
      "http://inseguro.example.com/hook",
      "https://localhost/hook",
      "https://127.0.0.1/hook",
      "https://169.254.169.254/latest/meta-data",
      "https://10.0.0.5/internal",
      "https://user:pass@hooks.miempresa.mx/saas",
    ]) {
      expect(
        updateWorkspaceSchema.safeParse({
          workspaceId: "ws_norte",
          webhookUrl: badUrl,
        }).success
      ).toBe(false);
    }
  });

  it("exige al menos un campo al actualizar el workspace", () => {
    expect(
      updateWorkspaceSchema.safeParse({
        workspaceId: "ws_norte",
      }).success
    ).toBe(false);
  });

  it("valida alcances requeridos al crear una llave de API", () => {
    expect(
      createApiKeySchema.safeParse({
        workspaceId: "ws_norte",
        name: "Pipeline",
        scopes: [],
      }).success
    ).toBe(false);

    expect(
      createApiKeySchema.safeParse({
        workspaceId: "ws_norte",
        name: "Pipeline",
        scopes: ["read:customers"],
      }).success
    ).toBe(true);
  });

  it("valida invitaciones de equipo", () => {
    const parsed = inviteMemberSchema.parse({
      workspaceId: "ws_merida",
      name: "Lucía Torres",
      email: "lucia@tallermerida.example.com",
      role: "admin",
    });
    expect(parsed.actorRole).toBe("owner");
  });
});
