"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Check, Copy, KeyRound, Trash2 } from "lucide-react";
import { Card } from "@/components/ui-badges";
import { useWorkspace } from "@/components/workspace-context";
import type { ApiKeyRecord, DashboardOverview } from "@/lib/types";

const AVAILABLE_SCOPES = [
  { id: "read:customers", label: "Leer clientes" },
  { id: "write:customers", label: "Crear clientes" },
  { id: "read:billing", label: "Leer facturación" },
  { id: "read:metrics", label: "Leer métricas" },
] as const;

export default function SettingsPage() {
  const { workspaceId, actorRole, refreshWorkspaces } = useWorkspace();

  // Workspace form
  const [wsName, setWsName] = useState("");
  const [billingEmail, setBillingEmail] = useState("");
  const [webhookUrl, setWebhookUrl] = useState("");
  const [wsStatus, setWsStatus] = useState<string | null>(null);
  const [savingWs, setSavingWs] = useState(false);

  // API keys
  const [keys, setKeys] = useState<ApiKeyRecord[]>([]);
  const [keyName, setKeyName] = useState("");
  const [selectedScopes, setSelectedScopes] = useState<string[]>([
    "read:customers",
    "read:metrics",
  ]);
  const [newSecret, setNewSecret] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [keyError, setKeyError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    const [wsRes, keysRes] = await Promise.all([
      fetch(`/api/workspace?workspaceId=${encodeURIComponent(workspaceId)}`, {
        cache: "no-store",
      }),
      fetch(`/api/keys?workspaceId=${encodeURIComponent(workspaceId)}`, {
        cache: "no-store",
      }),
    ]);

    if (wsRes.ok) {
      const data = (await wsRes.json()) as { overview: DashboardOverview };
      setWsName(data.overview.workspace.name);
      setBillingEmail(data.overview.workspace.billingEmail);
      setWebhookUrl(data.overview.workspace.webhookUrl);
    }
    if (keysRes.ok) {
      const data = (await keysRes.json()) as { keys: ApiKeyRecord[] };
      setKeys(data.keys);
    }
  }, [workspaceId]);

  useEffect(() => {
    setNewSecret(null);
    setWsStatus(null);
    setKeyError(null);
    void loadData();
  }, [loadData]);

  async function handleSaveWorkspace(event: React.FormEvent) {
    event.preventDefault();
    setWsStatus(null);
    setSavingWs(true);
    try {
      const res = await fetch("/api/workspace", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId,
          name: wsName,
          billingEmail,
          webhookUrl,
          actorRole,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setWsStatus(data.error ?? "No se pudieron guardar los cambios.");
        return;
      }
      setWsStatus("Configuración guardada.");
      await refreshWorkspaces();
    } finally {
      setSavingWs(false);
    }
  }

  function toggleScope(scope: string) {
    setSelectedScopes((prev) =>
      prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope]
    );
  }

  async function handleCreateKey(event: React.FormEvent) {
    event.preventDefault();
    setKeyError(null);
    setNewSecret(null);

    const res = await fetch("/api/keys", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        workspaceId,
        name: keyName,
        scopes: selectedScopes,
        actorRole,
      }),
    });
    const data = (await res.json()) as {
      secret?: string;
      error?: string;
    };
    if (!res.ok) {
      setKeyError(data.error ?? "No se pudo crear la llave.");
      return;
    }

    setKeyName("");
    setNewSecret(data.secret ?? null);
    setCopied(false);
    await loadData();
  }

  async function handleRevokeKey(keyId: string) {
    setKeyError(null);
    const res = await fetch(
      `/api/keys?workspaceId=${encodeURIComponent(workspaceId)}&keyId=${encodeURIComponent(keyId)}&actorRole=${encodeURIComponent(actorRole)}`,
      { method: "DELETE" }
    );
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setKeyError(data.error ?? "No se pudo revocar la llave.");
      return;
    }
    await loadData();
  }

  async function copySecret() {
    if (!newSecret) return;
    await navigator.clipboard.writeText(newSecret);
    setCopied(true);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Configuración</h1>
        <p className="text-sm text-fg-muted">
          Datos del workspace, webhook saliente y gestión de llaves de API.
        </p>
      </div>

      {/* Datos del workspace y webhook */}
      <Card>
        <h2 className="mb-4 text-base font-semibold">
          General y webhook de eventos
        </h2>
        <form onSubmit={handleSaveWorkspace} className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-fg-muted">
                Nombre del workspace
              </label>
              <input
                required
                value={wsName}
                onChange={(e) => setWsName(e.target.value)}
                className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-fg-muted">
                Correo de facturación
              </label>
              <input
                required
                type="email"
                value={billingEmail}
                onChange={(e) => setBillingEmail(e.target.value)}
                className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-fg-muted">
              URL de webhook (HTTPS)
            </label>
            <input
              type="url"
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
              placeholder="https://api.tuempresa.com/webhooks/eventos"
              className="w-full rounded-lg border border-border bg-surface px-3 py-2 font-mono text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-fg-muted">{wsStatus ?? ""}</span>
            <button
              type="submit"
              disabled={savingWs}
              className="rounded-lg bg-accent px-4 py-2 text-xs font-medium text-accent-fg hover:opacity-90 disabled:opacity-50"
            >
              {savingWs ? "Guardando..." : "Guardar cambios"}
            </button>
          </div>
        </form>
      </Card>

      {/* Llaves de API */}
      <Card>
        <div className="mb-4 flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-fg-muted" />
          <h2 className="text-base font-semibold">Llaves de API</h2>
        </div>

        <form
          onSubmit={handleCreateKey}
          className="space-y-3 rounded-lg border border-border bg-surface-muted/40 p-4"
        >
          <div className="grid gap-3 md:grid-cols-3">
            <div className="md:col-span-2">
              <label className="mb-1 block text-xs font-medium text-fg-muted">
                Nombre descriptivo
              </label>
              <input
                required
                value={keyName}
                onChange={(e) => setKeyName(e.target.value)}
                placeholder="Ej. Sincronización contable"
                className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                className="w-full rounded-lg bg-accent px-4 py-2 text-xs font-medium text-accent-fg hover:opacity-90"
              >
                Generar llave
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-1">
            {AVAILABLE_SCOPES.map((scope) => (
              <label
                key={scope.id}
                className="inline-flex cursor-pointer items-center gap-1.5 text-xs"
              >
                <input
                  type="checkbox"
                  checked={selectedScopes.includes(scope.id)}
                  onChange={() => toggleScope(scope.id)}
                />
                <span>{scope.label}</span>
              </label>
            ))}
          </div>

          {keyError && (
            <p className="text-xs text-rose-600 dark:text-rose-400">
              {keyError}
            </p>
          )}
        </form>

        {newSecret && (
          <div className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
            <p className="font-semibold">
              Guarda esta llave ahora; no se volverá a mostrar completa:
            </p>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded bg-surface px-3 py-2 font-mono text-xs text-fg">
              <span className="break-all">{newSecret}</span>
              <button
                type="button"
                onClick={copySecret}
                className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-[11px] font-sans font-medium"
              >
                {copied ? (
                  <>
                    <Check className="h-3 w-3" /> Copiada
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" /> Copiar
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[540px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs text-fg-muted">
                <th className="py-2 pr-3 font-medium">Nombre</th>
                <th className="px-3 py-2 font-medium">Prefijo</th>
                <th className="px-3 py-2 font-medium">Alcances</th>
                <th className="px-3 py-2 font-medium">Estado</th>
                <th className="pl-3 py-2 text-right font-medium">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {keys.map((item) => (
                <tr key={item.id}>
                  <td className="py-3 pr-3 font-medium">{item.name}</td>
                  <td className="px-3 py-3 font-mono text-xs">
                    {item.prefix}••••••••
                  </td>
                  <td className="px-3 py-3 text-xs text-fg-muted">
                    {item.scopes.join(", ")}
                  </td>
                  <td className="px-3 py-3 text-xs">
                    {item.revokedAt ? (
                      <span className="text-rose-600 dark:text-rose-400">
                        Revocada ({item.revokedAt})
                      </span>
                    ) : (
                      <span className="text-emerald-700 dark:text-emerald-400">
                        Activa
                      </span>
                    )}
                  </td>
                  <td className="pl-3 py-3 text-right">
                    {!item.revokedAt && (
                      <button
                        type="button"
                        onClick={() => handleRevokeKey(item.id)}
                        className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1 text-xs text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="h-3 w-3" /> Revocar
                      </button>
                    )}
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
