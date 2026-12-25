import type {
  Currency,
  Customer,
  DashboardKpis,
  MonthlyRevenuePoint,
  PlanTier,
} from "./types";

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function calculateKpis(
  customers: Customer[],
  revenueSeries: MonthlyRevenuePoint[]
): DashboardKpis {
  let mrr = 0;
  let activeCustomers = 0;
  let trialingCustomers = 0;
  let pastDueCustomers = 0;

  for (const customer of customers) {
    if (customer.status === "active") {
      mrr += customer.mrr;
      activeCustomers += 1;
    } else if (customer.status === "trialing") {
      trialingCustomers += 1;
    } else if (customer.status === "past_due") {
      pastDueCustomers += 1;
    }
  }

  const latestPoint = revenueSeries[revenueSeries.length - 1];
  const previousPoint = revenueSeries[revenueSeries.length - 2];

  const previousMrr = previousPoint ? previousPoint.mrr : 0;
  const mrrDeltaPct =
    previousMrr > 0 ? round2(((mrr - previousMrr) / previousMrr) * 100) : 0;

  const churnRatePct =
    previousMrr > 0 && latestPoint
      ? round2((latestPoint.churnedMrr / previousMrr) * 100)
      : 0;

  // Retención neta de ingresos (NRR): excluye clientes nuevos (newMrr)
  // y contempla expansión, contracción y churn sobre la base del mes previo.
  const netRetentionPct =
    previousMrr > 0 && latestPoint
      ? round2(
          ((previousMrr +
            latestPoint.expansionMrr -
            latestPoint.contractionMrr -
            latestPoint.churnedMrr) /
            previousMrr) *
            100
        )
      : 100;

  const arpa = activeCustomers > 0 ? round2(mrr / activeCustomers) : 0;

  return {
    mrr: round2(mrr),
    previousMrr: round2(previousMrr),
    mrrDeltaPct,
    activeCustomers,
    trialingCustomers,
    pastDueCustomers,
    churnRatePct,
    netRetentionPct,
    arpa,
  };
}

export function calculatePlanBreakdown(
  customers: Customer[]
): Record<PlanTier, { count: number; mrr: number }> {
  const breakdown: Record<PlanTier, { count: number; mrr: number }> = {
    starter: { count: 0, mrr: 0 },
    pro: { count: 0, mrr: 0 },
    enterprise: { count: 0, mrr: 0 },
  };

  for (const customer of customers) {
    if (customer.status === "canceled") continue;
    breakdown[customer.plan].count += 1;
    if (customer.status === "active") {
      breakdown[customer.plan].mrr = round2(
        breakdown[customer.plan].mrr + customer.mrr
      );
    }
  }

  return breakdown;
}

export function formatCurrency(amount: number, currency: Currency): string {
  const locale = currency === "MXN" ? "es-MX" : "en-US";
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatPercent(value: number, withSign = false): string {
  const rounded = round2(value);
  const sign = withSign && rounded > 0 ? "+" : "";
  return `${sign}${rounded.toFixed(1)}%`;
}

const FORMULA_PREFIX_PATTERN = /^[\t\r ]*[=+\-@\uFF1D\uFF0B\uFF0D\uFF20]/;

/**
 * Escapa una celda CSV y neutraliza prefijos de fórmulas (=, +, -, @, tab, CR
 * y variantes de ancho completo) para prevenir CSV formula injection.
 * Los valores numéricos finitos se serializan directamente sin prefijo.
 */
export function sanitizeCsvCell(
  value: string | number | null | undefined
): string {
  if (value === null || value === undefined) {
    return "";
  }
  if (typeof value === "number") {
    return Number.isFinite(value) ? String(value) : "";
  }

  const raw = String(value);
  const neutralized =
    FORMULA_PREFIX_PATTERN.test(raw) ||
    raw.startsWith("\t") ||
    raw.startsWith("\r")
      ? `'${raw}`
      : raw;

  if (/[",;\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function customersToCsv(customers: Customer[]): string {
  const headers = [
    "ID",
    "Empresa",
    "Contacto",
    "Correo",
    "Plan",
    "Estado",
    "MRR",
    "Asientos",
    "Alta",
  ];

  const rows = customers.map((customer) =>
    [
      customer.id,
      customer.company,
      customer.contactName,
      customer.email,
      customer.plan,
      customer.status,
      customer.mrr,
      customer.seats,
      customer.createdAt,
    ]
      .map((cell) => sanitizeCsvCell(cell))
      .join(",")
  );

  return [headers.join(","), ...rows].join("\r\n");
}
