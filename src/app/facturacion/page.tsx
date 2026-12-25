"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Check, Download } from "lucide-react";
import { Card, PlanBadge } from "@/components/ui-badges";
import { useWorkspace } from "@/components/workspace-context";
import { formatCurrency } from "@/lib/metrics";
import type { DashboardOverview, Invoice, PlanTier } from "@/lib/types";

const PLANS: {
  id: PlanTier;
  name: string;
  priceMxn: number;
  priceUsd: number;
  seats: string;
  apiCalls: string;
  summary: string;
}[] = [
  {
    id: "starter",
    name: "Starter",
    priceMxn: 9900,
    priceUsd: 149,
    seats: "10 asientos",
    apiCalls: "50,000 llamadas API/mes",
    summary: "Ideal para equipos pequeños validando operación recurrente.",
  },
  {
    id: "pro",
    name: "Pro",
    priceMxn: 14900,
    priceUsd: 390,
    seats: "25 asientos",
    apiCalls: "250,000 llamadas API/mes",
    summary: "Control granular de permisos, webhooks y mayor cuota de API.",
  },
  {
    id: "enterprise",
    name: "Enterprise",
    priceMxn: 34900,
    priceUsd: 990,
    seats: "100 asientos",
    apiCalls: "2,000,000 llamadas API/mes",
    summary: "Operación multi-equipo de alto volumen con SLA dedicado.",
  },
];

