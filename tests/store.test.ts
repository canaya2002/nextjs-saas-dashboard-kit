import { describe, expect, it } from "vitest";
import { ConflictError, NotFoundError } from "@/lib/errors";
import { AuthorizationError } from "@/lib/rbac";
import { createInMemoryRepository } from "@/lib/store";

describe("InMemorySaasRepository", () => {
  it("expone dos workspaces semilla con datos independientes", () => {
    const repo = createInMemoryRepository();
    const workspaces = repo.listWorkspaces();
    expect(workspaces.map((w) => w.id)).toEqual(["ws_norte", "ws_merida"]);

    const norte = repo.getOverview("ws_norte");
    const merida = repo.getOverview("ws_merida");
    expect(norte.workspace.currency).toBe("MXN");
    expect(merida.workspace.currency).toBe("USD");
    expect(norte.kpis.mrr).toBeGreaterThan(merida.kpis.mrr);
  });

  it("filtra, ordena y pagina clientes correctamente", () => {
    const repo = createInMemoryRepository();
    const res = repo.listCustomers({
      workspaceId: "ws_norte",
      plan: "enterprise",
      sortBy: "mrr",
      sortDir: "desc",
      page: 1,
      pageSize: 10,
    });
    expect(res.total).toBeGreaterThanOrEqual(3);
    expect(res.items.every((c) => c.plan === "enterprise")).toBe(true);
    expect(res.items[0]!.mrr).toBeGreaterThanOrEqual(res.items[1]!.mrr);
  });

  it("valida RBAC al crear clientes y rechaza correos duplicados", () => {
    const repo = createInMemoryRepository();

    expect(() =>
      repo.createCustomer({
        workspaceId: "ws_norte",
        company: "Sin Permiso",
        contactName: "Ana",
        email: "ana@sinpermiso.example.mx",
        plan: "starter",
        status: "active",
        mrr: 5000,
        seats: 3,
        actorRole: "viewer",
      })
    ).toThrow(AuthorizationError);

    const created = repo.createCustomer({
      workspaceId: "ws_norte",
      company: "Transportes Oaxaca",
      contactName: "Raúl Méndez",
      email: "raul@transoaxaca.example.mx",
      plan: "pro",
      status: "active",
      mrr: 19000,
      seats: 10,
      actorRole: "member",
    });
    expect(created.id).toMatch(/^cus_/);

    expect(() =>
      repo.createCustomer({
        workspaceId: "ws_norte",
        company: "Otra Razón",
        contactName: "Raúl",
        email: "RAUL@transoaxaca.example.mx",
        plan: "starter",
        status: "active",
        mrr: 5000,
        seats: 3,
        actorRole: "owner",
      })
    ).toThrow(ConflictError);
  });

  it("impide degradar al último propietario activo aunque exista otro propietario invitado", () => {
    const repo = createInMemoryRepository();

    expect(() =>
      repo.inviteMember({
        workspaceId: "ws_norte",
        name: "Sin Permiso",
        email: "nope@nortelogistica.example.mx",
        role: "viewer",
        actorRole: "member",
      })
    ).toThrow(AuthorizationError);

    // Invita a un segundo propietario (aún en estado "invited")
    repo.inviteMember({
      workspaceId: "ws_norte",
      name: "Segundo Propietario",
      email: "owner2@nortelogistica.example.mx",
      role: "owner",
      actorRole: "owner",
    });

    // El único propietario ACTIVO (mem_01) todavía no puede degradarse
    expect(() =>
      repo.updateMemberRole({
        workspaceId: "ws_norte",
        memberId: "mem_01",
        role: "admin",
        actorRole: "owner",
      })
    ).toThrow(ConflictError);
  });

  it("impide downgrade de plan cuando el consumo actual supera la cuota destino", () => {
    const repo = createInMemoryRepository();
    // ws_norte consume 148,420 llamadas API y Starter solo permite 50,000
    expect(() =>
      repo.updateWorkspace({
        workspaceId: "ws_norte",
        plan: "starter",
        actorRole: "owner",
      })
    ).toThrow(ConflictError);

    // Upgrade a enterprise sí está permitido
    const upgraded = repo.updateWorkspace({
      workspaceId: "ws_norte",
      plan: "enterprise",
      actorRole: "owner",
    });
    expect(upgraded.plan).toBe("enterprise");
    expect(upgraded.seatsLimit).toBe(100);
  });

  it("genera, verifica y revoca llaves de API sin exponer el hash", () => {
    const repo = createInMemoryRepository();
    const { record, secret } = repo.createApiKey({
      workspaceId: "ws_norte",
      name: "Integración Pruebas",
      scopes: ["read:customers", "read:metrics"],
      actorRole: "owner",
    });

    expect(secret.startsWith("nsk_live_")).toBe(true);
    expect(record.prefix).toBe(secret.slice(0, 13));

    const verified = repo.verifyApiKey("ws_norte", secret);
    expect(verified?.id).toBe(record.id);
    expect(repo.verifyApiKey("ws_merida", secret)).toBeNull();

    const listed = repo.listApiKeys("ws_norte");
    expect("keyHash" in (listed[0] as object)).toBe(false);

    const revoked = repo.revokeApiKey({
      workspaceId: "ws_norte",
      keyId: record.id,
      actorRole: "admin",
    });
    expect(revoked.revokedAt).not.toBeNull();
    expect(repo.verifyApiKey("ws_norte", secret)).toBeNull();
  });

  it("lanza NotFoundError para workspaces inexistentes", () => {
    const repo = createInMemoryRepository();
    expect(() => repo.getWorkspace("ws_inexistente")).toThrow(NotFoundError);
  });
});
