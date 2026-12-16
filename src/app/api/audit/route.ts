import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { getDb } from "@/db";
import { auditLogs } from "@/db/schema";
import { requireApiAuth } from "@/lib/security";

export async function GET() {
  const authResult = await requireApiAuth(["ADMIN"], "GET /api/audit");
  if (authResult.errorResponse) return authResult.errorResponse;

  const db = getDb();
  const logs = await db
    .select()
    .from(auditLogs)
    .orderBy(desc(auditLogs.createdAt))
    .limit(100);

  return NextResponse.json({ logs });
}