export default function BillingPage() {
  const { workspaceId, actorRole, refreshWorkspaces } = useWorkspace();
  const [overview, setOverview] = useState<DashboardOverview | null>(null);
  const [updatingPlan, setUpdatingPlan] = useState<PlanTier | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadBilling = useCallback(async () => {
    const res = await fetch(
      `/api/workspace?workspaceId=${encodeURIComponent(workspaceId)}`,
      { cache: "no-store" }
    );
    if (!res.ok) return;
    const data = (await res.json()) as { overview: DashboardOverview };
    setOverview(data.overview);
  }, [workspaceId]);

  useEffect(() => {
    void loadBilling();
  }, [loadBilling]);

  async function handlePlanChange(nextPlan: PlanTier) {
    setFeedback(null);
    setUpdatingPlan(nextPlan);
    try {
      const res = await fetch("/api/workspace", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId,
          plan: nextPlan,
          actorRole,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFeedback(data.error ?? "No se pudo cambiar el plan.");
        return;
      }
      setFeedback(`Plan actualizado a ${nextPlan.toUpperCase()}.`);
      await Promise.all([loadBilling(), refreshWorkspaces()]);
    } finally {
      setUpdatingPlan(null);
    }
  }

  function downloadReceipt(invoice: Invoice) {
    const lines = [
      `Comprobante de factura ${invoice.number}`,
      `Workspace: ${overview?.workspace.name ?? workspaceId}`,
      `Periodo: ${invoice.periodLabel}`,
      `Fecha de emisión: ${invoice.issuedAt}`,
      `Importe: ${formatCurrency(invoice.amount, invoice.currency)} ${invoice.currency}`,
      `Estado: ${invoice.status === "paid" ? "Pagada" : invoice.status}`,
    ].join("\n");

    const blob = new Blob([lines], { type: "text/plain;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${invoice.number}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (!overview) {
    return (
      <div className="h-40 animate-pulse rounded-xl border border-border bg-surface" />
    );
  }

  const { workspace, invoices } = overview;
  const seatsPct = Math.min(
    100,
    Math.round((workspace.seatsUsed / Math.max(workspace.seatsLimit, 1)) * 100)
  );
  const apiPct = Math.min(
    100,
    Math.round(
      (workspace.apiCallsUsed / Math.max(workspace.apiCallsLimit, 1)) * 100
    )
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Facturación</h1>
        <p className="text-sm text-fg-muted">
          Consumo actual, cambio de plan y comprobantes de{" "}
          <span className="font-medium text-fg">{workspace.name}</span>.
        </p>
      </div>

      {/* Uso actual */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs text-fg-muted">Plan contratado</p>
            <div className="mt-1 flex items-center gap-2">
              <h2 className="text-lg font-semibold capitalize">
                Plan {workspace.plan}
              </h2>
              <PlanBadge plan={workspace.plan} />
            </div>
          </div>
          <p className="text-xs text-fg-muted">
            Correo de facturación:{" "}
            <span className="font-medium text-fg">{workspace.billingEmail}</span>
          </p>
        </div>

        <div className="mt-5 grid gap-5 md:grid-cols-2">
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="font-medium">Asientos del equipo</span>
              <span className="text-fg-muted tabular-nums">
                {workspace.seatsUsed} / {workspace.seatsLimit} ({seatsPct}%)
              </span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-surface-muted">
              <div
                className="h-full rounded-full bg-sky-600 dark:bg-sky-400"
                style={{ width: `${seatsPct}%` }}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="font-medium">Llamadas de API este mes</span>
              <span className="text-fg-muted tabular-nums">
                {workspace.apiCallsUsed.toLocaleString("es-MX")} /{" "}
                {workspace.apiCallsLimit.toLocaleString("es-MX")} ({apiPct}%)
              </span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-surface-muted">
              <div
                className="h-full rounded-full bg-emerald-600 dark:bg-emerald-400"
                style={{ width: `${apiPct}%` }}
              />
            </div>
          </div>
        </div>
      </Card>

      {/* Planes */}
      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold">Cambiar plan</h2>
          {feedback && (
            <p className="text-xs font-medium text-sky-700 dark:text-sky-400">
              {feedback}
            </p>
          )}
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {PLANS.map((plan) => {
            const isCurrent = workspace.plan === plan.id;
            const price =
              workspace.currency === "MXN" ? plan.priceMxn : plan.priceUsd;
            return (
              <Card
                key={plan.id}
                className={
                  isCurrent ? "ring-2 ring-sky-500 dark:ring-sky-400" : ""
                }
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-semibold">{plan.name}</h3>
                  {isCurrent && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-sky-700 dark:text-sky-400">
                      <Check className="h-3.5 w-3.5" /> Actual
                    </span>
                  )}
                </div>
                <p className="mt-2 text-2xl font-semibold tabular-nums">
                  {formatCurrency(price, workspace.currency)}
                  <span className="text-xs font-normal text-fg-muted">
                    /mes
                  </span>
                </p>
                <p className="mt-2 text-xs text-fg-muted">{plan.summary}</p>
                <ul className="mt-3 space-y-1 text-xs text-fg">
                  <li>· {plan.seats}</li>
                  <li>· {plan.apiCalls}</li>
                </ul>
                <button
                  type="button"
                  disabled={isCurrent || updatingPlan !== null}
                  onClick={() => handlePlanChange(plan.id)}
                  className="mt-4 w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-xs font-medium text-fg hover:bg-accent hover:text-accent-fg disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isCurrent
                    ? "Plan activo"
                    : updatingPlan === plan.id
                      ? "Actualizando..."
                      : `Cambiar a ${plan.name}`}
                </button>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Historial de facturas */}
      <Card>
        <h2 className="mb-3 text-base font-semibold">Historial de facturas</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[540px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs text-fg-muted">
                <th className="py-2 pr-4 font-medium">Folio</th>
                <th className="px-3 py-2 font-medium">Concepto</th>
                <th className="px-3 py-2 font-medium">Emisión</th>
                <th className="px-3 py-2 font-medium">Estado</th>
                <th className="px-3 py-2 text-right font-medium">Importe</th>
                <th className="pl-3 py-2 text-right font-medium">Comprobante</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {invoices.map((invoice) => (
                <tr key={invoice.id}>
                  <td className="py-3 pr-4 font-mono text-xs font-medium">
                    {invoice.number}
                  </td>
                  <td className="px-3 py-3">{invoice.periodLabel}</td>
                  <td className="px-3 py-3 text-xs text-fg-muted tabular-nums">
                    {invoice.issuedAt}
                  </td>
                  <td className="px-3 py-3">
                    <span className="inline-flex rounded-md bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                      {invoice.status === "paid" ? "Pagada" : invoice.status}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-right font-medium tabular-nums">
                    {formatCurrency(invoice.amount, invoice.currency)}
                  </td>
                  <td className="pl-3 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => downloadReceipt(invoice)}
                      className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1 text-xs font-medium hover:bg-surface-muted"
                    >
                      <Download className="h-3 w-3" /> Descargar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
