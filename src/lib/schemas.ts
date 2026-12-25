import { z } from "zod";

export const planTierSchema = z.enum(["starter", "pro", "enterprise"]);
export const customerStatusSchema = z.enum([
  "active",
  "trialing",
  "past_due",
  "canceled",
]);
export const roleSchema = z.enum(["owner", "admin", "member", "viewer"]);
export const apiKeyScopeSchema = z.enum([
  "read:customers",
  "write:customers",
  "read:billing",
  "read:metrics",
]);

const strictNumberSchema = z.union([
  z.number().finite(),
  z
    .string()
    .trim()
    .min(1, "Valor numérico requerido")
    .refine((val) => !Number.isNaN(Number(val)), "Debe ser un número válido")
    .transform((val) => Number(val)),
]);

export const workspaceIdSchema = z
  .string()
  .trim()
  .min(2, "Identificador de workspace inválido")
  .max(64)
  .regex(/^[a-z0-9_-]+$/i, "Identificador de workspace inválido");

export const customerQuerySchema = z.object({
  workspaceId: workspaceIdSchema.default("ws_norte"),
  search: z.string().trim().max(120).optional(),
  plan: z.union([planTierSchema, z.literal("all")]).default("all"),
  status: z.union([customerStatusSchema, z.literal("all")]).default("all"),
  sortBy: z
    .enum(["company", "plan", "status", "mrr", "createdAt"])
    .default("createdAt"),
  sortDir: z.enum(["asc", "desc"]).default("desc"),
  page: strictNumberSchema.pipe(z.number().int().min(1)).default(1),
  pageSize: strictNumberSchema.pipe(z.number().int().min(1).max(50)).default(8),
});

export const createCustomerSchema = z.object({
  workspaceId: workspaceIdSchema,
  company: z
    .string()
    .trim()
    .min(2, "El nombre de la empresa debe tener al menos 2 caracteres")
    .max(120),
  contactName: z
    .string()
    .trim()
    .min(2, "El nombre del contacto debe tener al menos 2 caracteres")
    .max(120),
  email: z.string().trim().email("Correo electrónico inválido").max(160),
  plan: planTierSchema,
  status: customerStatusSchema.default("active"),
  mrr: strictNumberSchema.pipe(
    z.number().finite().min(0, "El MRR no puede ser negativo").max(5_000_000)
  ),
  seats: strictNumberSchema.pipe(
    z.number().int().min(1, "Debe incluir al menos 1 asiento").max(10_000)
  ),
  // Solo para demostración local; en producción se obtiene de la sesión en servidor.
  actorRole: roleSchema.default("owner"),
});

export const inviteMemberSchema = z.object({
  workspaceId: workspaceIdSchema,
  name: z
    .string()
    .trim()
    .min(2, "El nombre debe tener al menos 2 caracteres")
    .max(120),
  email: z.string().trim().email("Correo electrónico inválido").max(160),
  role: roleSchema,
  actorRole: roleSchema.default("owner"),
});

export const updateMemberRoleSchema = z.object({
  workspaceId: workspaceIdSchema,
  memberId: z.string().trim().min(2).max(64),
  role: roleSchema,
  actorRole: roleSchema.default("owner"),
});

export const createApiKeySchema = z.object({
  workspaceId: workspaceIdSchema,
  name: z
    .string()
    .trim()
    .min(2, "El nombre de la llave debe tener al menos 2 caracteres")
    .max(80),
  scopes: z.array(apiKeyScopeSchema).min(1, "Selecciona al menos un alcance"),
  actorRole: roleSchema.default("owner"),
});

export const revokeApiKeySchema = z.object({
  workspaceId: workspaceIdSchema,
  keyId: z.string().trim().min(2).max(64),
  actorRole: roleSchema.default("owner"),
});

function isPrivateOrLocalHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host === "0.0.0.0" ||
    host === "::1" ||
    host.startsWith("fe80:") ||
    host.startsWith("fc") ||
    host.startsWith("fd")
  ) {
    return true;
  }

  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
  }

  return false;
}

const safeWebhookUrlSchema = z
  .string()
  .trim()
  .max(250)
  .refine(
    (value) => {
      if (value === "") return true;
      try {
        const parsed = new URL(value);
        if (parsed.protocol !== "https:") return false;
        if (parsed.username || parsed.password) return false;
        if (isPrivateOrLocalHost(parsed.hostname)) return false;
        return true;
      } catch {
        return false;
      }
    },
    {
      message:
        "La URL del webhook debe usar HTTPS público sin credenciales ni direcciones locales",
    }
  );

export const updateWorkspaceSchema = z
  .object({
    workspaceId: workspaceIdSchema,
    name: z.string().trim().min(2).max(100).optional(),
    billingEmail: z
      .string()
      .trim()
      .email("Correo de facturación inválido")
      .max(160)
      .optional(),
    webhookUrl: safeWebhookUrlSchema.optional(),
    plan: planTierSchema.optional(),
    actorRole: roleSchema.default("owner"),
  })
  .refine(
    (data) =>
      data.name !== undefined ||
      data.billingEmail !== undefined ||
      data.webhookUrl !== undefined ||
      data.plan !== undefined,
    { message: "Debes proporcionar al menos un campo para actualizar" }
  );
