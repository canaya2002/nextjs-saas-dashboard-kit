import { NextRequest, NextResponse } from "next/server";
import { handleApiError, readJsonBody } from "@/lib/http";
import { getRoleMatrix } from "@/lib/rbac";
import {
  inviteMemberSchema,
  updateMemberRoleSchema,
  workspaceIdSchema,
} from "@/lib/schemas";
import { getRepository } from "@/lib/store";

export function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const workspaceId = workspaceIdSchema.parse(
      searchParams.get("workspaceId") || "ws_norte"
    );
    const repo = getRepository();
    const members = repo.listTeam(workspaceId);
    const matrix = getRoleMatrix();
    return NextResponse.json({ members, matrix });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await readJsonBody(request);
    const input = inviteMemberSchema.parse(body);
    const repo = getRepository();
    const member = repo.inviteMember(input);
    return NextResponse.json({ member }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await readJsonBody(request);
    const input = updateMemberRoleSchema.parse(body);
    const repo = getRepository();
    const member = repo.updateMemberRole(input);
    return NextResponse.json({ member });
  } catch (error) {
    return handleApiError(error);
  }
}
