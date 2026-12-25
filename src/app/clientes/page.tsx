"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowUpDown,
  Download,
  Plus,
  Search,
  X,
} from "lucide-react";
import { Card, PlanBadge, StatusBadge } from "@/components/ui-badges";
import { useWorkspace } from "@/components/workspace-context";
import { customersToCsv, formatCurrency } from "@/lib/metrics";
import type {
  CustomerListResult,
  CustomerSortField,
  CustomerStatus,
  PlanTier,
  SortDirection,
} from "@/lib/types";

function CustomersContent() {
  const searchParams = useSearchParams();
  const initialSearch = searchParams.get("q") ?? "";
  const { workspaceId, activeWorkspace, actorRole } = useWorkspace();

  const [search, setSearch] = useState(initialSearch);
  const [plan, setPlan] = useState<PlanTier | "all">("all");
  const [status, setStatus] = useState<CustomerStatus | "all">("all");
  const [sortBy, setSortBy] = useState<CustomerSortField>("createdAt");
  const [sortDir, setSortDir] = useState<SortDirection>("desc");
  const [page, setPage] = useState(1);

  const [result, setResult] = useState<CustomerListResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  // Estado del formulario de alta
  const [company, setCompany] = useState("");
  const [contactName, setContactName] = useState("");
  const [email, setEmail] = useState("");
  const [newPlan, setNewPlan] = useState<PlanTier>("pro");
  const [newStatus, setNewStatus] = useState<CustomerStatus>("active");
  const [mrr, setMrr] = useState("16000");
  const [seats, setSeats] = useState("8");
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setSearch(initialSearch);
    setPage(1);
  }, [initialSearch]);

  const fetchCustomers = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({
      workspaceId,
      plan,
      status,
      sortBy,
      sortDir,
      page: String(page),
      pageSize: "6",
    });
    if (search.trim()) params.set("search", search.trim());

    try {
      const res = await fetch(`/api/customers?${params.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as CustomerListResult;
      setResult(data);
    } finally {
      setLoading(false);
    }
  }, [workspaceId, search, plan, status, sortBy, sortDir, page]);

  useEffect(() => {
    void fetchCustomers();
  }, [fetchCustomers]);

  function toggleSort(field: CustomerSortField) {
    if (sortBy === field) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(field);
      setSortDir("asc");
    }
    setPage(1);
  }

  async function handleExportCsv() {
    const params = new URLSearchParams({
      workspaceId,
      plan,
      status,
      sortBy,
      sortDir,
      page: "1",
      pageSize: "50",
    });
    if (search.trim()) params.set("search", search.trim());

    const res = await fetch(`/api/customers?${params.toString()}`, {
      cache: "no-store",
    });
    if (!res.ok) return;
    const data = (await res.json()) as CustomerListResult;
    const csv = customersToCsv(data.items);
    const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `clientes-${workspaceId}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleCreateCustomer(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/customers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId,
          company,
          contactName,
          email,
          plan: newPlan,
          status: newStatus,
          mrr: Number(mrr),
          seats: Number(seats),
          actorRole,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFormError(data.error ?? "No se pudo registrar el cliente.");
        return;
      }

      setCompany("");
      setContactName("");
      setEmail("");
      setModalOpen(false);
      setPage(1);
      await fetchCustomers();
    } finally {
      setSubmitting(false);
    }
  }

  const currency = activeWorkspace?.currency ?? "MXN";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Clientes</h1>
          <p className="text-sm text-fg-muted">
            Cuentas B2B, suscripciones activas y exportación CSV segura.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-2 text-xs font-medium text-fg hover:bg-surface-muted"
          >
            <Download className="h-3.5 w-3.5" />
            Exportar CSV
          </button>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-xs font-medium text-accent-fg hover:opacity-90"
          >
            <Plus className="h-3.5 w-3.5" />
            Nuevo cliente
          </button>
        </div>
      </div>

      {/* Filtros */}
      <Card>
        <div className="grid gap-3 md:grid-cols-4">
          <div className="relative md:col-span-2">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Buscar por empresa, contacto o correo..."
              className="w-full rounded-lg border border-border bg-surface py-2 pl-8 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <select
            aria-label="Filtrar por plan"
            value={plan}
            onChange={(e) => {
              setPlan(e.target.value as PlanTier | "all");
              setPage(1);
            }}
            className="rounded-lg border border-border bg-surface px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
          >
            <option value="all">Todos los planes</option>
            <option value="starter">Starter</option>
            <option value="pro">Pro</option>
            <option value="enterprise">Enterprise</option>
          </select>

          <select
            aria-label="Filtrar por estado"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as CustomerStatus | "all");
              setPage(1);
            }}
            className="rounded-lg border border-border bg-surface px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
          >
            <option value="all">Todos los estados</option>
            <option value="active">Activo</option>
            <option value="trialing">En prueba</option>
            <option value="past_due">Vencido</option>
            <option value="canceled">Cancelado</option>
          </select>
        </div>

        {/* Tabla */}
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs text-fg-muted">
                <th className="py-2.5 pr-4 font-medium">
                  <button
                    type="button"
                    onClick={() => toggleSort("company")}
                    className="inline-flex items-center gap-1 hover:text-fg"
                  >
                    Empresa <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-2.5 font-medium">Contacto</th>
                <th className="px-3 py-2.5 font-medium">
                  <button
                    type="button"
                    onClick={() => toggleSort("plan")}
                    className="inline-flex items-center gap-1 hover:text-fg"
                  >
                    Plan <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-2.5 font-medium">
                  <button
                    type="button"
                    onClick={() => toggleSort("status")}
                    className="inline-flex items-center gap-1 hover:text-fg"
                  >
                    Estado <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-2.5 text-right font-medium">
                  <button
                    type="button"
                    onClick={() => toggleSort("mrr")}
                    className="inline-flex items-center gap-1 hover:text-fg"
                  >
                    MRR <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="pl-3 py-2.5 text-right font-medium">
                  <button
                    type="button"
                    onClick={() => toggleSort("createdAt")}
                    className="inline-flex items-center gap-1 hover:text-fg"
                  >
                    Alta <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading && !result ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-fg-muted">
                    Cargando clientes...
                  </td>
                </tr>
              ) : result && result.items.length > 0 ? (
                result.items.map((customer) => (
                  <tr key={customer.id} className="hover:bg-surface-muted/50">
                    <td className="py-3 pr-4">
                      <p className="font-medium">{customer.company}</p>
                      <p className="text-xs text-fg-muted">
                        {customer.seats} asientos
                      </p>
                    </td>
                    <td className="px-3 py-3">
                      <p>{customer.contactName}</p>
                      <p className="text-xs text-fg-muted">{customer.email}</p>
                    </td>
                    <td className="px-3 py-3">
                      <PlanBadge plan={customer.plan} />
                    </td>
                    <td className="px-3 py-3">
                      <StatusBadge status={customer.status} />
                    </td>
                    <td className="px-3 py-3 text-right font-medium tabular-nums">
                      {formatCurrency(customer.mrr, currency)}
                    </td>
                    <td className="pl-3 py-3 text-right text-xs text-fg-muted tabular-nums">
                      {customer.createdAt}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-fg-muted">
                    No se encontraron clientes con los filtros actuales.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Paginación */}
        {result && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4 text-xs text-fg-muted">
            <span>
              Mostrando {result.items.length} de {result.total} cliente(s) · MRR
              activo filtrado:{" "}
              <strong className="text-fg tabular-nums">
                {formatCurrency(result.totalMrrFiltered, currency)}
              </strong>
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={result.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-md border border-border px-2.5 py-1 text-fg disabled:opacity-40"
              >
                Anterior
              </button>
              <span className="tabular-nums">
                Página {result.page} de {result.totalPages}
              </span>
              <button
                type="button"
                disabled={result.page >= result.totalPages}
                onClick={() => setPage((p) => Math.min(result.totalPages, p + 1))}
                className="rounded-md border border-border px-2.5 py-1 text-fg disabled:opacity-40"
              >
                Siguiente
              </button>
            </div>
          </div>
        )}
      </Card>

      {/* Modal nuevo cliente */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-customer-title"
        >
          <div className="w-full max-w-md rounded-xl border border-border bg-surface p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 id="modal-customer-title" className="text-base font-semibold">
                Registrar nuevo cliente
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-md p-1 text-fg-muted hover:bg-surface-muted"
                aria-label="Cerrar modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateCustomer} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-fg-muted">
                  Empresa
                </label>
                <input
                  required
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="Ej. Logística del Sur"
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-fg-muted">
                    Contacto principal
                  </label>
                  <input
                    required
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="Nombre y apellido"
                    className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-fg-muted">
                    Correo electrónico
                  </label>
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="contacto@empresa.mx"
                    className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-fg-muted">
                    Plan
                  </label>
                  <select
                    value={newPlan}
                    onChange={(e) => setNewPlan(e.target.value as PlanTier)}
                    className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"
                  >
                    <option value="starter">Starter</option>
                    <option value="pro">Pro</option>
                    <option value="enterprise">Enterprise</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-fg-muted">
                    Estado
                  </label>
                  <select
                    value={newStatus}
                    onChange={(e) =>
                      setNewStatus(e.target.value as CustomerStatus)
                    }
                    className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"
                  >
                    <option value="active">Activo</option>
                    <option value="trialing">En prueba</option>
                    <option value="past_due">Vencido</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-fg-muted">
                    MRR ({currency})
                  </label>
                  <input
                    required
                    type="number"
                    min={0}
                    value={mrr}
                    onChange={(e) => setMrr(e.target.value)}
                    className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-fg-muted">
                    Asientos
                  </label>
                  <input
                    required
                    type="number"
                    min={1}
                    value={seats}
                    onChange={(e) => setSeats(e.target.value)}
                    className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm tabular-nums"
                  />
                </div>
              </div>

              {formError && (
                <p className="text-xs text-rose-600 dark:text-rose-400">
                  {formError}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-border px-3.5 py-2 text-xs font-medium"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-accent px-4 py-2 text-xs font-medium text-accent-fg disabled:opacity-50"
                >
                  {submitting ? "Guardando..." : "Guardar cliente"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function CustomersPage() {
  return (
    <Suspense
      fallback={
        <div className="h-40 animate-pulse rounded-xl border border-border bg-surface" />
      }
    >
      <CustomersContent />
    </Suspense>
  );
}
