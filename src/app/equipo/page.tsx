"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Check, Minus, UserPlus } from "lucide-react";
import { Card, RoleBadge } from "@/components/ui-badges";
import { useWorkspace } from "@/components/workspace-context";
import { ROLES, ROLE_LABELS, type RoleMatrixRow } from "@/lib/rbac";
import type { Role, TeamMember } from "@/lib/types";

export default function TeamPage() {
  const { workspaceId, actorRole, setActorRole } = useWorkspace();
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [matrix, setMatrix] = useState<RoleMatrixRow[]>([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("member");
  const [feedback, setFeedback] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const fetchTeam = useCallback(async () => {
    const res = await fetch(
      `/api/team?workspaceId=${encodeURIComponent(workspaceId)}`,
      { cache: "no-store" }
    );
    if (!res.ok) return;
    const data = (await res.json()) as {
      members: TeamMember[];
      matrix: RoleMatrixRow[];
    };
    setMembers(data.members);
    setMatrix(data.matrix);
  }, [workspaceId]);

  useEffect(() => {
    void fetchTeam();
  }, [fetchTeam]);

  async function handleInvite(event: React.FormEvent) {
    event.preventDefault();
    setFeedback(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/team", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId,
          name,
          email,
          role,
          actorRole,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: data.error ?? "No se pudo enviar la invitación.",
        });
        return;
      }
      setName("");
      setEmail("");
      setFeedback({ type: "ok", text: "Invitación registrada correctamente." });
      await fetchTeam();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRoleChange(memberId: string, nextRole: Role) {
    setFeedback(null);
    const res = await fetch("/api/team", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        workspaceId,
        memberId,
        role: nextRole,
        actorRole,
      }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setFeedback({
        type: "error",
        text: data.error ?? "No se pudo cambiar el rol.",
      });
      return;
    }
    setFeedback({ type: "ok", text: "Rol actualizado." });
    await fetchTeam();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Equipo y RBAC
          </h1>
          <p className="text-sm text-fg-muted">
            Control de acceso basado en roles aplicado en{" "}
            <code className="rounded bg-surface-muted px-1 py-0.5 text-xs">
              src/lib/rbac.ts
            </code>{" "}
            y validado en{" "}
            <code className="rounded bg-surface-muted px-1 py-0.5 text-xs">
              /api/team
            </code>
            .
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs">
          <span className="text-fg-muted">Simular sesión como:</span>
          <select
            aria-label="Rol de sesión simulada"
            value={actorRole}
            onChange={(e) => setActorRole(e.target.value as Role)}
            className="rounded border border-border bg-surface px-2 py-1 font-medium text-fg"
          >
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-lg border px-4 py-2.5 text-xs font-medium ${
            feedback.type === "error"
              ? "border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300"
              : "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Listado de integrantes + Invitar */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="mb-3 text-base font-semibold">
            Integrantes ({members.length})
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs text-fg-muted">
                  <th className="py-2 pr-3 font-medium">Integrante</th>
                  <th className="px-3 py-2 font-medium">Estado</th>
                  <th className="pl-3 py-2 text-right font-medium">Rol</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {members.map((member) => (
                  <tr key={member.id}>
                    <td className="py-3 pr-3">
                      <p className="font-medium">{member.name}</p>
                      <p className="text-xs text-fg-muted">{member.email}</p>
                    </td>
                    <td className="px-3 py-3 text-xs text-fg-muted">
                      {member.status === "active" ? "Activo" : "Invitado"}
                    </td>
                    <td className="pl-3 py-3 text-right">
                      <select
                        aria-label={`Rol de ${member.name}`}
                        value={member.role}
                        onChange={(e) =>
                          handleRoleChange(member.id, e.target.value as Role)
                        }
                        className="rounded-md border border-border bg-surface px-2 py-1 text-xs font-medium"
                      >
                        {ROLES.map((r) => (
                          <option key={r} value={r}>
                            {ROLE_LABELS[r]}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card>
          <h2 className="mb-3 flex items-center gap-2 text-base font-semibold">
            <UserPlus className="h-4 w-4" /> Invitar integrante
          </h2>
          <form onSubmit={handleInvite} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-fg-muted">
                Nombre completo
              </label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej. Ana Lucía Gómez"
                className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-fg-muted">
                Correo corporativo
              </label>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ana@empresa.mx"
                className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-fg-muted">
                Rol inicial
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as Role)}
                className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-accent px-3.5 py-2 text-xs font-medium text-accent-fg hover:opacity-90 disabled:opacity-50"
            >
              {submitting ? "Enviando..." : "Enviar invitación"}
            </button>
          </form>
        </Card>
      </div>

      {/* Matriz RBAC */}
      <Card>
        <h2 className="mb-3 text-base font-semibold">Matriz de permisos</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[540px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-border text-fg-muted">
                <th className="py-2 pr-4 font-medium">Permiso</th>
                {ROLES.map((r) => (
                  <th key={r} className="px-3 py-2 text-center font-medium">
                    <RoleBadge role={r} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {matrix.map((row) => (
                <tr key={row.permission}>
                  <td className="py-2.5 pr-4 text-sm text-fg">
                    <span>{row.label}</span>
                    <span className="ml-2 font-mono text-[11px] text-fg-muted">
                      {row.permission}
                    </span>
                  </td>
                  {ROLES.map((r) => (
                    <td key={r} className="px-3 py-2.5 text-center">
                      {row.roles[r] ? (
                        <Check className="mx-auto h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Minus className="mx-auto h-4 w-4 text-fg-muted/40" />
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
