import { NextRequest, NextResponse } from "next/server";
import { handleApiError, readJsonBody } from "@/lib/http";
import { createCustomerSchema, customerQuerySchema } from "@/lib/schemas";
import { getRepository } from "@/lib/store";

function nonEmptyParam(params: URLSearchParams, key: string): string | undefined {
  const value = params.get(key);
  return value && value.trim().length > 0 ? value : undefined;
}

export function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const query = customerQuerySchema.parse({
      workspaceId: nonEmptyParam(searchParams, "workspaceId"),
      search: nonEmptyParam(searchParams, "search"),
      plan: nonEmptyParam(searchParams, "plan"),
      status: nonEmptyParam(searchParams, "status"),
      sortBy: nonEmptyParam(searchParams, "sortBy"),
      sortDir: nonEmptyParam(searchParams, "sortDir"),
      page: nonEmptyParam(searchParams, "page"),
      pageSize: nonEmptyParam(searchParams, "pageSize"),
    });

    const repo = getRepository();
    const result = repo.listCustomers(query);
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await readJsonBody(request);
    const input = createCustomerSchema.parse(body);
    const repo = getRepository();
    const customer = repo.createCustomer(input);
    return NextResponse.json({ customer }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
