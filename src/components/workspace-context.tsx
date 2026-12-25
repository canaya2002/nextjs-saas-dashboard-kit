"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { Role, Workspace } from "@/lib/types";

type Theme = "light" | "dark";

interface WorkspaceContextValue {
  workspaceId: string;
  setWorkspaceId: (id: string) => void;
  workspaces: Workspace[];
  activeWorkspace: Workspace | null;
  refreshWorkspaces: () => Promise<void>;
  actorRole: Role;
  setActorRole: (role: Role) => void;
  theme: Theme;
  toggleTheme: () => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [workspaceId, setWorkspaceId] = useState<string>("ws_norte");
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [actorRole, setActorRole] = useState<Role>("owner");
  const [theme, setTheme] = useState<Theme>("light");

  const refreshWorkspaces = useCallback(async () => {
    try {
      const response = await fetch("/api/workspace", { cache: "no-store" });
      if (!response.ok) return;
      const data = (await response.json()) as { workspaces: Workspace[] };
      setWorkspaces(data.workspaces);
    } catch {
      // Silencio intencional si la red falla temporalmente en desarrollo
    }
  }, []);

  useEffect(() => {
    void refreshWorkspaces();
  }, [refreshWorkspaces]);

  useEffect(() => {
    const stored = window.localStorage.getItem("saas-kit-theme");
    const preferred: Theme =
      stored === "dark" || stored === "light"
        ? stored
        : window.matchMedia("(prefers-color-scheme: dark)").matches
          ? "dark"
          : "light";
    setTheme(preferred);
    document.documentElement.classList.toggle("dark", preferred === "dark");
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: Theme = prev === "light" ? "dark" : "light";
      document.documentElement.classList.toggle("dark", next === "dark");
      window.localStorage.setItem("saas-kit-theme", next);
      return next;
    });
  }, []);

  const activeWorkspace =
    workspaces.find((w) => w.id === workspaceId) ?? workspaces[0] ?? null;

  return (
    <WorkspaceContext.Provider
      value={{
        workspaceId,
        setWorkspaceId,
        workspaces,
        activeWorkspace,
        refreshWorkspaces,
        actorRole,
        setActorRole,
        theme,
        toggleTheme,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error("useWorkspace debe usarse dentro de WorkspaceProvider");
  }
  return ctx;
}
