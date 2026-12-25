"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  CreditCard,
  TrendingUp,
  Users,
} from "lucide-react";
import { RevenueChart } from "@/components/revenue-chart";
import { Card, PlanBadge } from "@/components/ui-badges";
import { useWorkspace } from "@/components/workspace-context";
import { formatCurrency, formatPercent } from "@/lib/metrics";
import type { DashboardOverview, PlanTier } from "@/lib/types";

export default function OverviewPage() {
  const { workspaceId } = useWorkspace();
  const [overview, setOverview] = useState<DashboardOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    fetch(`/api/workspace?workspaceId=${encodeURIComponent(workspaceId)}`, {
      cache: "no-store",
    })
      .then(async (res) => {
        if (!res.ok) throw new Error("No se pudo cargar el resumen.");
        return (await res.json()) as { overview: DashboardOverview };
      })
      .then((data) => {
        if (active) setOverview(data.overview);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Error inesperado.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [workspaceId]);

  if (loading && !overview) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-56 animate-pulse rounded-lg bg-surface-muted" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-xl border border-border bg-surface"
            />
          ))}
        </div>
      </div>
    );
  }

  if (error || !overview) {
    return (
      <Card>
        <p className="text-sm text-rose-600 dark:text-rose-400">
          {error ?? "Sin datos disponibles."}
        </p>
      </Card>
    );
  }

  const { workspace, kpis, revenueSeries, recentActivity, planBreakdown } =
    overview;
  const positiveDelta = kpis.mrrDeltaPct >= 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Resumen</h1>
          <p className="text-sm text-fg-muted">
            Métricas operativas de{" "}
            <span className="font-medium text-fg">{workspace.name}</span> · Plan{" "}
            {workspace.plan.toUpperCase()}
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/clientes"
            className="rounded-lg bg-accent px-3.5 py-2 text-xs font-medium text-accent-fg hover:opacity-90"
          >
            Ver clientes
          </Link>
          <Link
            href="/facturacion"
            className="rounded-lg border border-border bg-surface px-3.5 py-2 text-xs font-medium text-fg hover:bg-surface-muted"
          >
            Facturación
          </Link>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <div className="flex items-center justify-between text-xs font-medium text-fg-muted">
            <span>MRR actual</span>
            <TrendingUp className="h-4 w-4" />
          </div>
          <p className="mt-2 text-2xl font-semibold tabular-nums">
            {formatCurrency(kpis.mrr, workspace.currency)}
          </p>
          <div className="mt-1.5 flex items-center gap-1 text-xs">
            {positiveDelta ? (
              <ArrowUpRight className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <ArrowDownRight className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
            )}
            <span
              className={
                positiveDelta
                  ? "font-medium text-emerald-700 dark:text-emerald-400"
                  : "font-medium text-rose-700 dark:text-rose-400"
              }
            >
              {formatPercent(kpis.mrrDeltaPct, true)}
            </span>
            <span className="text-fg-muted">vs. mes anterior</span>
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between text-xs font-medium text-fg-muted">
            <span>Clientes activos</span>
            <Users className="h-4 w-4" />
          </div>
          <p className="mt-2 text-2xl font-semibold tabular-nums">
            {kpis.activeCustomers}
          </p>
          <p className="mt-1.5 text-xs text-fg-muted">
            {kpis.trialingCustomers} en prueba · {kpis.pastDueCustomers}{" "}
            vencido(s)
          </p>
        </Card>

        <Card>
          <div className="flex items-center justify-between text-xs font-medium text-fg-muted">
            <span>Churn mensual (MRR)</span>
            <Activity className="h-4 w-4" />
          </div>
          <p className="mt-2 text-2xl font-semibold tabular-nums">
            {formatPercent(kpis.churnRatePct)}
          </p>
          <p className="mt-1.5 text-xs text-fg-muted">
            ARPA promedio: {formatCurrency(kpis.arpa, workspace.currency)}
          </p>
        </Card>

        <Card>
          <div className="flex items-center justify-between text-xs font-medium text-fg-muted">
            <span>Retención neta (NRR)</span>
            <CreditCard className="h-4 w-4" />
          </div>
          <p className="mt-2 text-2xl font-semibold tabular-nums">
            {formatPercent(kpis.netRetentionPct)}
          </p>
          <p className="mt-1.5 text-xs text-fg-muted">
            Asientos: {workspace.seatsUsed}/{workspace.seatsLimit} usados
          </p>
        </Card>
      </div>

      {/* Gráfica + Distribución por plan */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="mb-3 text-base font-semibold">Ingresos recurrentes</h2>
          <RevenueChart data={revenueSeries} currency={workspace.currency} />
        </Card>

        <Card>
          <h2 className="mb-3 text-base font-semibold">
            Distribución por plan
          </h2>
          <div className="space-y-4">
            {(["enterprise", "pro", "starter"] as PlanTier[]).map((tier) => {
              const info = planBreakdown[tier];
              const share =
                kpis.mrr > 0 ? Math.round((info.mrr / kpis.mrr) * 100) : 0;
              return (
                <div key={tier} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <PlanBadge plan={tier} />
                      <span className="text-xs text-fg-muted">
                        {info.count} cuenta(s)
                      </span>
                    </div>
                    <span className="font-medium tabular-nums">
                      {formatCurrency(info.mrr, workspace.currency)}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-surface-muted">
                    <div
                      className="h-full rounded-full bg-sky-600 dark:bg-sky-400"
                      style={{ width: `${share}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      {/* Actividad reciente */}
      <Card>
        <h2 className="mb-3 text-base font-semibold">Actividad reciente</h2>
        <ul className="divide-y divide-border">
          {recentActivity.map((item) => (
            <li
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
            >
              <div>
                <span className="font-medium">{item.actor}</span>{" "}
                <span className="text-fg-muted">{item.action}</span>{" "}
                <span className="font-medium">{item.target}</span>
              </div>
              <time className="text-xs text-fg-muted tabular-nums">
                {item.createdAt}
              </time>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
