import crypto from "crypto";
import { calculateKpis, calculatePlanBreakdown } from "./metrics";
import {
  AuthorizationError,
  assertPermission,
  canAssignRole,
  canInviteRole,
} from "./rbac";
import { ConflictError, NotFoundError } from "./errors";
import type {
  ActivityItem,
  ApiKeyRecord,
  CreateApiKeyInput,
  CreateCustomerInput,
  CreatedApiKey,
  Customer,
  CustomerListQuery,
  CustomerListResult,
  DashboardOverview,
  Invoice,
  InviteMemberInput,
  MonthlyRevenuePoint,
  PlanTier,
  RevokeApiKeyInput,
  TeamMember,
  UpdateMemberRoleInput,
  UpdateWorkspaceInput,
  Workspace,
} from "./types";

interface StoredApiKey extends ApiKeyRecord {
  keyHash: string;
}

export interface SaasRepository {
  listWorkspaces(): Workspace[];
  getWorkspace(workspaceId: string): Workspace;
  getOverview(workspaceId: string): DashboardOverview;
  updateWorkspace(input: UpdateWorkspaceInput): Workspace;
  listCustomers(query: CustomerListQuery): CustomerListResult;
  createCustomer(input: CreateCustomerInput): Customer;
  listTeam(workspaceId: string): TeamMember[];
  inviteMember(input: InviteMemberInput): TeamMember;
  updateMemberRole(input: UpdateMemberRoleInput): TeamMember;
  listApiKeys(workspaceId: string): ApiKeyRecord[];
  createApiKey(input: CreateApiKeyInput): CreatedApiKey;
  revokeApiKey(input: RevokeApiKeyInput): ApiKeyRecord;
  verifyApiKey(workspaceId: string, secret: string): ApiKeyRecord | null;
}

const PLAN_LIMITS: Record<
  PlanTier,
  { seatsLimit: number; apiCallsLimit: number }
> = {
  starter: { seatsLimit: 10, apiCallsLimit: 50_000 },
  pro: { seatsLimit: 25, apiCallsLimit: 250_000 },
  enterprise: { seatsLimit: 100, apiCallsLimit: 2_000_000 },
};

const PLAN_ORDER: Record<PlanTier, number> = {
  starter: 1,
  pro: 2,
  enterprise: 3,
};

