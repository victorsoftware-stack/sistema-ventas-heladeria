import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { storeSettings } from "@/db/schema";
import { updateSettingsSchema } from "@/domain/schemas";
import { logAuditEvent, requireApiAuth, sanitizeText } from "@/lib/security";

export async function GET() {
  const authResult = await requireApiAuth(["ADMIN", "CASHIER"], "GET /api/settings");
  if (authResult.errorResponse) return authResult.errorResponse;

  const db = getDb();
  const [settings] = await db
    .select()
    .from(storeSettings)
    .where(eq(storeSettings.id, "default"));

  return NextResponse.json({
    settings: settings ?? {
      id: "default",
      storeName: "GelatoPOS Artisanal",
      currency: "USD",
      taxRateBps: 800,
    },
  });
}

export async function PATCH(request: NextRequest) {
  const authResult = await requireApiAuth(["ADMIN"], "PATCH /api/settings");
  if (authResult.errorResponse) return authResult.errorResponse;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = updateSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const updates: Record<string, unknown> = { updatedAt: new Date() };
  if (parsed.data.storeName !== undefined) {
    updates.storeName = sanitizeText(parsed.data.storeName);
  }
  if (parsed.data.currency !== undefined) {
    updates.currency = parsed.data.currency;
  }
  if (parsed.data.taxRateBps !== undefined) {
    updates.taxRateBps = parsed.data.taxRateBps;
  }

  const db = getDb();
  const [updated] = await db
    .update(storeSettings)
    .set(updates)
    .where(eq(storeSettings.id, "default"))
    .returning();

  await logAuditEvent({
    actorId: authResult.user.id,
    actorEmail: authResult.user.email,
    action: "SETTINGS_UPDATED",
    resource: "settings/default",
    status: "SUCCESS",
    ipAddress: authResult.ip,
    metadata: parsed.data,
  });

  return NextResponse.json({ settings: updated });
}
