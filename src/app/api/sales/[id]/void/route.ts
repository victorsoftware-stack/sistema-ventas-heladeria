import { NextRequest, NextResponse } from "next/server";
import { uuidSchema } from "@/domain/schemas";
import { DomainError, voidSale } from "@/domain/services/sales.service";
import { requireApiAuth } from "@/lib/security";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const authResult = await requireApiAuth(["ADMIN"], `POST /api/sales/${id}/void`);
  if (authResult.errorResponse) return authResult.errorResponse;

  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid sale ID" }, { status: 400 });
  }

  try {
    const updated = await voidSale({
      saleId: id,
      actorId: authResult.user.id,
      actorEmail: authResult.user.email,
      ipAddress: authResult.ip,
    });
    return NextResponse.json({ sale: updated });
  } catch (err) {
    if (err instanceof DomainError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Could not void sale" }, { status: 500 });
  }
}