function createSeedData(): {
  workspaces: Workspace[];
  customers: Customer[];
  revenueSeries: Record<string, MonthlyRevenuePoint[]>;
  activities: ActivityItem[];
  invoices: Invoice[];
  team: TeamMember[];
  apiKeys: StoredApiKey[];
} {
  const workspaces: Workspace[] = [
    {
      id: "ws_norte",
      name: "Norte Logística",
      slug: "norte-logistica",
      currency: "MXN",
      plan: "pro",
      seatsUsed: 5,
      seatsLimit: 25,
      apiCallsUsed: 148_420,
      apiCallsLimit: 250_000,
      billingEmail: "finanzas@nortelogistica.example.mx",
      webhookUrl: "https://hooks.nortelogistica.example.mx/v1/billing",
      createdAt: "2025-03-10",
    },
    {
      id: "ws_merida",
      name: "Taller Mérida Cloud",
      slug: "taller-merida",
      currency: "USD",
      plan: "starter",
      seatsUsed: 3,
      seatsLimit: 10,
      apiCallsUsed: 19_350,
      apiCallsLimit: 50_000,
      billingEmail: "admin@tallermerida.example.com",
      webhookUrl: "https://api.tallermerida.example.com/webhooks/saas",
      createdAt: "2025-08-18",
    },
  ];

  const customers: Customer[] = [
    {
      id: "cus_01",
      workspaceId: "ws_norte",
      company: "Grupo Altiplano",
      contactName: "Mariana Esquivel",
      email: "m.esquivel@grupoaltiplano.example.mx",
      plan: "enterprise",
      status: "active",
      mrr: 42000,
      seats: 28,
      createdAt: "2025-04-12",
      lastActiveAt: "2026-12-24",
    },
    {
      id: "cus_02",
      workspaceId: "ws_norte",
      company: "Distribuidora Bajío",
      contactName: "Héctor Villalobos",
      email: "hvillalobos@distbajio.example.mx",
      plan: "pro",
      status: "active",
      mrr: 18500,
      seats: 12,
      createdAt: "2025-05-03",
      lastActiveAt: "2026-12-23",
    },
    {
      id: "cus_03",
      workspaceId: "ws_norte",
      company: "Fletes del Pacífico",
      contactName: "Sofía Domínguez",
      email: "s.dominguez@fletespacifico.example.mx",
      plan: "enterprise",
      status: "active",
      mrr: 38000,
      seats: 24,
      createdAt: "2025-06-19",
      lastActiveAt: "2026-12-24",
    },
    {
      id: "cus_04",
      workspaceId: "ws_norte",
      company: "Empaques Querétaro",
      contactName: "Ricardo Salinas",
      email: "rsalinas@empaquesqro.example.mx",
      plan: "pro",
      status: "active",
      mrr: 16000,
      seats: 10,
      createdAt: "2025-07-08",
      lastActiveAt: "2026-12-22",
    },
    {
      id: "cus_05",
      workspaceId: "ws_norte",
      company: "Cadena Fría Monterrey",
      contactName: "Daniela Treviño",
      email: "dtrevino@cadenafria.example.mx",
      plan: "enterprise",
      status: "active",
      mrr: 46000,
      seats: 32,
      createdAt: "2025-08-22",
      lastActiveAt: "2026-12-24",
    },
    {
      id: "cus_06",
      workspaceId: "ws_norte",
      company: "Aduanas del Golfo",
      contactName: "Alejandro Castañeda",
      email: "acastaneda@aduanasgolfo.example.mx",
      plan: "pro",
      status: "past_due",
      mrr: 18500,
      seats: 11,
      createdAt: "2025-09-14",
      lastActiveAt: "2026-12-18",
    },
    {
      id: "cus_07",
      workspaceId: "ws_norte",
      company: "Textiles Puebla",
      contactName: "Valeria Mendoza",
      email: "vmendoza@textilespuebla.example.mx",
      plan: "starter",
      status: "active",
      mrr: 7500,
      seats: 5,
      createdAt: "2025-10-02",
      lastActiveAt: "2026-12-21",
    },
    {
      id: "cus_08",
      workspaceId: "ws_norte",
      company: "Refacciones Sonora",
      contactName: "Jorge Luis Ibarra",
      email: "jibarra@refaccionessonora.example.mx",
      plan: "pro",
      status: "trialing",
      mrr: 16000,
      seats: 9,
      createdAt: "2026-12-12",
      lastActiveAt: "2026-12-24",
    },
    {
      id: "cus_09",
      workspaceId: "ws_norte",
      company: "Agroexportadora Sinaloa",
      contactName: "Paola Beltrán",
      email: "pbeltran@agrosinaloa.example.mx",
      plan: "pro",
      status: "active",
      mrr: 21000,
      seats: 14,
      createdAt: "2026-02-15",
      lastActiveAt: "2026-12-23",
    },
    {
      id: "cus_10",
      workspaceId: "ws_norte",
      company: "Bodegas Toluca",
      contactName: "Fernando Navarrete",
      email: "fnavarrete@bodegastoluca.example.mx",
      plan: "starter",
      status: "canceled",
      mrr: 7500,
      seats: 4,
      createdAt: "2025-11-05",
      lastActiveAt: "2026-11-29",
    },
    {
      id: "cus_11",
      workspaceId: "ws_norte",
      company: "Mensajería León",
      contactName: "Lucía Paredes",
      email: "lparedes@mensajerialeon.example.mx",
      plan: "starter",
      status: "active",
      mrr: 8500,
      seats: 6,
      createdAt: "2026-06-11",
      lastActiveAt: "2026-12-20",
    },
    {
      id: "cus_12",
      workspaceId: "ws_norte",
      company: "Operadora Saltillo",
      contactName: "Gabriel Lozano",
      email: "glozano@operadorasaltillo.example.mx",
      plan: "pro",
      status: "trialing",
      mrr: 18500,
      seats: 10,
      createdAt: "2026-12-16",
      lastActiveAt: "2026-12-24",
    },
    // Workspace 2: Taller Mérida Cloud (USD)
    {
      id: "cus_21",
      workspaceId: "ws_merida",
      company: "Estudio Oaxaca",
      contactName: "Camila Morales",
      email: "camila@estudiooaxaca.example.com",
      plan: "pro",
      status: "active",
      mrr: 690,
      seats: 8,
      createdAt: "2025-09-01",
      lastActiveAt: "2026-12-24",
    },
    {
      id: "cus_22",
      workspaceId: "ws_merida",
      company: "Clínica Reforma Dental",
      contactName: "Dr. Ernesto Cárdenas",
      email: "ecardenas@clinicareforma.example.com",
      plan: "enterprise",
      status: "active",
      mrr: 1450,
      seats: 18,
      createdAt: "2025-10-14",
      lastActiveAt: "2026-12-23",
    },
    {
      id: "cus_23",
      workspaceId: "ws_merida",
      company: "Editorial Pacífico",
      contactName: "Andrea Guzmán",
      email: "aguzman@editorialpacifico.example.com",
      plan: "starter",
      status: "active",
      mrr: 290,
      seats: 4,
      createdAt: "2026-01-22",
      lastActiveAt: "2026-12-22",
    },
    {
      id: "cus_24",
      workspaceId: "ws_merida",
      company: "Constructora Sureste",
      contactName: "Martín Pech",
      email: "mpech@constructorasureste.example.com",
      plan: "pro",
      status: "active",
      mrr: 690,
      seats: 9,
      createdAt: "2026-04-09",
      lastActiveAt: "2026-12-24",
    },
    {
      id: "cus_25",
      workspaceId: "ws_merida",
      company: "Café Veracruzano",
      contactName: "Isabel Flores",
      email: "iflores@cafeveracruzano.example.com",
      plan: "starter",
      status: "trialing",
      mrr: 290,
      seats: 3,
      createdAt: "2026-12-14",
      lastActiveAt: "2026-12-24",
    },
    {
      id: "cus_26",
      workspaceId: "ws_merida",
      company: "Consultores Zapopan",
      contactName: "Luis Alberto Ríos",
      email: "lrios@consultoreszapopan.example.com",
      plan: "starter",
      status: "past_due",
      mrr: 290,
      seats: 4,
      createdAt: "2026-03-17",
      lastActiveAt: "2026-12-10",
    },
  ];

  const revenueSeries: Record<string, MonthlyRevenuePoint[]> = {
    ws_norte: [
      { month: "2026-07", label: "Jul", mrr: 148000, newMrr: 16000, expansionMrr: 2500, contractionMrr: 0, churnedMrr: 0, activeCustomers: 6 },
      { month: "2026-08", label: "Ago", mrr: 164000, newMrr: 12000, expansionMrr: 4000, contractionMrr: 0, churnedMrr: 0, activeCustomers: 7 },
      { month: "2026-09", label: "Sep", mrr: 179500, newMrr: 18500, expansionMrr: 4500, contractionMrr: 0, churnedMrr: 7500, activeCustomers: 7 },
      { month: "2026-10", label: "Oct", mrr: 186000, newMrr: 10000, expansionMrr: 4000, contractionMrr: 0, churnedMrr: 7500, activeCustomers: 8 },
      { month: "2026-11", label: "Nov", mrr: 190000, newMrr: 8500, expansionMrr: 3000, contractionMrr: 0, churnedMrr: 7500, activeCustomers: 8 },
      { month: "2026-12", label: "Dic", mrr: 197500, newMrr: 6000, expansionMrr: 9000, contractionMrr: 0, churnedMrr: 7500, activeCustomers: 8 },
    ],
    ws_merida: [
      { month: "2026-07", label: "Jul", mrr: 2140, newMrr: 290, expansionMrr: 0, contractionMrr: 0, churnedMrr: 0, activeCustomers: 3 },
      { month: "2026-08", label: "Ago", mrr: 2430, newMrr: 290, expansionMrr: 0, contractionMrr: 0, churnedMrr: 0, activeCustomers: 3 },
      { month: "2026-09", label: "Sep", mrr: 2720, newMrr: 290, expansionMrr: 0, contractionMrr: 0, churnedMrr: 0, activeCustomers: 4 },
      { month: "2026-10", label: "Oct", mrr: 2830, newMrr: 290, expansionMrr: 110, contractionMrr: 0, churnedMrr: 290, activeCustomers: 4 },
      { month: "2026-11", label: "Nov", mrr: 2830, newMrr: 0, expansionMrr: 0, contractionMrr: 0, churnedMrr: 0, activeCustomers: 4 },
      { month: "2026-12", label: "Dic", mrr: 3120, newMrr: 0, expansionMrr: 290, contractionMrr: 0, churnedMrr: 0, activeCustomers: 4 },
    ],
  };

  const activities: ActivityItem[] = [
    {
      id: "act_01",
      workspaceId: "ws_norte",
      actor: "Mariana Esquivel",
      action: "renovó suscripción anual Enterprise",
      target: "Grupo Altiplano",
      category: "billing",
      createdAt: "2026-12-24 14:20",
    },
    {
      id: "act_02",
      workspaceId: "ws_norte",
      actor: "Diego Morales",
      action: "creó prueba de 14 días",
      target: "Operadora Saltillo",
      category: "customer",
      createdAt: "2026-12-23 11:05",
    },
    {
      id: "act_03",
      workspaceId: "ws_norte",
      actor: "Elena Vázquez",
      action: "rotó llave de producción",
      target: "nsk_live_8f3a",
      category: "security",
      createdAt: "2026-12-22 17:40",
    },
    {
      id: "act_04",
      workspaceId: "ws_norte",
      actor: "Sistema de cobro",
      action: "marcó factura vencida",
      target: "Aduanas del Golfo",
      category: "billing",
      createdAt: "2026-12-20 09:15",
    },
    {
      id: "act_05",
      workspaceId: "ws_merida",
      actor: "Sofía Herrera",
      action: "registró nuevo prospecto en prueba",
      target: "Café Veracruzano",
      category: "customer",
      createdAt: "2026-12-24 10:12",
    },
    {
      id: "act_06",
      workspaceId: "ws_merida",
      actor: "Sistema de cobro",
      action: "emitió factura mensual",
      target: "FAC-2026-1201",
      category: "billing",
      createdAt: "2026-12-18 08:00",
    },
  ];

  const invoices: Invoice[] = [
    {
      id: "inv_01",
      workspaceId: "ws_norte",
      number: "FAC-2026-1204",
      amount: 14900,
      currency: "MXN",
      status: "paid",
      issuedAt: "2026-12-01",
      periodLabel: "Dic 2026 · Plan Pro",
    },
    {
      id: "inv_02",
      workspaceId: "ws_norte",
      number: "FAC-2026-1104",
      amount: 14900,
      currency: "MXN",
      status: "paid",
      issuedAt: "2026-11-01",
      periodLabel: "Nov 2026 · Plan Pro",
    },
    {
      id: "inv_03",
      workspaceId: "ws_norte",
      number: "FAC-2026-1004",
      amount: 14900,
      currency: "MXN",
      status: "paid",
      issuedAt: "2026-10-01",
      periodLabel: "Oct 2026 · Plan Pro",
    },
    {
      id: "inv_04",
      workspaceId: "ws_norte",
      number: "FAC-2026-0904",
      amount: 9900,
      currency: "MXN",
      status: "paid",
      issuedAt: "2026-09-01",
      periodLabel: "Sep 2026 · Plan Starter",
    },
    {
      id: "inv_11",
      workspaceId: "ws_merida",
      number: "INV-2026-1201",
      amount: 149,
      currency: "USD",
      status: "paid",
      issuedAt: "2026-12-01",
      periodLabel: "Dic 2026 · Plan Starter",
    },
    {
      id: "inv_12",
      workspaceId: "ws_merida",
      number: "INV-2026-1101",
      amount: 149,
      currency: "USD",
      status: "paid",
      issuedAt: "2026-11-01",
      periodLabel: "Nov 2026 · Plan Starter",
    },
  ];

  const team: TeamMember[] = [
    {
      id: "mem_01",
      workspaceId: "ws_norte",
      name: "Diego Morales",
      email: "diego@nortelogistica.example.mx",
      role: "owner",
      status: "active",
      joinedAt: "2025-03-10",
      lastSeenAt: "2026-12-25",
    },
    {
      id: "mem_02",
      workspaceId: "ws_norte",
      name: "Elena Vázquez",
      email: "elena@nortelogistica.example.mx",
      role: "admin",
      status: "active",
      joinedAt: "2025-04-02",
      lastSeenAt: "2026-12-24",
    },
    {
      id: "mem_03",
      workspaceId: "ws_norte",
      name: "Rodrigo Campos",
      email: "rodrigo@nortelogistica.example.mx",
      role: "member",
      status: "active",
      joinedAt: "2025-07-19",
      lastSeenAt: "2026-12-24",
    },
    {
      id: "mem_04",
      workspaceId: "ws_norte",
      name: "Paulina Ortega",
      email: "paulina@nortelogistica.example.mx",
      role: "viewer",
      status: "active",
      joinedAt: "2026-01-11",
      lastSeenAt: "2026-12-22",
    },
    {
      id: "mem_05",
      workspaceId: "ws_norte",
      name: "Sebastián Cruz",
      email: "sebastian@nortelogistica.example.mx",
      role: "member",
      status: "invited",
      joinedAt: "2026-12-21",
      lastSeenAt: null,
    },
    {
      id: "mem_11",
      workspaceId: "ws_merida",
      name: "Sofía Herrera",
      email: "sofia@tallermerida.example.com",
      role: "owner",
      status: "active",
      joinedAt: "2025-08-18",
      lastSeenAt: "2026-12-25",
    },
    {
      id: "mem_12",
      workspaceId: "ws_merida",
      name: "Andrés Carrillo",
      email: "andres@tallermerida.example.com",
      role: "admin",
      status: "active",
      joinedAt: "2025-09-04",
      lastSeenAt: "2026-12-23",
    },
    {
      id: "mem_13",
      workspaceId: "ws_merida",
      name: "Fernanda Reyes",
      email: "fernanda@tallermerida.example.com",
      role: "viewer",
      status: "active",
      joinedAt: "2026-05-12",
      lastSeenAt: "2026-12-21",
    },
  ];

  const apiKeys: StoredApiKey[] = [
    {
      id: "key_01",
      workspaceId: "ws_norte",
      name: "Sincronización ERP",
      prefix: "nsk_live_8f3a",
      scopes: ["read:customers", "write:customers", "read:metrics"],
      createdAt: "2026-08-15",
      lastUsedAt: "2026-12-24",
      revokedAt: null,
      keyHash: crypto.createHash("sha256").update("seed-key-1").digest("hex"),
    },
    {
      id: "key_02",
      workspaceId: "ws_norte",
      name: "Reportes BI (solo lectura)",
      prefix: "nsk_live_2c9d",
      scopes: ["read:customers", "read:billing", "read:metrics"],
      createdAt: "2026-10-03",
      lastUsedAt: "2026-12-23",
      revokedAt: null,
      keyHash: crypto.createHash("sha256").update("seed-key-2").digest("hex"),
    },
    {
      id: "key_11",
      workspaceId: "ws_merida",
      name: "Integración CRM",
      prefix: "nsk_live_5b1e",
      scopes: ["read:customers", "read:metrics"],
      createdAt: "2026-09-12",
      lastUsedAt: "2026-12-24",
      revokedAt: null,
      keyHash: crypto.createHash("sha256").update("seed-key-3").digest("hex"),
    },
  ];

  return { workspaces, customers, revenueSeries, activities, invoices, team, apiKeys };
}

