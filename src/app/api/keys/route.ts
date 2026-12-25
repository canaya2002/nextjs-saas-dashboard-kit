import { NextRequest, NextResponse } from "next/server";
import { BadRequestError, handleApiError, readJsonBody } from "@/lib/http";
import {
  createApiKeySchema,
  revokeApiKeySchema,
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
    const keys = repo.listApiKeys(workspaceId);
    return NextResponse.json({ keys });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await readJsonBody(request);
    const input = createApiKeySchema.parse(body);
    const repo = getRepository();
    const created = repo.createApiKey(input);
    return NextResponse.json(created, {
      status: 201,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const queryWorkspaceId = searchParams.get("workspaceId");
    const queryKeyId = searchParams.get("keyId");

    let rawInput: unknown;
    if (queryWorkspaceId !== null || queryKeyId !== null) {
      if (!queryWorkspaceId || !queryKeyId) {
        throw new BadRequestError(
          "Debes indicar tanto workspaceId como keyId en los parámetros de consulta"
        );
      }
      rawInput = {
        workspaceId: queryWorkspaceId,
        keyId: queryKeyId,
        actorRole: searchParams.get("actorRole") || "owner",
      };
    } else {
      rawInput = await readJsonBody(request);
    }

    const input = revokeApiKeySchema.parse(rawInput);
    const repo = getRepository();
    const key = repo.revokeApiKey(input);
    return NextResponse.json({ key });
  } catch (error) {
    return handleApiError(error);
  }
}
