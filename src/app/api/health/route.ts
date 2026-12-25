import { NextResponse } from "next/server";
import { getRepository } from "@/lib/store";

export function GET() {
  const repo = getRepository();
  const workspaces = repo.listWorkspaces();

  return NextResponse.json({
    status: "ok",
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    workspacesCount: workspaces.length,
  });
}