function toPublicApiKey(record: StoredApiKey): ApiKeyRecord {
  return {
    id: record.id,
    workspaceId: record.workspaceId,
    name: record.name,
    prefix: record.prefix,
    scopes: [...record.scopes],
    createdAt: record.createdAt,
    lastUsedAt: record.lastUsedAt,
    revokedAt: record.revokedAt,
  };
}

export class InMemorySaasRepository implements SaasRepository {
  private workspaces: Workspace[];
  private customers: Customer[];
  private revenueSeries: Record<string, MonthlyRevenuePoint[]>;
  private activities: ActivityItem[];
  private invoices: Invoice[];
  private team: TeamMember[];
  private apiKeys: StoredApiKey[];

  constructor() {
    const seed = createSeedData();
    this.workspaces = seed.workspaces;
    this.customers = seed.customers;
    this.revenueSeries = seed.revenueSeries;
    this.activities = seed.activities;
    this.invoices = seed.invoices;
    this.team = seed.team;
    this.apiKeys = seed.apiKeys;
  }

  private findWorkspaceOrThrow(workspaceId: string): Workspace {
    const workspace = this.workspaces.find((w) => w.id === workspaceId);
    if (!workspace) {
      throw new NotFoundError(`Workspace "${workspaceId}" no encontrado.`);
    }
    return workspace;
  }

