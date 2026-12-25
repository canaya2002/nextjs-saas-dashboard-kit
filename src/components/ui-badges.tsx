import React from "react";
import type { CustomerStatus, PlanTier, Role } from "@/lib/types";
import { ROLE_LABELS } from "@/lib/rbac";

const PLAN_STYLES: Record<PlanTier, string> = {
  starter: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200",
  pro: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300",
  enterprise: "bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300",
};

const PLAN_LABELS: Record<PlanTier, string> = {
  starter: "Starter",
  pro: "Pro",
  enterprise: "Enterprise",
};

const STATUS_STYLES: Record<CustomerStatus, string> = {
  active: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  trialing: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  past_due: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300",
  canceled: "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400",
};

const STATUS_LABELS: Record<CustomerStatus, string> = {
  active: "Activo",
  trialing: "En prueba",
  past_due: "Vencido",
  canceled: "Cancelado",
};

export function PlanBadge({ plan }: { plan: PlanTier }) {
  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${PLAN_STYLES[plan]}`}
    >
      {PLAN_LABELS[plan]}
    </span>
  );
}

export function StatusBadge({ status }: { status: CustomerStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[status]}`}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}

export function RoleBadge({ role }: { role: Role }) {
  const tone =
    role === "owner"
      ? "bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300"
      : role === "admin"
        ? "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300"
        : role === "member"
          ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
          : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300";

  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${tone}`}
    >
      {ROLE_LABELS[role]}
    </span>
  );
}

export function Card({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-xl border border-border bg-surface p-5 shadow-sm ${className}`}
    >
      {children}
    </section>
  );
}
