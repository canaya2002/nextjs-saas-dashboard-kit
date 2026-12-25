import { NextRequest, NextResponse } from "next/server";
import { handleApiError, readJsonBody } from "@/lib/http";
import { updateWorkspaceSchema, workspaceIdSchema } from "@/lib/schemas";
import { getRepository } from "@/lib/store";

export function GET(request: NextRequest) {
  try {
    const repo = getRepository();
    const { searchParams } = new URL(request.url);
    const rawId = searchParams.get("workspaceId");

    if (!rawId) {
      const workspaces = repo.listWorkspaces();
      const firstId = workspaces[0]?.id ?? "ws_norte";
      const overview = repo.getOverview(firstId);
      return NextResponse.json({ workspaces, overview });
    }

    const workspaceId = workspaceIdSchema.parse(rawId);
    const workspaces = repo.listWorkspaces();
    const overview = repo.getOverview(workspaceId);
    return NextResponse.json({ workspaces, overview });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await readJsonBody(request);
    const input = updateWorkspaceSchema.parse(body);
    const repo = getRepository();
    const workspace = repo.updateWorkspace(input);
    return NextResponse.json({ workspace });
  } catch (error) {
    return handleApiError(error);
  }
}