  listWorkspaces(): Workspace[] {
    return this.workspaces.map((w) => ({ ...w }));
  }

  getWorkspace(workspaceId: string): Workspace {
    return { ...this.findWorkspaceOrThrow(workspaceId) };
  }

  getOverview(workspaceId: string): DashboardOverview {
    const workspace = this.findWorkspaceOrThrow(workspaceId);
    const workspaceCustomers = this.customers.filter(
      (c) => c.workspaceId === workspaceId
    );
    const series = (this.revenueSeries[workspaceId] ?? []).map((p) => ({
      ...p,
    }));
    const kpis = calculateKpis(workspaceCustomers, series);
    const planBreakdown = calculatePlanBreakdown(workspaceCustomers);
    const recentActivity = this.activities
      .filter((a) => a.workspaceId === workspaceId)
      .slice(0, 8)
      .map((a) => ({ ...a }));
    const invoices = this.invoices
      .filter((i) => i.workspaceId === workspaceId)
      .map((i) => ({ ...i }));

    return {
      workspace: { ...workspace },
      kpis,
      revenueSeries: series,
      recentActivity,
      invoices,
      planBreakdown,
    };
  }

  updateWorkspace(input: UpdateWorkspaceInput): Workspace {
    if (input.plan !== undefined) {
      assertPermission(input.actorRole, "billing:manage");
    }
    if (
      input.name !== undefined ||
      input.billingEmail !== undefined ||
      input.webhookUrl !== undefined
    ) {
      assertPermission(input.actorRole, "settings:manage");
    }

    const workspace = this.findWorkspaceOrThrow(input.workspaceId);

    if (input.name !== undefined) {
      workspace.name = input.name;
    }
    if (input.billingEmail !== undefined) {
      workspace.billingEmail = input.billingEmail;
    }
    if (input.webhookUrl !== undefined) {
      workspace.webhookUrl = input.webhookUrl;
    }
    if (input.plan !== undefined && input.plan !== workspace.plan) {
      const limits = PLAN_LIMITS[input.plan];
      if (workspace.seatsUsed > limits.seatsLimit) {
        throw new ConflictError(
          `No se puede cambiar al plan ${input.plan.toUpperCase()}: el workspace usa ${workspace.seatsUsed} asientos y el límite es ${limits.seatsLimit}.`
        );
      }
      if (workspace.apiCallsUsed > limits.apiCallsLimit) {
        throw new ConflictError(
          `No se puede cambiar al plan ${input.plan.toUpperCase()}: el consumo actual (${workspace.apiCallsUsed.toLocaleString("es-MX")} llamadas API) supera el límite de ${limits.apiCallsLimit.toLocaleString("es-MX")}.`
        );
      }
      workspace.plan = input.plan;
      workspace.seatsLimit = limits.seatsLimit;
      workspace.apiCallsLimit = limits.apiCallsLimit;
      this.activities.unshift({
        id: `act_${crypto.randomBytes(4).toString("hex")}`,
        workspaceId: workspace.id,
        actor: "Administrador",
        action: `actualizó el plan del workspace a ${input.plan.toUpperCase()}`,
        target: workspace.name,
        category: "billing",
        createdAt: new Date().toISOString().slice(0, 16).replace("T", " "),
      });
    }

    return { ...workspace };
  }

  listCustomers(query: CustomerListQuery): CustomerListResult {
    this.findWorkspaceOrThrow(query.workspaceId);

    const search = query.search?.trim().toLowerCase() ?? "";
    const plan = query.plan ?? "all";
    const status = query.status ?? "all";
    const sortBy = query.sortBy ?? "createdAt";
    const sortDir = query.sortDir ?? "desc";
    const page = Math.max(1, query.page ?? 1);
    const pageSize = Math.min(50, Math.max(1, query.pageSize ?? 8));

    const filtered = this.customers.filter((customer) => {
      if (customer.workspaceId !== query.workspaceId) return false;
      if (plan !== "all" && customer.plan !== plan) return false;
      if (status !== "all" && customer.status !== status) return false;
      if (search) {
        const haystack =
          `${customer.company} ${customer.contactName} ${customer.email}`.toLowerCase();
        if (!haystack.includes(search)) return false;
      }
      return true;
    });

    const direction = sortDir === "asc" ? 1 : -1;
    filtered.sort((a, b) => {
      switch (sortBy) {
        case "company":
          return a.company.localeCompare(b.company, "es") * direction;
        case "plan":
          return (PLAN_ORDER[a.plan] - PLAN_ORDER[b.plan]) * direction;
        case "status":
          return a.status.localeCompare(b.status) * direction;
        case "mrr":
          return (a.mrr - b.mrr) * direction;
        case "createdAt":
        default:
          return a.createdAt.localeCompare(b.createdAt) * direction;
      }
    });

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * pageSize;
    const items = filtered.slice(start, start + pageSize).map((c) => ({ ...c }));
    const totalMrrFiltered = filtered.reduce(
      (sum, c) => sum + (c.status === "active" ? c.mrr : 0),
      0
    );

    return {
      items,
      total,
      page: safePage,
      pageSize,
      totalPages,
      totalMrrFiltered,
    };
  }

  createCustomer(input: CreateCustomerInput): Customer {
    this.findWorkspaceOrThrow(input.workspaceId);
    assertPermission(input.actorRole, "customers:create");

    const normalizedEmail = input.email.toLowerCase();
    const duplicate = this.customers.find(
      (c) =>
        c.workspaceId === input.workspaceId &&
        c.email.toLowerCase() === normalizedEmail
    );
    if (duplicate) {
      throw new ConflictError(
        `Ya existe un cliente registrado con el correo ${input.email}.`
      );
    }

    const today = new Date().toISOString().slice(0, 10);
    const created: Customer = {
      id: `cus_${crypto.randomBytes(4).toString("hex")}`,
      workspaceId: input.workspaceId,
      company: input.company,
      contactName: input.contactName,
      email: normalizedEmail,
      plan: input.plan,
      status: input.status,
      mrr: input.mrr,
      seats: input.seats,
      createdAt: today,
      lastActiveAt: today,
    };

    this.customers.unshift(created);
    this.activities.unshift({
      id: `act_${crypto.randomBytes(4).toString("hex")}`,
      workspaceId: input.workspaceId,
      actor: "Equipo comercial",
      action: `dio de alta cliente en plan ${input.plan.toUpperCase()}`,
      target: input.company,
      category: "customer",
      createdAt: new Date().toISOString().slice(0, 16).replace("T", " "),
    });

    return { ...created };
  }

  listTeam(workspaceId: string): TeamMember[] {
    this.findWorkspaceOrThrow(workspaceId);
    return this.team
      .filter((m) => m.workspaceId === workspaceId)
      .map((m) => ({ ...m }));
  }

  inviteMember(input: InviteMemberInput): TeamMember {
    const workspace = this.findWorkspaceOrThrow(input.workspaceId);

    if (!canInviteRole(input.actorRole, input.role)) {
      throw new AuthorizationError(
        "No tienes permisos suficientes para invitar a un integrante con ese rol."
      );
    }

    const normalizedEmail = input.email.toLowerCase();
    const existing = this.team.find(
      (m) =>
        m.workspaceId === input.workspaceId &&
        m.email.toLowerCase() === normalizedEmail
    );
    if (existing) {
      throw new ConflictError(
        `El correo ${input.email} ya pertenece a este workspace.`
      );
    }

    const currentMembers = this.team.filter(
      (m) => m.workspaceId === input.workspaceId
    );
    if (currentMembers.length >= workspace.seatsLimit) {
      throw new ConflictError(
        `Se alcanzó el límite de ${workspace.seatsLimit} asientos del plan actual.`
      );
    }

    const created: TeamMember = {
      id: `mem_${crypto.randomBytes(4).toString("hex")}`,
      workspaceId: input.workspaceId,
      name: input.name,
      email: normalizedEmail,
      role: input.role,
      status: "invited",
      joinedAt: new Date().toISOString().slice(0, 10),
      lastSeenAt: null,
    };

    this.team.push(created);
    workspace.seatsUsed = currentMembers.length + 1;
    this.activities.unshift({
      id: `act_${crypto.randomBytes(4).toString("hex")}`,
      workspaceId: input.workspaceId,
      actor: "Equipo",
      action: `invitó a ${input.name} como ${input.role}`,
      target: normalizedEmail,
      category: "team",
      createdAt: new Date().toISOString().slice(0, 16).replace("T", " "),
    });

    return { ...created };
  }

  updateMemberRole(input: UpdateMemberRoleInput): TeamMember {
    this.findWorkspaceOrThrow(input.workspaceId);

    const member = this.team.find(
      (m) => m.workspaceId === input.workspaceId && m.id === input.memberId
    );
    if (!member) {
      throw new NotFoundError("Integrante no encontrado en este workspace.");
    }

    if (!canAssignRole(input.actorRole, member.role, input.role)) {
      throw new AuthorizationError(
        "No tienes permisos suficientes para asignar ese rol."
      );
    }

    if (member.role === "owner" && member.status === "active" && input.role !== "owner") {
      const activeOwnerCount = this.team.filter(
        (m) =>
          m.workspaceId === input.workspaceId &&
          m.role === "owner" &&
          m.status === "active"
      ).length;
      if (activeOwnerCount <= 1) {
        throw new ConflictError(
          "El workspace debe mantener al menos un propietario activo."
        );
      }
    }

    member.role = input.role;
    this.activities.unshift({
      id: `act_${crypto.randomBytes(4).toString("hex")}`,
      workspaceId: input.workspaceId,
      actor: "Equipo",
      action: `cambió el rol de ${member.name} a ${input.role}`,
      target: member.email,
      category: "team",
      createdAt: new Date().toISOString().slice(0, 16).replace("T", " "),
    });

    return { ...member };
  }

  listApiKeys(workspaceId: string): ApiKeyRecord[] {
    this.findWorkspaceOrThrow(workspaceId);
    return this.apiKeys
      .filter((k) => k.workspaceId === workspaceId)
      .map(toPublicApiKey);
  }

  createApiKey(input: CreateApiKeyInput): CreatedApiKey {
    this.findWorkspaceOrThrow(input.workspaceId);
    assertPermission(input.actorRole, "keys:manage");

    const rawToken = crypto.randomBytes(24).toString("base64url");
    const secret = `nsk_live_${rawToken}`;
    const prefix = secret.slice(0, 13);
    const keyHash = crypto.createHash("sha256").update(secret).digest("hex");

    const stored: StoredApiKey = {
      id: `key_${crypto.randomBytes(4).toString("hex")}`,
      workspaceId: input.workspaceId,
      name: input.name,
      prefix,
      scopes: [...input.scopes],
      createdAt: new Date().toISOString().slice(0, 10),
      lastUsedAt: null,
      revokedAt: null,
      keyHash,
    };

    this.apiKeys.unshift(stored);
    this.activities.unshift({
      id: `act_${crypto.randomBytes(4).toString("hex")}`,
      workspaceId: input.workspaceId,
      actor: "Seguridad",
      action: `generó llave de API "${input.name}"`,
      target: prefix,
      category: "security",
      createdAt: new Date().toISOString().slice(0, 16).replace("T", " "),
    });

    return {
      record: toPublicApiKey(stored),
      secret,
    };
  }

  revokeApiKey(input: RevokeApiKeyInput): ApiKeyRecord {
    this.findWorkspaceOrThrow(input.workspaceId);
    assertPermission(input.actorRole, "keys:manage");

    const record = this.apiKeys.find(
      (k) => k.workspaceId === input.workspaceId && k.id === input.keyId
    );
    if (!record) {
      throw new NotFoundError("Llave de API no encontrada.");
    }

    if (!record.revokedAt) {
      record.revokedAt = new Date().toISOString().slice(0, 10);
      this.activities.unshift({
        id: `act_${crypto.randomBytes(4).toString("hex")}`,
        workspaceId: input.workspaceId,
        actor: "Seguridad",
        action: `revocó la llave "${record.name}"`,
        target: record.prefix,
        category: "security",
        createdAt: new Date().toISOString().slice(0, 16).replace("T", " "),
      });
    }

    return toPublicApiKey(record);
  }

  verifyApiKey(workspaceId: string, secret: string): ApiKeyRecord | null {
    this.findWorkspaceOrThrow(workspaceId);
    const candidateHash = crypto.createHash("sha256").update(secret).digest();
    for (const key of this.apiKeys) {
      if (key.workspaceId !== workspaceId || key.revokedAt !== null) continue;
      const storedHash = Buffer.from(key.keyHash, "hex");
      if (
        storedHash.length === candidateHash.length &&
        crypto.timingSafeEqual(storedHash, candidateHash)
      ) {
        key.lastUsedAt = new Date().toISOString().slice(0, 10);
        return toPublicApiKey(key);
      }
    }
    return null;
  }
}

export function createInMemoryRepository(): SaasRepository {
  return new InMemorySaasRepository();
}

const globalForRepo = globalThis as unknown as {
  __saasRepository?: SaasRepository;
};

export function getRepository(): SaasRepository {
  if (!globalForRepo.__saasRepository) {
    globalForRepo.__saasRepository = createInMemoryRepository();
  }
  return globalForRepo.__saasRepository;
}
